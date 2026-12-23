/**
 * Pure helpers for single-pass Codex collaboration:
 * - stage="spec":   Stage 1 pre-implementation test-scope review (freeze test matrix once)
 * - stage="verify": Stage 2 post-implementation contract check (judge strictly against frozen plan)
 * - stage="retro":  Post-delivery 1-shot workflow retrospective (how to make the next run smoother)
 */

export function buildCodexReviewPrompt({
  stage = "verify",
  taskTitle = "",
  changedFiles = /** @type {string[]} */ ([]),
  testPlanMd = "",
  ciSummaryMd = "",
  extraContext = "",
}) {
  if (stage === "spec") {
    const lines = [
      "You are performing a ONE-SHOT Stage 1 Pre-Implementation Test-Scope Review as Codex for D:/Boardgame.",
      "Do NOT edit any files. Your goal is to catch missing test scope BEFORE coding starts so there is NO multi-round ping-pong later.",
      "",
    ];
    if (taskTitle) lines.push("## Task", taskTitle, "");
    if (testPlanMd) lines.push("## Proposed Spec & Frozen Test Matrix", testPlanMd.trim(), "");
    if (extraContext) lines.push("## Additional Context", extraContext.trim(), "");
    lines.push(
      "## Review Instructions (Single-Pass Spec Lock)",
      "1. Check if the proposed Test Matrix misses any high-risk edge cases, states, dark/light surfaces, or regression paths.",
      "2. Keep additions concrete, minimal, and testable. Do NOT expand product scope.",
      "3. Start with `VERDICT: PASS` (plan is complete) or `VERDICT: CHANGES_REQUESTED` (list exact test cases to add before coding).",
      "4. Sections: `### Missing Test Cases` (or `None`), `### Summary` (1-2 sentences in Traditional Chinese).",
      ""
    );
    return lines.join("\n");
  }

  if (stage === "retro") {
    const lines = [
      "You are conducting a ONE-SHOT Post-Delivery Process Retrospective as Codex for D:/Boardgame.",
      "Do NOT edit any files.",
      "",
    ];
    if (taskTitle) lines.push("## Completed Task", taskTitle, "");
    if (extraContext) lines.push("## Delivery & Review History", extraContext.trim(), "");
    lines.push(
      "## Retro Instructions",
      "Provide a concise retrospective in Traditional Chinese (max 6 bullets):",
      "1. What caused extra handoffs or rework in this task?",
      "2. What exact item should be added to `docs/delivery-test-checklist.md` so Stage 1 catches it upfront next time?",
      "3. One concrete improvement to make the Antigravity <-> Codex workflow smoother next run.",
      ""
    );
    return lines.join("\n");
  }

  // Default: stage === "verify"
  const lines = [
    "You are performing a ONE-SHOT Stage 2 Contract Verification Review as Codex for D:/Boardgame.",
    "Do NOT edit any files. Judge STRICTLY against the frozen Test Matrix and Delivery Report below to avoid multi-round ping-pong.",
    "",
  ];

  if (taskTitle) lines.push("## Task", taskTitle, "");

  if (testPlanMd) {
    lines.push("## Frozen Test Matrix (Authoritative Scope)", testPlanMd.trim(), "");
  }

  if (changedFiles.length > 0) {
    lines.push("## Scoped Changed Files");
    for (const f of changedFiles) lines.push(`- ${f}`);
    lines.push("");
  }

  if (ciSummaryMd) {
    lines.push("## Complete Delivery & Verification Report", ciSummaryMd.trim(), "");
  }

  if (extraContext) {
    lines.push("## Additional Context", extraContext.trim(), "");
  }

  lines.push(
    "## Review Instructions (Strict Single-Pass Verification)",
    "1. Verify the implementation and report against EVERY item in the Frozen Test Matrix.",
    "2. Only mark `VERDICT: CHANGES_REQUESTED` for concrete defects that violate the Frozen Test Matrix, break existing behavior, or introduce security/secret bugs.",
    "3. Any out-of-scope ideas or nice-to-have improvements MUST go under `### Non-Blocking / Follow-up` (for a future Plane card) and MUST NOT block this delivery.",
    "4. Start with ONE exact first line: `VERDICT: PASS` or `VERDICT: CHANGES_REQUESTED`.",
    "5. Follow with `### Blocking Issues` (or `None`), `### Non-Blocking / Follow-up`, and `### Summary` (1-2 sentences in Traditional Chinese).",
    ""
  );

  return lines.join("\n");
}

/**
 * Parse Codex's structured verdict from its review markdown output.
 * @param {string} text
 * @returns {"PASS" | "CHANGES_REQUESTED" | "INCONCLUSIVE"}
 */
export function parseCodexVerdict(text) {
  const normalized = String(text ?? "").trim();
  if (!normalized) return "INCONCLUSIVE";

  const firstLines = normalized.split(/\r?\n/).slice(0, 5);
  for (const line of firstLines) {
    const clean = line.replace(/^[#*`\s>-]+/, "").trim();
    if (/^VERDICT:\s*PASS\b/i.test(clean)) return "PASS";
    if (/^VERDICT:\s*CHANGES_REQUESTED\b/i.test(clean)) return "CHANGES_REQUESTED";
  }

  if (/\bVERDICT:\s*CHANGES_REQUESTED\b/i.test(normalized)) return "CHANGES_REQUESTED";
  if (/\bVERDICT:\s*PASS\b/i.test(normalized)) return "PASS";
  return "INCONCLUSIVE";
}
