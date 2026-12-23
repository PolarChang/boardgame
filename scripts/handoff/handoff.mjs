// Cross-agent supervision & quota handoff engine (Antigravity <-> Codex).
// Stores ephemeral transport/checkpoint state in tmp/handoff/ without creating a parallel task tracker.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { appendFile, copyFile, mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const VALID_AGENTS = new Set(["antigravity", "codex", "human"]);
export const PEER_AGENTS = new Set(["antigravity", "codex"]);
export const VALID_VERDICTS = new Set(["APPROVED", "CHANGES_REQUESTED", "ESCALATE_TO_HUMAN"]);
export const VALID_CHECK_STATUSES = new Set(["PASS", "FAIL", "NOT_RUN", "INCONCLUSIVE"]);

export const PROTECTED_RULE_PATTERNS = [
  /^AGENTS\.md$/,
  /^docs\/verification-mechanism\.md$/,
  /^docs\/knowledge-quality\/delivery-work-package-controls\.md$/,
  /^scripts\/verification\//,
  /^scripts\/handoff\//,
  /^\.github\/workflows\/verification/,
  /^vitest\.config\./,
  /^package(-lock)?\.json$/,
];

export const SKILL_CANONICAL_REL = "docs/agent-handoff-supervision/SKILL.md";
export const SKILL_TARGETS_REL = [
  ".agents/skills/agent-handoff-supervision/SKILL.md",
  ".codex/skills/agent-handoff-supervision/SKILL.md",
];

const IGNORED_PREFIXES = [
  "tmp/",
  "node_modules/",
  ".next/",
  "out/",
  "build/",
  "coverage/",
  "test-results/",
  "playwright-report/",
  ".git/",
];

function toPosix(filePath) {
  return filePath.replace(/\\/g, "/");
}

export function sha256Text(content) {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

export function sha256Buffer(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

function runGit(cwd, args) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

function isIgnoredPath(relPosix) {
  return IGNORED_PREFIXES.some((prefix) => relPosix === prefix.slice(0, -1) || relPosix.startsWith(prefix));
}

export function isProtectedRulePath(relPosix) {
  return PROTECTED_RULE_PATTERNS.some((pattern) => pattern.test(relPosix));
}

/**
 * Captures a deterministic snapshot of a git working tree, including content SHA-256
 * for modified, staged, added, and untracked files (excluding tmp/build/node_modules).
 * Uses porcelain v2 + --branch -z to obtain HEAD, branch, and all dirty paths in a single git spawn.
 */
export async function captureRepoSnapshot(cwd) {
  const absCwd = resolve(cwd);
  const rawStatus = execFileSync(
    "git",
    ["status", "--porcelain=v2", "--branch", "-z", "--untracked-files=all"],
    { cwd: absCwd, encoding: "buffer", stdio: ["ignore", "pipe", "pipe"] }
  );

  let headSha = "";
  let branch = "HEAD";
  /** @type {Record<string, {status: string, sha256: string | null}>} */
  const dirtyFiles = {};
  const entries = rawStatus.toString("utf8").split("\0");
  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    if (!entry) continue;
    if (entry.startsWith("# branch.oid ")) {
      const oid = entry.slice("# branch.oid ".length).trim();
      if (/^[a-f0-9]{40}$/.test(oid)) headSha = oid;
      continue;
    }
    if (entry.startsWith("# branch.head ")) {
      const b = entry.slice("# branch.head ".length).trim();
      branch = b === "(detached)" ? "DETACHED" : b || "HEAD";
      continue;
    }
    if (entry.startsWith("#")) continue;

    let xy = "";
    let rawPath = "";
    if (entry.startsWith("? ")) {
      xy = "??";
      rawPath = entry.slice(2);
    } else if (entry.startsWith("1 ")) {
      const m = entry.match(/^1 (\S+) \S+ \S+ \S+ \S+ \S+ \S+ ([\s\S]+)$/);
      if (!m) continue;
      xy = m[1];
      rawPath = m[2];
    } else if (entry.startsWith("2 ")) {
      const m = entry.match(/^2 (\S+) \S+ \S+ \S+ \S+ \S+ \S+ \S+ ([\s\S]+)$/);
      i += 1; // Skip NUL-separated origPath token in porcelain v2 rename/copy entries.
      if (!m) continue;
      xy = m[1];
      rawPath = m[2];
    } else if (entry.startsWith("u ")) {
      const m = entry.match(/^u (\S+) \S+ \S+ \S+ \S+ \S+ \S+ \S+ \S+ ([\s\S]+)$/);
      if (!m) continue;
      xy = m[1];
      rawPath = m[2];
    } else {
      continue;
    }

    const relPosix = toPosix(rawPath);
    if (isIgnoredPath(relPosix)) continue;
    const absFile = resolve(absCwd, rawPath);
    let contentHash = null;
    if (existsSync(absFile)) {
      const info = await stat(absFile);
      if (info.isFile()) {
        contentHash = sha256Buffer(await readFile(absFile));
      }
    }
    dirtyFiles[relPosix] = { status: xy.replace(/\./g, "") || "M", sha256: contentHash };
  }

  if (!headSha) {
    headSha = runGit(absCwd, ["rev-parse", "HEAD"]).trim();
  }

  const sortedPaths = Object.keys(dirtyFiles).sort();
  const canonicalDirty = sortedPaths
    .map((p) => `${p}:${dirtyFiles[p].status}:${dirtyFiles[p].sha256 ?? "DELETED"}`)
    .join("\n");
  const treeFingerprint = sha256Text(`HEAD=${headSha}\n${canonicalDirty}`);

  return {
    cwd: toPosix(absCwd),
    branch,
    headSha,
    dirtyFileCount: sortedPaths.length,
    dirtyFiles,
    treeFingerprint,
  };
}

/**
 * Computes files changed relative to a recorded baseline dirtyFiles map (plus any HEAD commit move).
 */
export function computeDeltaFiles(baselineSnapshot, currentSnapshot) {
  const baseMap = baselineSnapshot?.dirtyFiles ?? {};
  const currMap = currentSnapshot?.dirtyFiles ?? {};
  const allPaths = [...new Set([...Object.keys(baseMap), ...Object.keys(currMap)])].sort();
  /** @type {Record<string, {before: {status: string, sha256: string | null} | null, after: {status: string, sha256: string | null} | null}>} */
  const delta = {};

  for (const p of allPaths) {
    const before = baseMap[p] ?? null;
    const after = currMap[p] ?? null;
    const same = before && after && before.status === after.status && before.sha256 === after.sha256;
    if (!same) {
      delta[p] = { before, after };
    }
  }

  // If HEAD moved since baseline, include git diff --name-only between baseline HEAD and current HEAD.
  if (
    baselineSnapshot?.headSha &&
    currentSnapshot?.headSha &&
    baselineSnapshot.headSha !== currentSnapshot.headSha &&
    currentSnapshot.cwd
  ) {
    try {
      const committedRaw = runGit(currentSnapshot.cwd, [
        "diff",
        "--name-only",
        baselineSnapshot.headSha,
        currentSnapshot.headSha,
      ]);
      for (const line of committedRaw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)) {
        const relPosix = toPosix(line);
        if (!isIgnoredPath(relPosix) && !(relPosix in delta)) {
          delta[relPosix] = {
            before: { status: "COMMITTED_BASE", sha256: baselineSnapshot.headSha },
            after: { status: "COMMITTED_HEAD", sha256: currentSnapshot.headSha },
          };
        }
      }
    } catch {
      // Ignore if temp/shallow history cannot diff.
    }
  }

  const sortedDeltaPaths = Object.keys(delta).sort();
  const deltaCanonical = sortedDeltaPaths
    .map((p) => `${p}:${delta[p].after?.status ?? "CLEAN"}:${delta[p].after?.sha256 ?? "NONE"}`)
    .join("\n");
  return {
    files: sortedDeltaPaths,
    details: delta,
    deltaFingerprint: sha256Text(`HEAD=${currentSnapshot.headSha}\n${deltaCanonical}`),
    protectedFilesTouched: sortedDeltaPaths.filter(isProtectedRulePath),
  };
}

