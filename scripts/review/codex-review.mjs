import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildCodexReviewPrompt, parseCodexVerdict } from "./codex-review-lib.mjs";

const root = resolve(import.meta.dirname, "../..");
const outDir = resolve(root, "tmp/codex-review");
const latestMdPath = resolve(outDir, "latest.md");
const latestJsonPath = resolve(outDir, "latest.json");

function parseArgs(argv) {
  const args = {
    stage: "verify",
    dryRun: false,
    postPlane: true,
    files: null,
    title: "",
    planFile: "",
    context: "",
    model: "",
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") args.dryRun = true;
    else if (a === "--no-plane") args.postPlane = false;
    else if (a === "--post-plane") args.postPlane = true;
    else if (a === "--stage" && argv[i + 1]) args.stage = argv[++i];
    else if (a === "--plan" && argv[i + 1]) args.planFile = argv[++i];
    else if (a === "--files" && argv[i + 1]) {
      args.files = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    } else if (a === "--title" && argv[i + 1]) {
      args.title = argv[++i];
    } else if (a === "--context" && argv[i + 1]) {
      args.context = argv[++i];
    } else if (a === "--model" && argv[i + 1]) {
      args.model = argv[++i];
    } else if (a === "--help" || a === "-h") {
      console.log(
        [
          "Usage: npm run review:codex -- [options]",
          "",
          "Options:",
          "  --stage <spec|verify|retro>  Review mode (default: verify)",
          "  --plan <path>                Path to frozen Test Matrix markdown file",
          "  --files <a,b>                Comma-separated list of changed files to review",
          "  --title <text>               Task title (defaults to active Plane work item title)",
          "  --context <text>             Extra review context or delivery history",
          "  --model <name>               Optional Codex model override",
          "  --no-plane                   Do not post review result back to Plane",
          "  --dry-run                    Print the generated prompt without calling Codex CLI",
        ].join("\n")
      );
      return null;
    }
  }
  return args;
}

