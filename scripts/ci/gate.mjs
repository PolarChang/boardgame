import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve, relative } from "node:path";
import { buildCiPlan, renderMarkdownReport } from "./plan.mjs";

const root = resolve(import.meta.dirname, "../..");
const outDir = resolve(root, "tmp/ci-gate");
const logsDir = resolve(outDir, "logs");

function parseArgs(argv) {
  const args = {
    dryRun: false,
    full: false,
    failFast: false,
    skipBuild: false,
    json: false,
    base: null,
    files: null,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") args.dryRun = true;
    else if (a === "--full") args.full = true;
    else if (a === "--fail-fast") args.failFast = true;
    else if (a === "--skip-build") args.skipBuild = true;
    else if (a === "--json") args.json = true;
    else if (a === "--base" && argv[i + 1]) {
      args.base = argv[++i];
    } else if (a === "--files" && argv[i + 1]) {
      args.files = argv[++i].split(",").map((s) => s.trim()).filter(Boolean);
    } else if (a === "--help" || a === "-h") {
      console.log(
        [
          "Usage: node scripts/ci/gate.mjs [options]",
          "",
          "Options:",
          "  --dry-run        Show planned checks without executing them",
          "  --full           Run the full verification suite regardless of changed files",
          "  --fail-fast      Stop immediately after the first failing check",
          "  --skip-build     Skip Next.js build step (useful when iterating rapidly)",
          "  --base <ref>     Diff against a specific git ref instead of working tree vs HEAD",
          "  --files <a,b>    Scope smart detection to specific comma-separated file paths",
          "  --json           Print JSON summary to stdout",
        ].join("\n")
      );
      process.exit(0);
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

function getChangedFiles(baseRef) {
  const files = new Set();
  if (baseRef) {
    const diff = runGit(["diff", "--name-only", `${baseRef}...HEAD`]);
    for (const line of diff.split(/\r?\n/)) if (line.trim()) files.add(line.trim());
  }
  const working = runGit(["diff", "--name-only", "HEAD"]);
  for (const line of working.split(/\r?\n/)) if (line.trim()) files.add(line.trim());

  const staged = runGit(["diff", "--cached", "--name-only"]);
  for (const line of staged.split(/\r?\n/)) if (line.trim()) files.add(line.trim());

  const untracked = runGit(["ls-files", "--others", "--exclude-standard"]);
  for (const line of untracked.split(/\r?\n/)) if (line.trim()) files.add(line.trim());

  return [...files];
}

function runNpmScript(scriptName, logFile) {
  return new Promise((resolveRun) => {
    const start = Date.now();
    const isWin = process.platform === "win32";
    const cmd = isWin ? "cmd.exe" : "npm";
    const cmdArgs = isWin ? ["/d", "/s", "/c", `npm run ${scriptName}`] : ["run", scriptName];

    const child = spawn(cmd, cmdArgs, {
      cwd: root,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });

    const chunks = [];
    child.stdout.on("data", (d) => {
      chunks.push(d);
      process.stdout.write(d);
    });
    child.stderr.on("data", (d) => {
      chunks.push(d);
      process.stderr.write(d);
    });

    child.on("close", (code) => {
      const durationMs = Date.now() - start;
      writeFileSync(logFile, Buffer.concat(chunks));
      resolveRun({
        exitCode: code ?? 1,
        status: code === 0 ? "PASS" : "FAIL",
        durationMs,
      });
    });

    child.on("error", (err) => {
      const durationMs = Date.now() - start;
      writeFileSync(logFile, `Failed to spawn npm run ${scriptName}: ${err.message}\n`);
      resolveRun({
        exitCode: 1,
        status: "FAIL",
        durationMs,
      });
    });
  });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const head = runGit(["rev-parse", "--short", "HEAD"]) || "unknown";
  const branch = runGit(["rev-parse", "--abbrev-ref", "HEAD"]) || "unknown";
  const changedFiles = args.files ?? getChangedFiles(args.base);

  const plan = buildCiPlan({
    changedFiles,
    full: args.full,
    skipBuild: args.skipBuild,
  });

  console.log(`\n=== CI Gate (${plan.mode}) | HEAD ${head} (${branch}) ===`);
  console.log(`Changed files detected: ${plan.changedFiles.length}`);
  if (plan.steps.length === 0) {
    console.log("Planned steps: (none — docs/skills-only changes)");
  } else {
    console.log("Planned steps:");
    for (const s of plan.steps) {
      console.log(`  - [npm run ${s.script}] ${s.label} (trigger: ${s.reasons.join(", ")})`);
    }
  }

  if (args.dryRun) {
    if (args.json) {
      console.log(JSON.stringify({ head, branch, ...plan }, null, 2));
    }
    process.exit(0);
  }

  mkdirSync(logsDir, { recursive: true });
  const totalStart = Date.now();
  const results = [];
  let aborted = false;

  for (const step of plan.steps) {
    if (aborted) {
      results.push({
        ...step,
        status: "NOT_RUN",
        exitCode: null,
        durationMs: null,
        logPath: null,
      });
      continue;
    }

    console.log(`\n--- Running: ${step.label} (npm run ${step.script}) ---`);
    const safeName = step.id.replace(/[^a-z0-9_-]/gi, "_");
    const logFileAbs = resolve(logsDir, `${safeName}.log`);
    const logFileRel = relative(root, logFileAbs).replace(/\\/g, "/");

    const outcome = await runNpmScript(step.script, logFileAbs);
    results.push({
      ...step,
      status: outcome.status,
      exitCode: outcome.exitCode,
      durationMs: outcome.durationMs,
      logPath: logFileRel,
    });

    console.log(
      `--- Finished: ${step.label} => ${outcome.status} (${(outcome.durationMs / 1000).toFixed(1)}s) ---`
    );

    if (outcome.status === "FAIL" && args.failFast) {
      aborted = true;
    }
  }

  const totalDurationMs = Date.now() - totalStart;
  const anyFail = results.some((r) => r.status === "FAIL");
  const verdict = anyFail ? "FAIL" : "PASS";

  const summary = {
    timestamp: new Date().toISOString(),
    head,
    branch,
    mode: plan.mode,
    docsOnly: plan.docsOnly,
    changedFiles: plan.changedFiles,
    verdict,
    totalDurationMs,
    results,
  };

  const jsonPath = resolve(outDir, "latest.json");
  const mdPath = resolve(outDir, "latest.md");
  writeFileSync(jsonPath, JSON.stringify(summary, null, 2) + "\n", "utf8");
  writeFileSync(mdPath, renderMarkdownReport(summary), "utf8");

  console.log(`\n=== CI Gate Verdict: ${verdict} (${(totalDurationMs / 1000).toFixed(1)}s) ===`);
  console.log(`Summary report: tmp/ci-gate/latest.md`);

  if (args.json) {
    console.log(JSON.stringify(summary, null, 2));
  }

  process.exit(anyFail ? 1 : 0);
}

main().catch((err) => {
  console.error("CI Gate crashed:", err);
  process.exit(1);
});