export function computeSpecHash(spec) {
  return sha256Text(
    JSON.stringify({
      workPackageId: spec.workPackageId,
      taskRecordPath: spec.taskRecordPath,
      objective: spec.objective,
      outOfScope: spec.outOfScope,
      acceptanceCriteria: spec.acceptanceCriteria,
      requiredChecks: [...spec.requiredChecks].sort(),
      baseSha: spec.baseSha,
    })
  );
}

async function captureProtectedRuleLocks(cwd, baseSha) {
  const trackedTargets = [
    "AGENTS.md",
    "docs/verification-mechanism.md",
    "docs/knowledge-quality/delivery-work-package-controls.md",
    "scripts/verification/observe-rules.json",
  ];
  /** @type {Record<string, {baseBlobSha256: string | null, workingSha256: string | null, source: string}>} */
  const locks = {};
  for (const rel of trackedTargets) {
    let baseBlobSha256 = null;
    try {
      const fromGit = runGit(cwd, ["show", `${baseSha}:${rel}`]);
      baseBlobSha256 = sha256Text(fromGit);
    } catch {
      baseBlobSha256 = null;
    }
    const abs = resolve(cwd, rel);
    let workingSha256 = null;
    if (existsSync(abs)) {
      workingSha256 = sha256Buffer(await readFile(abs));
    }
    locks[rel] = {
      baseBlobSha256,
      workingSha256,
      source: baseBlobSha256 ? `${baseSha}:${rel}` : workingSha256 ? `working-tree:${rel}` : "absent",
    };
  }
  return locks;
}

function assertAgent(agent, label = "agent") {
  if (!VALID_AGENTS.has(agent)) {
    throw new Error(`Invalid ${label} "${agent}". Expected one of: ${[...VALID_AGENTS].join(", ")}`);
  }
}

function assertPeerAgent(agent, label = "agent") {
  if (!PEER_AGENTS.has(agent)) {
    throw new Error(`Invalid ${label} "${agent}". Expected antigravity or codex`);
  }
}

export function defaultPeerFor(agent) {
  if (agent === "antigravity") return "codex";
  if (agent === "codex") return "antigravity";
  return "antigravity";
}

function getHandoffPaths(cwd, stateDir) {
  const dir = stateDir ? resolve(stateDir) : resolve(cwd, "tmp/handoff");
  return {
    dir,
    stateFile: join(dir, "state.json"),
    historyFile: join(dir, "history.jsonl"),
    briefFile: join(dir, "LATEST.md"),
  };
}

async function readStateOrThrow(paths) {
  if (!existsSync(paths.stateFile)) {
    throw new Error(`No active handoff state found at ${paths.stateFile}. Run "init" first.`);
  }
  return JSON.parse(await readFile(paths.stateFile, "utf8"));
}

async function persistState(paths, state, eventRecord, liveInspection = null) {
  await mkdir(paths.dir, { recursive: true });
  await writeFile(paths.stateFile, JSON.stringify(state, null, 2) + "\n", "utf8");
  if (eventRecord) {
    await appendFile(
      paths.historyFile,
      JSON.stringify({ timestamp: new Date().toISOString(), ...eventRecord }) + "\n",
      "utf8"
    );
  }
  const markdown = renderBriefMarkdown(state, liveInspection);
  await writeFile(paths.briefFile, markdown, "utf8");
  return markdown;
}

function mergeBudgetCounters(currentBudget, updates = {}) {
  const next = { ...currentBudget };
  const counterFields = [
    "strategyRoundsUsed",
    "fixRoundsUsed",
    "activeMinutesUsed",
    "modelDispatchesUsed",
  ];
  for (const field of counterFields) {
    if (updates[field] !== undefined && updates[field] !== null) {
      const value = Number(updates[field]);
      if (!Number.isFinite(value) || value < 0) {
        throw new Error(`Invalid numeric value for ${field}: ${updates[field]}`);
      }
      if (value < currentBudget[field]) {
        throw new Error(
          `Budget counter regression forbidden for ${field}: attempted ${value} < recorded ${currentBudget[field]}`
        );
      }
      next[field] = value;
    }
  }
  const increments = [
    ["addStrategyRounds", "strategyRoundsUsed"],
    ["addFixRounds", "fixRoundsUsed"],
    ["addActiveMinutes", "activeMinutesUsed"],
    ["addModelDispatches", "modelDispatchesUsed"],
  ];
  for (const [incKey, targetField] of increments) {
    if (updates[incKey] !== undefined && updates[incKey] !== null) {
      const delta = Number(updates[incKey]);
      if (!Number.isFinite(delta) || delta < 0) {
        throw new Error(`Invalid increment ${incKey}: ${updates[incKey]}`);
      }
      next[targetField] += delta;
    }
  }
  return next;
}

export function evaluateBudgetViolations(budget) {
  const violations = [];
  if (budget.strategyRoundsUsed > budget.maxStrategyRounds) {
    violations.push(`strategyRoundsUsed (${budget.strategyRoundsUsed}) > maxStrategyRounds (${budget.maxStrategyRounds})`);
  }
  if (budget.fixRoundsUsed > budget.maxFixRounds) {
    violations.push(`fixRoundsUsed (${budget.fixRoundsUsed}) > maxFixRounds (${budget.maxFixRounds})`);
  }
  if (budget.activeMinutesUsed > budget.maxActiveMinutes) {
    violations.push(`activeMinutesUsed (${budget.activeMinutesUsed}) > maxActiveMinutes (${budget.maxActiveMinutes})`);
  }
  if (budget.modelDispatchesUsed > budget.maxModelDispatches) {
    violations.push(
      `modelDispatchesUsed (${budget.modelDispatchesUsed}) > maxModelDispatches (${budget.maxModelDispatches})`
    );
  }
  return violations;
}

/**
 * Scans tmp/verification for recent version.json / summary.json artifacts so a recovering
 * or reviewing agent can immediately see existing disk evidence without re-running costly suites.
 */
export async function scanVerificationArtifacts(cwd) {
  const verDir = resolve(cwd, "tmp/verification");
  if (!existsSync(verDir)) return [];
  const candidates = [
    { suite: "verify (fixture E2E)", version: "version.json", results: "results.json" },
    { suite: "verify:calibrate", version: "calibration/summary.json", results: "calibration/summary.json" },
    { suite: "verify:integration", version: "integration/version.json", results: "integration/results.json" },
    {
      suite: "verify:integration:calibrate",
      version: "integration/calibration/latest.json",
      results: "integration/calibration/latest.json",
    },
    { suite: "verify:pdf", version: "pdf/version.json", results: "pdf/results.json" },
    { suite: "verify:differential", version: "differential/latest.json", results: "differential/latest.json" },
  ];
  const found = [];
  for (const item of candidates) {
    const absPath = join(verDir, item.results);
    if (!existsSync(absPath)) continue;
    try {
      const info = await stat(absPath);
      const raw = JSON.parse(await readFile(absPath, "utf8"));
      const versionAbs = join(verDir, item.version);
      const versionRaw =
        existsSync(versionAbs) && versionAbs !== absPath
          ? JSON.parse(await readFile(versionAbs, "utf8"))
          : raw;
      found.push({
        suite: item.suite,
        path: toPosix(relative(cwd, absPath)),
        mtimeIso: info.mtime.toISOString(),
        recordedHead: versionRaw?.head ?? versionRaw?.frontend?.head ?? versionRaw?.sha ?? null,
        statusHint: raw?.status ?? (raw?.stats ? `expected=${raw.stats.expected ?? 0},unexpected=${raw.stats.unexpected ?? 0}` : "present"),
      });
    } catch {
      found.push({
        suite: item.suite,
        path: toPosix(relative(cwd, absPath)),
        mtimeIso: null,
        recordedHead: null,
        statusHint: "unreadable",
      });
    }
  }
  return found;
}

