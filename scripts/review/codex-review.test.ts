import { describe, it, expect } from "vitest";
import { buildCodexReviewPrompt, parseCodexVerdict } from "./codex-review-lib.mjs";

describe("Codex Stage 2 review helpers", () => {
  it("parses PASS and CHANGES_REQUESTED verdicts reliably", () => {
    expect(parseCodexVerdict("VERDICT: PASS\n\n### Blocking Issues\nNone")).toBe("PASS");
    expect(parseCodexVerdict("**VERDICT: CHANGES_REQUESTED**\n\n- Bug in NumericInput")).toBe(
      "CHANGES_REQUESTED"
    );
    expect(parseCodexVerdict("## Codex Review\nVERDICT: PASS\nLooks good")).toBe("PASS");
    expect(parseCodexVerdict("No clear verdict here")).toBe("INCONCLUSIVE");
    expect(parseCodexVerdict("")).toBe("INCONCLUSIVE");
  });

  it("builds a self-contained read-only review prompt with files and CI summary", () => {
    const prompt = buildCodexReviewPrompt({
      taskTitle: "柔化深色模式對比",
      changedFiles: ["src/app/globals.css", "tailwind.config.ts"],
      ciSummaryMd: "- Overall Verdict: PASS",
    });
    expect(prompt).toContain("Do NOT edit any files");
    expect(prompt).toContain("柔化深色模式對比");
    expect(prompt).toContain("- src/app/globals.css");
    expect(prompt).toContain("Overall Verdict: PASS");
    expect(prompt).toContain("VERDICT: PASS");
    expect(prompt).toContain("VERDICT: CHANGES_REQUESTED");
  });

  it("supports Stage 1 spec-lock and post-delivery retro prompt modes", () => {
    const specPrompt = buildCodexReviewPrompt({
      stage: "spec",
      taskTitle: "測試規格審查",
      testPlanMd: "- TC-1: 清空數字框後不回填",
    });
    expect(specPrompt).toContain("Stage 1 Pre-Implementation Test-Scope Review");
    expect(specPrompt).toContain("TC-1: 清空數字框後不回填");

    const retroPrompt = buildCodexReviewPrompt({
      stage: "retro",
      taskTitle: "結案復盤",
      extraContext: "共進行 3 輪審核",
    });
    expect(retroPrompt).toContain("Post-Delivery Process Retrospective");
    expect(retroPrompt).toContain("docs/delivery-test-checklist.md");
  });
});