function runGit(gitArgs) {
  try {
    return execFileSync("git", gitArgs, {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  } catch {
    return "";
  }
}

function readActivePlaneTitle() {
  const activePath = resolve(root, "tmp/plane/active-item.json");
  if (!existsSync(activePath)) return "";
  try {
    return JSON.parse(readFileSync(activePath, "utf8"))?.name || "";
  } catch {
    return "";
  }
}

function readCiSummary() {
  const ciPath = resolve(root, "tmp/ci-gate/latest.md");
  if (!existsSync(ciPath)) return "";
  try {
    return readFileSync(ciPath, "utf8").slice(0, 3000);
  } catch {
    return "";
  }
}

function runCodexExec(prompt, outputPath, model) {
  return new Promise((resolveRun) => {
    const start = Date.now();
    const isWin = process.platform === "win32";
    const codexArgs = [
      "exec",
      "--sandbox",
      "read-only",
      "--output-last-message",
      outputPath,
    ];
    if (model) {
      codexArgs.push("--model", model);
    }
    codexArgs.push("-");

    const cmd = isWin ? "cmd.exe" : "codex";
    const cmdArgs = isWin ? ["/d", "/s", "/c", "codex", ...codexArgs] : codexArgs;

    const child = spawn(cmd, cmdArgs, {
      cwd: root,
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
    });

    const stderrChunks = [];
    child.stdout.on("data", (d) => process.stdout.write(d));
    child.stderr.on("data", (d) => {
      stderrChunks.push(d);
      process.stderr.write(d);
    });

    child.stdin.write(prompt);
    child.stdin.end();

    child.on("close", (code) => {
      resolveRun({
        exitCode: code ?? 1,
        durationMs: Date.now() - start,
        stderr: Buffer.concat(stderrChunks).toString("utf8"),
      });
    });

    child.on("error", (err) => {
      resolveRun({
        exitCode: 1,
        durationMs: Date.now() - start,
        stderr: err.message,
      });
    });
  });
}

function postReviewToPlane(reviewMdPath) {
  try {
    const isWin = process.platform === "win32";
    const cmd = isWin ? "cmd.exe" : "npm";
    const args = isWin
      ? ["/d", "/s", "/c", "npm", "run", "plane", "--", "comment", "--file", reviewMdPath, "--optional"]
      : ["run", "plane", "--", "comment", "--file", reviewMdPath, "--optional"];
    execFileSync(cmd, args, { cwd: root, stdio: "inherit" });
  } catch (err) {
    console.warn("[review:codex] Warning: failed to post comment to Plane:", err.message);
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args) return 0;

  const head = runGit(["rev-parse", "--short", "HEAD"]) || "unknown";
  const branch = runGit(["rev-parse", "--abbrev-ref", "HEAD"]) || "unknown";
  const changedFiles =
    args.files ??
    runGit(["diff", "--name-only", "HEAD"])
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

  const taskTitle = args.title || readActivePlaneTitle();
  const ciSummaryMd = args.stage === "verify" ? readCiSummary() : "";
  const testPlanMd =
    args.planFile && existsSync(resolve(root, args.planFile))
      ? readFileSync(resolve(root, args.planFile), "utf8")
      : "";

  const prompt = buildCodexReviewPrompt({
    stage: args.stage,
    taskTitle,
    changedFiles,
    testPlanMd,
    ciSummaryMd,
    extraContext: args.context,
  });

  if (args.dryRun) {
    console.log("=== Codex Review Prompt (Dry Run) ===\n");
    console.log(prompt);
    return 0;
  }

  mkdirSync(outDir, { recursive: true });
  console.log(`\n=== Running Independent Codex Stage 2 Review | HEAD ${head} (${branch}) ===`);
  const run = await runCodexExec(prompt, latestMdPath, args.model);

  if (run.exitCode !== 0 && !existsSync(latestMdPath)) {
    console.error("\n[review:codex] Codex CLI failed to produce a review.");
    if (/not recognized|ENOENT/i.test(run.stderr)) {
      console.error("Hint: Install Codex CLI with `npm install -g @openai/codex` and sign in with `codex login`.");
    } else if (/login|auth|unauthorized|401/i.test(run.stderr)) {
      console.error("Hint: Run `codex login` in your terminal to sign in with your ChatGPT account.");
    }
    return 1;
  }

  const reviewText = existsSync(latestMdPath) ? readFileSync(latestMdPath, "utf8") : "";
  const verdict = args.stage === "retro" ? "RETRO_COMPLETE" : parseCodexVerdict(reviewText);

  const stageLabel =
    args.stage === "spec"
      ? "Stage 1 測試範圍審查"
      : args.stage === "retro"
        ? "結案流程復盤（Retro）"
        : "Stage 2 契約核對";
  const reportHeader = `## Codex ${stageLabel}（${verdict}）\n\n`;
  if (reviewText && !reviewText.startsWith("## Codex ")) {
    writeFileSync(latestMdPath, reportHeader + reviewText.trim() + "\n", "utf8");
  }

  const summary = {
    timestamp: new Date().toISOString(),
    stage: args.stage,
    head,
    branch,
    taskTitle,
    changedFiles,
    verdict,
    durationMs: run.durationMs,
    reviewPath: "tmp/codex-review/latest.md",
  };
  writeFileSync(latestJsonPath, JSON.stringify(summary, null, 2) + "\n", "utf8");

  console.log(`\n=== Codex ${stageLabel}: ${verdict} (${(run.durationMs / 1000).toFixed(1)}s) ===`);
  console.log("Saved to: tmp/codex-review/latest.md");

  if (args.postPlane && reviewText) {
    postReviewToPlane(latestMdPath);
  }

  if (verdict === "PASS" || verdict === "RETRO_COMPLETE") return 0;
  if (verdict === "CHANGES_REQUESTED") return 2;
  return 1;
}

main()
  .then((code) => {
    process.exitCode = code ?? 0;
  })
  .catch((err) => {
    console.error("[review:codex] Crashed:", err.message);
    process.exitCode = 1;
  });