/**
 * Evaluates live compliance of the active work package against two-stage supervision,
 * version-bound hashes, protected rule locks, and cumulative budgets.
 */
export async function auditWorkPackage({
  cwd = process.cwd(),
  backendCwd = null,
  stateDir = null,
  preloadedState = null,
  precomputedFrontend = null,
  precomputedBackend = undefined,
} = {}) {
  const paths = getHandoffPaths(cwd, stateDir);
  const state = preloadedState ?? (await readStateOrThrow(paths));
  const liveFrontend = precomputedFrontend ?? (await captureRepoSnapshot(cwd));
  const resolvedBackend = backendCwd ?? state.backendBaseline?.cwd ?? null;
  const liveBackend =
    precomputedBackend !== undefined
      ? precomputedBackend
      : resolvedBackend && existsSync(resolvedBackend)
        ? await captureRepoSnapshot(resolvedBackend)
        : null;

  const deltaFromInit = computeDeltaFiles(state.frontendBaseline, liveFrontend);
  const driftFromLastCheckpoint = computeDeltaFiles(state.lastCheckpointSnapshot, liveFrontend);
  const backendDriftFromCheckpoint =
    state.backendLastCheckpointSnapshot && liveBackend
      ? computeDeltaFiles(state.backendLastCheckpointSnapshot, liveBackend)
      : { files: [], protectedFilesTouched: [] };

  const currentSpecHash = computeSpecHash(state.spec);
  const issues = [];
  const warnings = [];

  // 1. Check protected rule modifications (cannot lower own standard without human review).
  let ruleLockChanged = deltaFromInit.protectedFilesTouched.length > 0;
  for (const [rel, lock] of Object.entries(state.protectedRuleLocks ?? {})) {
    const abs = resolve(cwd, rel);
    const nowHash = existsSync(abs) ? sha256Buffer(await readFile(abs)) : null;
    if (nowHash !== lock.workingSha256) {
      ruleLockChanged = true;
    }
  }
  const humanReviewRequired = ruleLockChanged || Boolean(state.humanReviewRequired);
  if (humanReviewRequired) {
    warnings.push(
      `HUMAN_REVIEW_REQUIRED: Protected rules/verifiers/manifest changed (${
        deltaFromInit.protectedFilesTouched.join(", ") || "rule lock changed"
      }); peer agent review alone cannot waive maintainer sign-off.`
    );
  }

  // 2. Budget & round caps.
  const budgetViolations = evaluateBudgetViolations(state.budget);
  for (const v of budgetViolations) {
    if (!state.humanBudgetOverride) {
      issues.push(`BUDGET_EXCEEDED: ${v}`);
    } else {
      warnings.push(`BUDGET_OVERRIDDEN_BY_HUMAN: ${v}`);
    }
  }

  // 3. Stage 1 supervision check (Pre-implementation spec & test-scope review).
  const stage1 = state.stage1Review;
  let stage1Status = "MISSING";
  if (stage1) {
    if (stage1.reviewer === state.specAuthor && stage1.reviewer !== "human") {
      stage1Status = "INVALID_SELF_REVIEW";
      issues.push("STAGE1_SELF_REVIEW: Spec author cannot perform Stage 1 supervision.");
    } else if (stage1.specHash !== currentSpecHash) {
      stage1Status = "STALE_SPEC_REVIEW";
      issues.push("STAGE1_STALE: Spec changed after Stage 1 review; peer re-review required.");
    } else if (stage1.verdict !== "APPROVED") {
      stage1Status = stage1.verdict;
      issues.push(`STAGE1_NOT_APPROVED: Stage 1 verdict is ${stage1.verdict}.`);
    } else {
      stage1Status = "APPROVED";
    }
  } else {
    issues.push("STAGE1_MISSING: Pre-implementation spec & test-scope supervision has not been completed.");
  }

  // 4. Uncheckpointed live drift (e.g. token exhaustion mid-turn or edits after submission).
  if (driftFromLastCheckpoint.files.length > 0 || backendDriftFromCheckpoint.files.length > 0) {
    warnings.push(
      `UNCHECKPOINTED_DRIFT: ${
        driftFromLastCheckpoint.files.length + backendDriftFromCheckpoint.files.length
      } file(s) changed since last checkpoint (${[
        ...driftFromLastCheckpoint.files,
        ...backendDriftFromCheckpoint.files.map((f) => `backend:${f}`),
      ].join(", ")}).`
    );
  }

  // 5. Submission & Stage 2 independent verification check.
  const submission = state.submission;
  const stage2 = state.stage2Review;
  let stage2Status = "NOT_SUBMITTED";
  if (submission) {
    const submissionMatchesLive =
      submission.frontendTreeFingerprint === liveFrontend.treeFingerprint &&
      (!submission.backendTreeFingerprint ||
        submission.backendTreeFingerprint === (liveBackend?.treeFingerprint ?? null));

    if (!submissionMatchesLive) {
      stage2Status = "STALE_SUBMISSION";
      issues.push(
        `STALE_SUBMISSION_EVIDENCE: Workspace changed after submit-for-review (${
          computeDeltaFiles(submission.frontendSnapshot, liveFrontend).files.join(", ") || "HEAD/backend changed"
        }). Re-run affected checks and re-submit.`
      );
    }

    for (const reqCheck of state.spec.requiredChecks) {
      const actual = submission.checks?.[reqCheck] ?? "NOT_RUN";
      if (actual !== "PASS") {
        issues.push(`REQUIRED_CHECK_INCOMPLETE: ${reqCheck}=${actual}`);
      }
    }

    if (stage2) {
      const reviewMatchesLive =
        stage2.reviewedFrontendTreeFingerprint === liveFrontend.treeFingerprint &&
        (!stage2.reviewedBackendTreeFingerprint ||
          stage2.reviewedBackendTreeFingerprint === (liveBackend?.treeFingerprint ?? null));

      if (stage2.reviewer === submission.author && stage2.reviewer !== "human") {
        stage2Status = "INVALID_SELF_REVIEW";
        issues.push("STAGE2_SELF_REVIEW: Implementing agent cannot perform independent Stage 2 review.");
      } else if (!reviewMatchesLive) {
        stage2Status = "STALE_STAGE2_REVIEW";
        issues.push(
          "STAGE2_STALE: Workspace modified after Stage 2 independent review; verdict invalidated."
        );
      } else if (stage2.specHash !== currentSpecHash) {
        stage2Status = "STALE_STAGE2_SPEC";
        issues.push("STAGE2_SPEC_MISMATCH: Spec changed after Stage 2 review.");
      } else {
        stage2Status = stage2.verdict;
        if (stage2.verdict !== "APPROVED") {
          issues.push(`STAGE2_NOT_APPROVED: Stage 2 verdict is ${stage2.verdict}.`);
        }
      }
    } else {
      stage2Status = submissionMatchesLive ? "AWAITING_PEER_REVIEW" : "STALE_SUBMISSION";
      issues.push("STAGE2_MISSING: Awaiting independent Stage 2 verification review by peer agent.");
    }
  } else {
    issues.push("NOT_SUBMITTED: Implementation has not been submitted for Stage 2 review yet.");
  }

  const verificationArtifacts = await scanVerificationArtifacts(cwd);
  const readyForCompletion =
    stage1Status === "APPROVED" &&
    stage2Status === "APPROVED" &&
    issues.length === 0;

  return {
    workPackageId: state.spec.workPackageId,
    phase: state.phase,
    activeAgent: state.activeAgent,
    expectedReviewer: state.expectedReviewer,
    stage1Status,
    stage2Status,
    humanReviewRequired,
    readyForCompletion,
    issues,
    warnings,
    budget: state.budget,
    liveFrontend: {
      branch: liveFrontend.branch,
      headSha: liveFrontend.headSha,
      treeFingerprint: liveFrontend.treeFingerprint,
    },
    liveBackend: liveBackend
      ? {
          branch: liveBackend.branch,
          headSha: liveBackend.headSha,
          treeFingerprint: liveBackend.treeFingerprint,
        }
      : null,
    deltaFilesSinceInit: deltaFromInit.files,
    protectedFilesTouched: deltaFromInit.protectedFilesTouched,
    uncheckpointedDriftFiles: driftFromLastCheckpoint.files,
    uncheckpointedBackendDriftFiles: backendDriftFromCheckpoint.files,
    verificationArtifacts,
  };
}

