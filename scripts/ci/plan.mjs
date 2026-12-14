/**
 * Pure planning logic for the smart local CI gate (`npm run ci:gate`).
 * Determines which checks to run based on changed files, aligned with
 * `scripts/verification/observe-rules.json` and `AGENTS.md`.
 */

const lockCheck = { id: "check:lock", script: "check:lock", label: "Dependency lock consistency" };

export const CORE_STEPS = [
  lockCheck,
  { id: "lint", script: "lint", label: "ESLint" },
  { id: "test:unit", script: "test:unit", label: "Unit Tests" },
  { id: "build", script: "build", label: "Next.js Production Build" },
  { id: "sit", script: "sit", label: "Browser SIT (Playwright)" },
];

export const CONDITIONAL_RULES = [
  {
    id: "publication-auth",
    patterns: [/^src\/.*(editorial-session|EditorialLogin|manage\/|api\/rules\/knowledge)/],
    steps: [
      { id: "verify:integration", script: "verify:integration", label: "Real Frontend/Backend Integration E2E" },
    ],
  },
  {
    id: "source-pdf",
    patterns: [/^src\/.*(RuleImageViewer|ImportSourceImages|editorial-reader|reader\/source|imports\/.*\/source)/],
    steps: [
      { id: "verify:pdf", script: "verify:pdf", label: "Native PDF Viewer E2E" },
    ],
  },
  {
    id: "data-transform",
    patterns: [/^src\/lib\/(picks|editorial|editorial-reader)\.ts$/],
    steps: [
      { id: "verify:properties", script: "verify:properties", label: "Property-Based Tests" },
      { id: "verify:differential", script: "verify:differential", label: "Differential Regression Tests" },
    ],
  },
  {
    id: "meeting",
    patterns: [/^src\/meeting-service\//, /^src\/app\/(api\/)?meeting/],
    steps: [
      { id: "verify:meeting", script: "verify:meeting", label: "Meeting Feature E2E" },
    ],
  },
  {
    id: "verifiers-browser",
    patterns: [/^scripts\/verification\/(?!integration)/],
    steps: [
      { id: "verify:calibrate", script: "verify:calibrate", label: "Browser Verifier Calibration" },
    ],
  },
  {
    id: "verifiers-integration",
    patterns: [/^scripts\/verification\/integration/],
    steps: [
      { id: "verify:integration", script: "verify:integration", label: "Real Frontend/Backend Integration E2E" },
      { id: "verify:integration:calibrate", script: "verify:integration:calibrate", label: "Integration Verifier Calibration" },
    ],
  },
];

export const FULL_MODE_STEPS = [
  lockCheck,
  { id: "lint", script: "lint", label: "ESLint" },
  { id: "test", script: "test", label: "All Vitest Suites" },
  { id: "build", script: "build", label: "Next.js Production Build" },
  { id: "sit", script: "sit", label: "Browser SIT (Playwright)" },
  { id: "verify:integration", script: "verify:integration", label: "Real Frontend/Backend Integration E2E" },
  { id: "verify:properties", script: "verify:properties", label: "Property-Based Tests" },
  { id: "verify:differential", script: "verify:differential", label: "Differential Regression Tests" },
  { id: "verify:pdf", script: "verify:pdf", label: "Native PDF Viewer E2E" },
];

/**
 * Normalize a git path to forward slashes without leading `./`.
 * @param {string} filePath
 * @returns {string}
 */
export function normalizePath(filePath) {
  return filePath.replace(/\\/g, "/").replace(/^\.\//, "").trim();
}

/**
 * Check if all changed files are documentation/config-only (no runtime code or tests).
 * @param {string[]} files
 * @returns {boolean}
 */
export function isDocsOnly(files) {
  if (files.length === 0) return false;
  return files.every(
    (f) =>
      f.endsWith(".md") ||
      f.startsWith("docs/") ||
      f.startsWith(".agents/") ||
      f.startsWith(".codex/")
  );
}

/**
 * Build the execution plan from changed files and CLI options.
 * @param {{ changedFiles: string[], full?: boolean, skipBuild?: boolean }} options
 */
export function buildCiPlan({ changedFiles, full = false, skipBuild = false }) {
  const normalized = [...new Set(changedFiles.map(normalizePath).filter(Boolean))].sort();

  if (full) {
    const steps = FULL_MODE_STEPS.filter((s) => !(skipBuild && s.id === "build")).map((s) => ({
      ...s,
      reasons: ["full-mode"],
    }));
    return {
      mode: "full",
      docsOnly: false,
      changedFiles: normalized,
      steps,
    };
  }

  if (isDocsOnly(normalized)) {
    return {
      mode: "docs-only",
      docsOnly: true,
      changedFiles: normalized,
      steps: [],
    };
  }

  /** @type {Map<string, { id: string, script: string, label: string, reasons: Set<string> }>} */
  const stepMap = new Map();

  for (const step of CORE_STEPS) {
    if (skipBuild && step.id === "build") continue;
    stepMap.set(step.id, { ...step, reasons: new Set(["core"]) });
  }

  for (const rule of CONDITIONAL_RULES) {
    const matchedFiles = normalized.filter((f) => rule.patterns.some((re) => re.test(f)));
    if (matchedFiles.length === 0) continue;
    for (const step of rule.steps) {
      const existing = stepMap.get(step.id);
      if (existing) {
        existing.reasons.add(rule.id);
      } else {
        stepMap.set(step.id, { ...step, reasons: new Set([rule.id]) });
      }
    }
  }

  const steps = [...stepMap.values()].map((s) => ({
    id: s.id,
    script: s.script,
    label: s.label,
    reasons: [...s.reasons],
  }));

  return {
    mode: "smart",
    docsOnly: false,
    changedFiles: normalized,
    steps,
  };
}

/**
 * Render a Markdown summary report suitable for Release Review.
 * @param {object} summary
 * @returns {string}
 */
export function renderMarkdownReport(summary) {
  const lines = [];
  lines.push("# CI Gate Verification Report");
  lines.push("");
  lines.push(`- **Timestamp**: ${summary.timestamp}`);
  lines.push(`- **Mode**: \`${summary.mode}\``);
  lines.push(`- **Git HEAD**: \`${summary.head}\` (${summary.branch})`);
  lines.push(`- **Overall Verdict**: **${summary.verdict}**`);
  lines.push(`- **Total Duration**: ${(summary.totalDurationMs / 1000).toFixed(1)}s`);
  lines.push("");

  if (summary.docsOnly) {
    lines.push("> Documentation/skill-only changes detected; runtime build & browser checks were skipped.");
    lines.push("");
  }

  lines.push("## Step Results");
  lines.push("");
  lines.push("| Step | Script | Trigger | Status | Duration | Log |");
  lines.push("| --- | --- | --- | --- | --- | --- |");
  for (const r of summary.results) {
    const duration = r.durationMs != null ? `${(r.durationMs / 1000).toFixed(1)}s` : "-";
    const logCell = r.logPath ? `\`${r.logPath}\`` : "-";
    lines.push(
      `| ${r.label} | \`npm run ${r.script}\` | ${r.reasons.join(", ")} | **${r.status}** | ${duration} | ${logCell} |`
    );
  }
  lines.push("");

  if (summary.changedFiles.length > 0) {
    lines.push("## Changed Files Considered");
    lines.push("");
    for (const f of summary.changedFiles) {
      lines.push(`- \`${f}\``);
    }
    lines.push("");
  }

  return lines.join("\n");
}