export function renderBriefMarkdown(state, inspection = null) {
  const b = state.budget;
  const s = state.spec;
  const stage1Line = state.stage1Review
    ? `${state.stage1Review.verdict} by \`${state.stage1Review.reviewer}\` (${state.stage1Review.reviewedAt})`
    : "PENDING";
  const stage2Line = state.stage2Review
    ? `${state.stage2Review.verdict} by \`${state.stage2Review.reviewer}\` (${state.stage2Review.reviewedAt})`
    : state.submission
      ? "AWAITING_PEER_REVIEW"
      : "NOT_SUBMITTED";

  const driftFiles = inspection?.uncheckpointedDriftFiles ?? [];
  const deltaFiles = inspection?.deltaFilesSinceInit ?? state.lastDeltaFiles ?? [];
  const artifacts = inspection?.verificationArtifacts ?? [];

  const lines = [
    `# Handoff & Supervision Capsule: ${s.workPackageId}`,
    "",
    `- **Updated At**: ${state.updatedAt}`,
    `- **Phase**: \`${state.phase}\``,
    `- **Active Owner**: \`${state.activeAgent}\` | **Peer Supervisor**: \`${state.expectedReviewer}\``,
    `- **Official Task Record**: \`${s.taskRecordPath}\` *(write durable results there; tmp/handoff is ephemeral)*`,
    `- **Base SHA**: \`${s.baseSha}\` | **Last Recorded HEAD**: \`${state.lastCheckpointSnapshot?.headSha ?? "unknown"}\``,
    `- **Last Tree Fingerprint**: \`${state.lastCheckpointSnapshot?.treeFingerprint ?? "unknown"}\``,
    "",
    "## 1. Objective & Scope",
    `- **Objective**: ${s.objective}`,
    `- **Out of Scope**: ${s.outOfScope || "None specified"}`,
    "- **Observable Acceptance Criteria**:",
    ...s.acceptanceCriteria.map((item, idx) => `  ${idx + 1}. ${item}`),
    `- **Required Checks**: ${s.requiredChecks.map((c) => `\`${c}\``).join(", ") || "None"}`,
    "",
    "## 2. Cumulative Budget (Inherited — Never Reset Across Agents)",
    `- Strategy Rounds: \`${b.strategyRoundsUsed} / ${b.maxStrategyRounds}\``,
    `- Failure Fix Rounds: \`${b.fixRoundsUsed} / ${b.maxFixRounds}\``,
    `- Active Engineering Minutes: \`${b.activeMinutesUsed} / ${b.maxActiveMinutes}\``,
    `- Model Dispatches: \`${b.modelDispatchesUsed} / ${b.maxModelDispatches}\``,
    "",
    "## 3. Two-Stage Mutual Supervision",
    `- **Stage 1 (Pre-Work Spec & Test Scope)**: ${stage1Line}`,
    state.stage1Review?.notes ? `  - Notes: ${state.stage1Review.notes}` : null,
    `- **Stage 2 (Post-Work Independent Verification)**: ${stage2Line}`,
    state.stage2Review?.notes ? `  - Notes: ${state.stage2Review.notes}` : null,
    inspection?.humanReviewRequired || state.humanReviewRequired
      ? "- **Maintainer Sign-Off Required**: YES (protected rules, verifiers, or manifest touched)"
      : "- **Maintainer Sign-Off Required**: No",
    "",
    "## 4. Progress, Handoff Context & Next Action",
    `- **Last Handoff / Checkpoint Reason**: ${state.lastReason || "init"}`,
    `- **Completed Summary**: ${state.progress?.completed || "None recorded yet"}`,
    `- **Next Action**: ${state.progress?.nextAction || "Complete Stage 1 peer review before editing production files"}`,
    `- **Open Risks / Verification Gaps**: ${state.progress?.openRisks || "None recorded"}`,
    `- **Running Background Jobs / Ports**: ${state.progress?.runningJobs || "None"}`,
    `- **Files Touched in Work Package (${deltaFiles.length})**: ${deltaFiles.slice(0, 25).map((f) => `\`${f}\``).join(", ") || "None"}`,
  ].filter((line) => line !== null);

  if (driftFiles.length > 0) {
    lines.push(
      "",
      "## 5. Uncheckpointed Live Drift Detected (Cutoff / Mid-Turn Edits)",
      `- **Drifted Files Since Last Checkpoint (${driftFiles.length})**: ${driftFiles.map((f) => `\`${f}\``).join(", ")}`,
      "- Action: Inspect `git diff` on these files before continuing; do NOT assume the interrupted turn finished running checks."
    );
  }

  if (state.submission) {
    lines.push(
      "",
      "## 6. Submitted Check Matrix",
      ...Object.entries(state.submission.checks ?? {}).map(([k, v]) => `- \`${k}\`: **${v}**`),
      `- **Evidence Paths**: ${(state.submission.evidencePaths ?? []).map((p) => `\`${p}\``).join(", ") || "None listed"}`,
      `- **Unverified / Exceptions**: ${state.submission.unverifiedGaps || "None"}`
    );
  }

  if (artifacts.length > 0) {
    lines.push(
      "",
      "## 7. Verification Artifacts Found on Disk",
      ...artifacts.map(
        (a) => `- ${a.suite}: \`${a.path}\` (head=\`${a.recordedHead ?? "n/a"}\`, status=${a.statusHint}, mtime=${a.mtimeIso ?? "n/a"})`
      )
    );
  }

  if (inspection) {
    lines.push(
      "",
      "## 8. Live Audit Verdict",
      `- **Ready For Completion**: \`${inspection.readyForCompletion}\``,
      ...inspection.issues.map((issue) => `- [BLOCKER] ${issue}`),
      ...inspection.warnings.map((warn) => `- [WARNING] ${warn}`)
    );
  }

  lines.push(
    "",
    "## Quick Prompts for User Copy-Paste",
    `- To **${state.activeAgent}** (Resume / Handoff): \`請讀取 tmp/handoff/LATEST.md 並執行 npm run handoff:status，接手目前工作包（繼承既有輪次與預算，不重置）。\``,
    `- To **${state.expectedReviewer}** (Peer Supervision): \`請依 docs/agent-handoff-supervision/SKILL.md 讀取 tmp/handoff/LATEST.md 並執行 npm run handoff:verify，對目前工作包進行獨立審查。\``
  );

  return lines.join("\n") + "\n";
}

// ---------------------------------------------------------------------------
// Lifecycle Operations (callable programmatically in tests and via CLI)
// ---------------------------------------------------------------------------

export async function initWorkPackage({
  cwd = process.cwd(),
  backendCwd = null,
  stateDir = null,
  workPackageId,
  author,
  reviewer = null,
  taskRecordPath = "docs/verification-mechanism.md",
  objective,
  outOfScope = "",
  acceptanceCriteria = /** @type {string[]} */ ([]),
  requiredChecks = /** @type {string[]} */ ([]),
  baseSha = /** @type {string | null} */ (null),
  maxStrategyRounds = 2,
  maxFixRounds = 3,
  maxActiveMinutes = 90,
  maxModelDispatches = 0,
  force = false,
}) {
  assertPeerAgent(author, "author");
  const peer = reviewer ?? defaultPeerFor(author);
  assertAgent(peer, "reviewer");
  if (peer === author) {
    throw new Error("Author and peer reviewer must be different agents.");
  }
  if (!workPackageId || !objective) {
    throw new Error("workPackageId and objective are required.");
  }
  if (!Array.isArray(acceptanceCriteria) || acceptanceCriteria.length === 0) {
    throw new Error("At least one observable acceptance criterion is required before starting.");
  }
  if (!Array.isArray(requiredChecks) || requiredChecks.length === 0) {
    throw new Error("At least one required check (e.g. test, lint, build, verify) must be declared.");
  }

  const paths = getHandoffPaths(cwd, stateDir);
  if (existsSync(paths.stateFile) && !force) {
    const existing = JSON.parse(await readFile(paths.stateFile, "utf8"));
    if (existing.phase !== "COMPLETED" && existing.phase !== "ARCHIVED") {
      throw new Error(
        `Active work package "${existing.spec?.workPackageId}" already exists in ${paths.stateFile}. Complete/archive it or pass --force (never use --force to reset a stalled strategy budget).`
      );
    }
  }

  const frontendSnapshot = await captureRepoSnapshot(cwd);
  const resolvedBase = baseSha ? baseSha.trim() : frontendSnapshot.headSha;
  if (!/^[a-f0-9]{40}$/.test(resolvedBase)) {
    throw new Error(`Immutable 40-char hex baseSha required; received "${resolvedBase}"`);
  }

  const backendSnapshot =
    backendCwd && existsSync(backendCwd) ? await captureRepoSnapshot(backendCwd) : null;
  const protectedRuleLocks = await captureProtectedRuleLocks(cwd, resolvedBase);

  const spec = {
    workPackageId,
    taskRecordPath,
    objective,
    outOfScope,
    acceptanceCriteria,
    requiredChecks: [...new Set(requiredChecks)],
    baseSha: resolvedBase,
  };
  const now = new Date().toISOString();
  const state = {
    schema: 1,
    createdAt: now,
    updatedAt: now,
    phase: "AWAITING_STAGE1_REVIEW",
    specAuthor: author,
    implAuthor: author,
    activeAgent: author,
    expectedReviewer: peer,
    spec,
    specHash: computeSpecHash(spec),
    budget: {
      strategyRoundsUsed: 0,
      maxStrategyRounds: Number(maxStrategyRounds),
      fixRoundsUsed: 0,
      maxFixRounds: Number(maxFixRounds),
      activeMinutesUsed: 0,
      maxActiveMinutes: Number(maxActiveMinutes),
      modelDispatchesUsed: 0,
      maxModelDispatches: Number(maxModelDispatches),
    },
    humanBudgetOverride: false,
    humanReviewRequired: false,
    protectedRuleLocks,
    frontendBaseline: frontendSnapshot,
    lastCheckpointSnapshot: frontendSnapshot,
    backendBaseline: backendSnapshot,
    backendLastCheckpointSnapshot: backendSnapshot,
    lastDeltaFiles: [],
    lastReason: "init",
    progress: {
      completed: "Defined work package scope, acceptance criteria, and required checks.",
      nextAction: `Request Stage 1 spec & test-scope review from ${peer}.`,
      openRisks: "",
      runningJobs: "None",
    },
    stage1Review: null,
    submission: null,
    stage2Review: null,
  };

  await persistState(paths, state, {
    event: "INIT",
    workPackageId,
    actor: author,
    baseSha: resolvedBase,
    treeFingerprint: frontendSnapshot.treeFingerprint,
  });
  return state;
}

export async function reviewSpec({
  cwd = process.cwd(),
  stateDir = null,
  reviewer,
  verdict,
  notes = "",
  updatedRequiredChecks = null,
}) {
  assertAgent(reviewer, "reviewer");
  if (!VALID_VERDICTS.has(verdict)) {
    throw new Error(`Invalid verdict "${verdict}". Expected: ${[...VALID_VERDICTS].join(", ")}`);
  }
  const paths = getHandoffPaths(cwd, stateDir);
  const state = await readStateOrThrow(paths);

  if (reviewer === state.specAuthor && reviewer !== "human") {
    throw new Error(
      `Self-review forbidden: Stage 1 spec reviewer (${reviewer}) must differ from spec author (${state.specAuthor}).`
    );
  }

  if (Array.isArray(updatedRequiredChecks) && updatedRequiredChecks.length > 0) {
    state.spec.requiredChecks = [...new Set([...state.spec.requiredChecks, ...updatedRequiredChecks])];
  }
  const currentSpecHash = computeSpecHash(state.spec);
  const now = new Date().toISOString();

  state.specHash = currentSpecHash;
  state.updatedAt = now;
  state.stage1Review = {
    reviewer,
    verdict,
    notes,
    specHash: currentSpecHash,
    reviewedAt: now,
  };
  state.phase =
    verdict === "APPROVED"
      ? "IN_IMPLEMENTATION"
      : verdict === "ESCALATE_TO_HUMAN"
        ? "ESCALATED_TO_HUMAN"
        : "STAGE1_CHANGES_REQUESTED";
  state.lastReason = `stage1-${verdict.toLowerCase()}`;
  state.progress.nextAction =
    verdict === "APPROVED"
      ? `${state.activeAgent} may proceed with implementation and write-ahead checkpoints.`
      : `${state.specAuthor} must revise spec/scope per ${reviewer}'s Stage 1 feedback.`;

  await persistState(paths, state, {
    event: "STAGE1_REVIEW",
    actor: reviewer,
    verdict,
    specHash: currentSpecHash,
    notes,
  });
  return state;
}

export async function saveCheckpoint({
  cwd = process.cwd(),
  backendCwd = null,
  stateDir = null,
  actor,
  reason = "step-boundary",
  completed = /** @type {string | undefined} */ (undefined),
  nextAction = /** @type {string | undefined} */ (undefined),
  openRisks = undefined,
  runningJobs = undefined,
  budgetUpdates = {},
}) {
  assertAgent(actor, "actor");
  const paths = getHandoffPaths(cwd, stateDir);
  const state = await readStateOrThrow(paths);

  const liveFrontend = await captureRepoSnapshot(cwd);
  const resolvedBackend = backendCwd ?? state.backendBaseline?.cwd ?? null;
  const liveBackend =
    resolvedBackend && existsSync(resolvedBackend) ? await captureRepoSnapshot(resolvedBackend) : null;
  const delta = computeDeltaFiles(state.frontendBaseline, liveFrontend);

  state.budget = mergeBudgetCounters(state.budget, budgetUpdates);
  const violations = evaluateBudgetViolations(state.budget);
  if (violations.length > 0 && !state.humanBudgetOverride) {
    state.phase = "ESCALATED_TO_HUMAN";
  }

  if (delta.protectedFilesTouched.length > 0) {
    state.humanReviewRequired = true;
  }

  state.updatedAt = new Date().toISOString();
  state.activeAgent = actor === "human" ? state.activeAgent : actor;
  state.lastCheckpointSnapshot = liveFrontend;
  if (liveBackend) state.backendLastCheckpointSnapshot = liveBackend;
  state.lastDeltaFiles = delta.files;
  state.lastReason = reason;

  if (completed !== undefined) state.progress.completed = completed;
  if (nextAction !== undefined) state.progress.nextAction = nextAction;
  if (openRisks !== undefined) state.progress.openRisks = openRisks;
  if (runningJobs !== undefined) state.progress.runningJobs = runningJobs;

  const inspection = await persistAndAudit(
    paths,
    state,
    cwd,
    resolvedBackend,
    {
      event: "CHECKPOINT",
      actor,
      reason,
      treeFingerprint: liveFrontend.treeFingerprint,
      deltaFilesCount: delta.files.length,
      budget: state.budget,
    },
    liveFrontend,
    liveBackend
  );
  return { state, inspection };
}

export async function handoffToPeer({
  cwd = process.cwd(),
  backendCwd = null,
  stateDir = null,
  fromAgent,
  toAgent = /** @type {string | null} */ (null),
  reason = "token-low",
  completed = /** @type {string | undefined} */ (undefined),
  nextAction = /** @type {string | undefined} */ (undefined),
  openRisks = undefined,
  runningJobs = undefined,
  budgetUpdates = {},
}) {
  assertPeerAgent(fromAgent, "fromAgent");
  const target = toAgent ?? defaultPeerFor(fromAgent);
  assertPeerAgent(target, "toAgent");
  if (fromAgent === target) {
    throw new Error("handoff requires transferring between distinct agents (antigravity <-> codex).");
  }

  const paths = getHandoffPaths(cwd, stateDir);
  const state = await readStateOrThrow(paths);
  const liveFrontend = await captureRepoSnapshot(cwd);
  const resolvedBackend = backendCwd ?? state.backendBaseline?.cwd ?? null;
  const liveBackend =
    resolvedBackend && existsSync(resolvedBackend) ? await captureRepoSnapshot(resolvedBackend) : null;
  const delta = computeDeltaFiles(state.frontendBaseline, liveFrontend);

  state.budget = mergeBudgetCounters(state.budget, budgetUpdates);
  if (delta.protectedFilesTouched.length > 0) {
    state.humanReviewRequired = true;
  }

  state.updatedAt = new Date().toISOString();
  state.activeAgent = target;
  state.implAuthor = target;
  state.expectedReviewer = fromAgent;
  state.lastCheckpointSnapshot = liveFrontend;
  if (liveBackend) state.backendLastCheckpointSnapshot = liveBackend;
  state.lastDeltaFiles = delta.files;
  state.lastReason = `handoff:${reason}`;

  if (completed !== undefined) state.progress.completed = completed;
  if (nextAction !== undefined) state.progress.nextAction = nextAction;
  if (openRisks !== undefined) state.progress.openRisks = openRisks;
  if (runningJobs !== undefined) state.progress.runningJobs = runningJobs;

  const violations = evaluateBudgetViolations(state.budget);
  if (violations.length > 0 && !state.humanBudgetOverride) {
    state.phase = "ESCALATED_TO_HUMAN";
  } else if (state.phase !== "AWAITING_STAGE1_REVIEW") {
    state.phase = "HANDED_OFF";
  }

  const inspection = await persistAndAudit(
    paths,
    state,
    cwd,
    resolvedBackend,
    {
      event: "HANDOFF",
      fromAgent,
      toAgent: target,
      reason,
      treeFingerprint: liveFrontend.treeFingerprint,
      budget: state.budget,
    },
    liveFrontend,
    liveBackend
  );
  return { state, inspection };
}

export async function submitForReview({
  cwd = process.cwd(),
  backendCwd = null,
  stateDir = null,
  author,
  checks = {},
  evidencePaths = /** @type {string[]} */ ([]),
  unverifiedGaps = "",
  completed = /** @type {string | undefined} */ (undefined),
  budgetUpdates = {},
}) {
  assertPeerAgent(author, "author");
  const paths = getHandoffPaths(cwd, stateDir);
  const state = await readStateOrThrow(paths);

  const currentSpecHash = computeSpecHash(state.spec);
  if (
    !state.stage1Review ||
    state.stage1Review.verdict !== "APPROVED" ||
    state.stage1Review.specHash !== currentSpecHash
  ) {
    throw new Error(
      "Cannot submit for Stage 2 review before Stage 1 spec review is APPROVED for the current spec."
    );
  }

  for (const [checkName, status] of Object.entries(checks)) {
    if (!VALID_CHECK_STATUSES.has(status)) {
      throw new Error(
        `Invalid check status "${status}" for "${checkName}". Expected: ${[...VALID_CHECK_STATUSES].join(", ")}`
      );
    }
  }

  const liveFrontend = await captureRepoSnapshot(cwd);
  const resolvedBackend = backendCwd ?? state.backendBaseline?.cwd ?? null;
  const liveBackend =
    resolvedBackend && existsSync(resolvedBackend) ? await captureRepoSnapshot(resolvedBackend) : null;
  const delta = computeDeltaFiles(state.frontendBaseline, liveFrontend);

  state.budget = mergeBudgetCounters(state.budget, budgetUpdates);
  if (delta.protectedFilesTouched.length > 0) {
    state.humanReviewRequired = true;
  }

  const peer = defaultPeerFor(author);
  const now = new Date().toISOString();
  state.updatedAt = now;
  state.implAuthor = author;
  state.activeAgent = author;
  state.expectedReviewer = peer;
  state.lastCheckpointSnapshot = liveFrontend;
  if (liveBackend) state.backendLastCheckpointSnapshot = liveBackend;
  state.lastDeltaFiles = delta.files;
  state.lastReason = "submit-for-stage2-review";
  if (completed !== undefined) state.progress.completed = completed;
  state.progress.nextAction = `Independent Stage 2 verification review by ${peer}.`;

  // Submitting a new version invalidates any prior Stage 2 review.
  state.stage2Review = null;
  state.submission = {
    author,
    submittedAt: now,
    specHash: currentSpecHash,
    frontendHeadSha: liveFrontend.headSha,
    frontendTreeFingerprint: liveFrontend.treeFingerprint,
    frontendSnapshot: liveFrontend,
    backendHeadSha: liveBackend?.headSha ?? null,
    backendTreeFingerprint: liveBackend?.treeFingerprint ?? null,
    deltaFiles: delta.files,
    checks,
    evidencePaths,
    unverifiedGaps,
  };
  state.phase = "AWAITING_STAGE2_REVIEW";

  const inspection = await persistAndAudit(
    paths,
    state,
    cwd,
    resolvedBackend,
    {
      event: "SUBMIT_FOR_REVIEW",
      actor: author,
      expectedReviewer: peer,
      treeFingerprint: liveFrontend.treeFingerprint,
      checks,
    },
    liveFrontend,
    liveBackend
  );
  return { state, inspection };
}

export async function reviewImplementation({
  cwd = process.cwd(),
  backendCwd = null,
  stateDir = null,
  reviewer,
  verdict,
  notes = "",
  verifiedChecks = null,
}) {
  assertAgent(reviewer, "reviewer");
  if (!VALID_VERDICTS.has(verdict)) {
    throw new Error(`Invalid verdict "${verdict}". Expected: ${[...VALID_VERDICTS].join(", ")}`);
  }

  const paths = getHandoffPaths(cwd, stateDir);
  const state = await readStateOrThrow(paths);
  if (!state.submission) {
    throw new Error("Cannot perform Stage 2 review before implementation is submitted via submit-for-review.");
  }
  if (reviewer === state.submission.author && reviewer !== "human") {
    throw new Error(
      `Self-review forbidden: Stage 2 independent reviewer (${reviewer}) must differ from implementing author (${state.submission.author}).`
    );
  }

  const liveFrontend = await captureRepoSnapshot(cwd);
  const resolvedBackend = backendCwd ?? state.backendBaseline?.cwd ?? null;
  const liveBackend =
    resolvedBackend && existsSync(resolvedBackend) ? await captureRepoSnapshot(resolvedBackend) : null;

  if (liveFrontend.treeFingerprint !== state.submission.frontendTreeFingerprint) {
    throw new Error(
      "Workspace drifted since submission; cannot attach Stage 2 verdict to modified working tree. Author must re-verify and re-submit."
    );
  }
  if (
    state.submission.backendTreeFingerprint &&
    state.submission.backendTreeFingerprint !== (liveBackend?.treeFingerprint ?? null)
  ) {
    throw new Error("Backend workspace drifted since submission; re-submit required.");
  }

  if (verifiedChecks && typeof verifiedChecks === "object") {
    for (const [k, v] of Object.entries(verifiedChecks)) {
      if (!VALID_CHECK_STATUSES.has(v)) {
        throw new Error(`Invalid check status "${v}" for "${k}".`);
      }
      state.submission.checks[k] = v;
    }
  }

  if (verdict === "APPROVED") {
    const violations = evaluateBudgetViolations(state.budget);
    if (violations.length > 0 && !state.humanBudgetOverride && reviewer !== "human") {
      throw new Error(
        `Cannot APPROVE while budget is exceeded (${violations.join("; ")}); escalate to human instead.`
      );
    }
    for (const reqCheck of state.spec.requiredChecks) {
      const actual = state.submission.checks?.[reqCheck] ?? "NOT_RUN";
      if (actual !== "PASS") {
        throw new Error(
          `Cannot APPROVE Stage 2 while required check "${reqCheck}" is "${actual}". Missing checks must remain explicit gaps or be escalated.`
        );
      }
    }
  }

  const now = new Date().toISOString();
  const currentSpecHash = computeSpecHash(state.spec);
  state.updatedAt = now;
  state.stage2Review = {
    reviewer,
    verdict,
    notes,
    specHash: currentSpecHash,
    reviewedAt: now,
    reviewedFrontendHeadSha: liveFrontend.headSha,
    reviewedFrontendTreeFingerprint: liveFrontend.treeFingerprint,
    reviewedBackendTreeFingerprint: liveBackend?.treeFingerprint ?? null,
  };
  state.lastReason = `stage2-${verdict.toLowerCase()}`;

  if (verdict === "APPROVED") {
    state.phase = state.humanReviewRequired && reviewer !== "human" ? "APPROVED_PENDING_HUMAN" : "COMPLETED";
    state.progress.nextAction =
      state.phase === "APPROVED_PENDING_HUMAN"
        ? "Peer Stage 2 APPROVED; present protected rule/verifier diff to human maintainer for final sign-off."
        : `Record final verification summary in ${state.spec.taskRecordPath}.`;
  } else if (verdict === "CHANGES_REQUESTED") {
    state.phase = "STAGE2_CHANGES_REQUESTED";
    state.progress.nextAction = `${state.submission.author} must address Stage 2 findings (incrementing fix/strategy round) and re-submit.`;
  } else {
    state.phase = "ESCALATED_TO_HUMAN";
    state.progress.nextAction = "Present concrete failure evidence and attempted rounds for human judgment.";
  }

  const inspection = await persistAndAudit(
    paths,
    state,
    cwd,
    resolvedBackend,
    {
      event: "STAGE2_REVIEW",
      actor: reviewer,
      verdict,
      treeFingerprint: liveFrontend.treeFingerprint,
      notes,
    },
    liveFrontend,
    liveBackend
  );
  return { state, inspection };
}

export async function recoverInterruptedSession({
  cwd = process.cwd(),
  backendCwd = null,
  stateDir = null,
  toAgent = /** @type {string | null} */ (null),
}) {
  const paths = getHandoffPaths(cwd, stateDir);
  const state = await readStateOrThrow(paths);
  const resolvedBackend = backendCwd ?? state.backendBaseline?.cwd ?? null;

  if (toAgent) {
    assertPeerAgent(toAgent, "toAgent");
    const previousOwner = state.activeAgent;
    state.activeAgent = toAgent;
    state.implAuthor = toAgent;
    state.expectedReviewer = defaultPeerFor(toAgent);
    state.updatedAt = new Date().toISOString();
    state.lastReason = `crash-recovery:${previousOwner}->${toAgent}`;
    if (state.phase !== "AWAITING_STAGE1_REVIEW") {
      state.phase = "RECOVERED_HANDOFF";
    }
  }

  const inspection = await auditWorkPackage({ cwd, backendCwd: resolvedBackend, stateDir });
  await persistState(
    paths,
    state,
    {
      event: "RECOVER",
      toAgent: state.activeAgent,
      uncheckpointedDriftFiles: inspection.uncheckpointedDriftFiles,
    },
    inspection
  );
  return { state, inspection, briefPath: paths.briefFile };
}

async function persistAndAudit(paths, state, cwd, backendCwd, eventRecord, liveFrontend = null, liveBackend = undefined) {
  await persistState(paths, state, eventRecord, null);
  const inspection = await auditWorkPackage({
    cwd,
    backendCwd,
    stateDir: paths.dir,
    preloadedState: state,
    precomputedFrontend: liveFrontend,
    precomputedBackend: liveBackend,
  });
  await writeFile(paths.briefFile, renderBriefMarkdown(state, inspection), "utf8");
  return inspection;
}

/**
 * Syncs or verifies byte-for-byte parity between the canonical project skill in docs/
 * and both workspace agent skill directories (.agents/skills and .codex/skills).
 */
export async function syncOrCheckSkills({ cwd = process.cwd(), mode = "check" } = {}) {
  const canonicalAbs = resolve(cwd, SKILL_CANONICAL_REL);
  if (!existsSync(canonicalAbs)) {
    throw new Error(`Canonical skill missing at ${canonicalAbs}`);
  }
  const canonicalBuf = await readFile(canonicalAbs);
  const canonicalSha = sha256Buffer(canonicalBuf);
  const targets = [];

  for (const relTarget of SKILL_TARGETS_REL) {
    const absTarget = resolve(cwd, relTarget);
    if (mode === "sync") {
      await mkdir(dirname(absTarget), { recursive: true });
      await copyFile(canonicalAbs, absTarget);
    }
    const exists = existsSync(absTarget);
    const targetSha = exists ? sha256Buffer(await readFile(absTarget)) : null;
    targets.push({
      path: relTarget,
      exists,
      sha256: targetSha,
      matchesCanonical: targetSha === canonicalSha,
    });
  }

  const ok = targets.every((t) => t.matchesCanonical);
  return { ok, canonicalPath: SKILL_CANONICAL_REL, canonicalSha256: canonicalSha, targets };
}

// ---------------------------------------------------------------------------
// Minimal CLI Parser (Zero External Dependencies)
// ---------------------------------------------------------------------------

function parseArgs(argv) {
  const positional = [];
  /** @type {Record<string, string | string[] | boolean>} */
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) {
      positional.push(token);
      continue;
    }
    const eqIndex = token.indexOf("=");
    const key = eqIndex >= 0 ? token.slice(2, eqIndex) : token.slice(2);
    let value;
    if (eqIndex >= 0) {
      value = token.slice(eqIndex + 1);
    } else if (i + 1 < argv.length && !argv[i + 1].startsWith("--")) {
      value = argv[i + 1];
      i += 1;
    } else {
      value = true;
    }
    if (key in flags) {
      const prev = flags[key];
      flags[key] = Array.isArray(prev) ? [...prev, String(value)] : [String(prev), String(value)];
    } else {
      flags[key] = value;
    }
  }
  return { command: positional[0] ?? "status", flags };
}

function asList(val) {
  if (!val || val === true) return [];
  const raw = Array.isArray(val) ? val : [String(val)];
  return raw
    .flatMap((item) => item.split(";"))
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseChecksMap(val) {
  /** @type {Record<string, string>} */
  const map = {};
  for (const item of asList(val)) {
    for (const pair of item.split(",").map((s) => s.trim()).filter(Boolean)) {
      const [k, v] = pair.split("=").map((s) => s.trim());
      if (!k || !v) throw new Error(`Invalid check pair "${pair}". Use name=PASS|FAIL|NOT_RUN|INCONCLUSIVE`);
      map[k] = v;
    }
  }
  return map;
}

function extractBudgetFlags(flags) {
  return {
    strategyRoundsUsed: flags["strategy-rounds"],
    fixRoundsUsed: flags["fix-rounds"],
    activeMinutesUsed: flags["active-minutes"],
    modelDispatchesUsed: flags["model-dispatches"],
    addStrategyRounds: flags["add-strategy-round"],
    addFixRounds: flags["add-fix-round"],
    addActiveMinutes: flags["add-minutes"],
    addModelDispatches: flags["add-model-dispatches"],
  };
}

async function runCli(argv) {
  const { command, flags } = parseArgs(argv);
  const cwd = flags.cwd ? resolve(String(flags.cwd)) : process.cwd();
  const backendCwd = flags.backend
    ? resolve(String(flags.backend))
    : process.env.KNOWLEDGE_BACKEND_DIR
      ? resolve(process.env.KNOWLEDGE_BACKEND_DIR)
      : null;
  const stateDir = flags["state-dir"] ? resolve(String(flags["state-dir"])) : null;

  if (command === "init") {
    const state = await initWorkPackage({
      cwd,
      backendCwd,
      stateDir,
      workPackageId: String(flags.id ?? ""),
      author: String(flags.author ?? ""),
      reviewer: flags.reviewer ? String(flags.reviewer) : null,
      taskRecordPath: flags["task-record"] ? String(flags["task-record"]) : "docs/verification-mechanism.md",
      objective: String(flags.objective ?? ""),
      outOfScope: flags["out-of-scope"] ? String(flags["out-of-scope"]) : "",
      acceptanceCriteria: asList(flags.criterion ?? flags.criteria),
      requiredChecks: asList(flags.checks ?? flags.check),
      baseSha: flags.base ? String(flags.base) : null,
      maxStrategyRounds: flags["max-strategy-rounds"] ?? 2,
      maxFixRounds: flags["max-fix-rounds"] ?? 3,
      maxActiveMinutes: flags["max-minutes"] ?? 90,
      maxModelDispatches: flags["max-model-dispatches"] ?? 0,
      force: Boolean(flags.force),
    });
    console.log(
      `Initialized ${state.spec.workPackageId} (phase=${state.phase}, owner=${state.activeAgent}, reviewer=${state.expectedReviewer}, specHash=${state.specHash.slice(0, 12)})`
    );
    return;
  }

  if (command === "review-spec") {
    const state = await reviewSpec({
      cwd,
      stateDir,
      reviewer: String(flags.reviewer ?? ""),
      verdict: String(flags.verdict ?? ""),
      notes: flags.notes ? String(flags.notes) : "",
      updatedRequiredChecks: asList(flags["add-checks"]),
    });
    console.log(`Stage 1 review recorded: ${state.stage1Review.verdict} by ${state.stage1Review.reviewer} (phase=${state.phase})`);
    return;
  }

  if (command === "checkpoint") {
    const { state, inspection } = await saveCheckpoint({
      cwd,
      backendCwd,
      stateDir,
      actor: String(flags.actor ?? ""),
      reason: flags.reason ? String(flags.reason) : "step-boundary",
      completed: flags.completed !== undefined ? String(flags.completed) : undefined,
      nextAction: flags.next !== undefined ? String(flags.next) : undefined,
      openRisks: flags.risks !== undefined ? String(flags.risks) : undefined,
      runningJobs: flags.jobs !== undefined ? String(flags.jobs) : undefined,
      budgetUpdates: extractBudgetFlags(flags),
    });
    console.log(
      `Checkpoint saved for ${state.spec.workPackageId}: fingerprint=${state.lastCheckpointSnapshot.treeFingerprint.slice(0, 12)}, touched=${inspection.deltaFilesSinceInit.length}, phase=${state.phase}`
    );
    return;
  }

  if (command === "handoff") {
    const { state } = await handoffToPeer({
      cwd,
      backendCwd,
      stateDir,
      fromAgent: String(flags.from ?? ""),
      toAgent: flags.to ? String(flags.to) : null,
      reason: flags.reason ? String(flags.reason) : "token-low",
      completed: flags.completed !== undefined ? String(flags.completed) : undefined,
      nextAction: flags.next !== undefined ? String(flags.next) : undefined,
      openRisks: flags.risks !== undefined ? String(flags.risks) : undefined,
      runningJobs: flags.jobs !== undefined ? String(flags.jobs) : undefined,
      budgetUpdates: extractBudgetFlags(flags),
    });
    console.log(
      `Handoff ready: ${flags.from} -> ${state.activeAgent} (${state.lastReason}). Briefing updated at tmp/handoff/LATEST.md`
    );
    return;
  }

  if (command === "submit-for-review") {
    const { state, inspection } = await submitForReview({
      cwd,
      backendCwd,
      stateDir,
      author: String(flags.author ?? ""),
      checks: parseChecksMap(flags.checks),
      evidencePaths: asList(flags.evidence),
      unverifiedGaps: flags.gaps ? String(flags.gaps) : "",
      completed: flags.completed !== undefined ? String(flags.completed) : undefined,
      budgetUpdates: extractBudgetFlags(flags),
    });
    console.log(
      `Submitted ${state.spec.workPackageId} for Stage 2 independent review by ${state.expectedReviewer} (fingerprint=${state.submission.frontendTreeFingerprint.slice(0, 12)}, blockersRemaining=${inspection.issues.length})`
    );
    return;
  }

  if (command === "review-impl") {
    const { state, inspection } = await reviewImplementation({
      cwd,
      backendCwd,
      stateDir,
      reviewer: String(flags.reviewer ?? ""),
      verdict: String(flags.verdict ?? ""),
      notes: flags.notes ? String(flags.notes) : "",
      verifiedChecks: flags.checks ? parseChecksMap(flags.checks) : null,
    });
    console.log(
      `Stage 2 review recorded: ${state.stage2Review.verdict} by ${state.stage2Review.reviewer} (phase=${state.phase}, readyForCompletion=${inspection.readyForCompletion})`
    );
    return;
  }

  if (command === "recover" || command === "brief") {
    const paths = getHandoffPaths(cwd, stateDir);
    if (!existsSync(paths.stateFile)) {
      const live = await captureRepoSnapshot(cwd);
      const artifacts = await scanVerificationArtifacts(cwd);
      console.log(
        JSON.stringify(
          {
            activeWorkPackage: null,
            message: "No active tmp/handoff/state.json found. Live git snapshot and verification artifacts collected.",
            liveFrontend: {
              branch: live.branch,
              headSha: live.headSha,
              dirtyFileCount: live.dirtyFileCount,
              treeFingerprint: live.treeFingerprint,
            },
            verificationArtifacts: artifacts,
          },
          null,
          2
        )
      );
      return;
    }
    const { state, inspection, briefPath } = await recoverInterruptedSession({
      cwd,
      backendCwd,
      stateDir,
      toAgent: command === "recover" && flags.to ? String(flags.to) : null,
    });
    const text = await readFile(briefPath, "utf8");
    console.log(text);
    if (command === "recover") {
      console.log(
        `Recovered session for ${state.activeAgent}; uncheckpointedDrift=${inspection.uncheckpointedDriftFiles.length}`
      );
    }
    return;
  }

  if (command === "status" || command === "verify") {
    const paths = getHandoffPaths(cwd, stateDir);
    if (!existsSync(paths.stateFile)) {
      if (command === "verify") {
        throw new Error(`No active handoff state at ${paths.stateFile}`);
      }
      console.log("No active work-package handoff state (tmp/handoff/state.json not present).");
      return;
    }
    const state = await readStateOrThrow(paths);
    const inspection = await auditWorkPackage({ cwd, backendCwd, stateDir });
    await writeFile(paths.briefFile, renderBriefMarkdown(state, inspection), "utf8");
    console.log(JSON.stringify(inspection, null, 2));
    if (command === "verify" && !inspection.readyForCompletion) {
      process.exitCode = 1;
    }
    return;
  }

  if (command === "sync-skills" || command === "check-skills") {
    const res = await syncOrCheckSkills({
      cwd,
      mode: command === "sync-skills" ? "sync" : "check",
    });
    console.log(JSON.stringify(res, null, 2));
    if (!res.ok) process.exitCode = 1;
    return;
  }

  throw new Error(
    `Unknown command "${command}". Supported: init, review-spec, checkpoint, handoff, submit-for-review, review-impl, recover, brief, status, verify, sync-skills, check-skills`
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runCli(process.argv.slice(2)).catch((error) => {
    console.error(`[handoff] ERROR: ${error.message}`);
    process.exitCode = 1;
  });
}
