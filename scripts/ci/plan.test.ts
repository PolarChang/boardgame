import { describe, it, expect } from "vitest";
import { buildCiPlan, isDocsOnly, renderMarkdownReport } from "./plan.mjs";

describe("CI gate smart planning", () => {
  it("runs core tier for standard UI component changes", () => {
    const plan = buildCiPlan({
      changedFiles: ["src/components/GameCard.tsx", "src/app/page.tsx"],
    });
    expect(plan.mode).toBe("smart");
    expect(plan.steps.map((s) => s.id)).toEqual(["check:lock", "lint", "test:unit", "build", "sit"]);
  });

  it("adds verify:integration when auth or publication routes change", () => {
    const plan = buildCiPlan({
      changedFiles: ["src/app/api/rules/knowledge/publish/route.ts"],
    });
    expect(plan.steps.map((s) => s.id)).toContain("verify:integration");
  });

  it("adds verify:pdf when PDF reader or source viewer changes", () => {
    const plan = buildCiPlan({
      changedFiles: ["src/components/RuleImageViewer.tsx"],
    });
    expect(plan.steps.map((s) => s.id)).toContain("verify:pdf");
  });

  it("adds property and differential tests when picks or editorial lib changes", () => {
    const plan = buildCiPlan({
      changedFiles: ["src/lib/picks.ts"],
    });
    const ids = plan.steps.map((s) => s.id);
    expect(ids).toContain("verify:properties");
    expect(ids).toContain("verify:differential");
  });

  it("adds verify:meeting when meeting service changes", () => {
    const plan = buildCiPlan({
      changedFiles: ["src/meeting-service/summary.ts"],
    });
    expect(plan.steps.map((s) => s.id)).toContain("verify:meeting");
  });

  it("returns docs-only plan when only markdown or skill files change", () => {
    expect(isDocsOnly(["docs/verification-mechanism.md", ".agents/skills/autonomous-delivery/SKILL.md"])).toBe(true);
    const plan = buildCiPlan({
      changedFiles: ["AGENTS.md", "docs/readme.md"],
    });
    expect(plan.mode).toBe("docs-only");
    expect(plan.docsOnly).toBe(true);
    expect(plan.steps).toEqual([]);
  });

  it("runs full suite when full=true even for docs-only files", () => {
    const plan = buildCiPlan({
      changedFiles: ["AGENTS.md"],
      full: true,
    });
    expect(plan.mode).toBe("full");
    expect(plan.steps.map((s) => s.id)).toEqual([
      "check:lock",
      "lint",
      "test",
      "build",
      "sit",
      "verify:integration",
      "verify:properties",
      "verify:differential",
      "verify:pdf",
    ]);
  });

  it.each([true, false])("checks the lock even when skipping build (full=%s)", (full) => {
    const plan = buildCiPlan({ changedFiles: ["package.json"], full, skipBuild: true });
    expect(plan.steps[0].id).toBe("check:lock");
    expect(plan.steps.map((step) => step.id)).not.toContain("build");
  });

  it("renders a markdown summary table with verdict and steps", () => {
    const md = renderMarkdownReport({
      timestamp: "2026-12-10T12:00:00.000Z",
      head: "abc1234",
      branch: "main",
      mode: "smart",
      docsOnly: false,
      changedFiles: ["src/app/page.tsx"],
      verdict: "PASS",
      totalDurationMs: 12345,
      results: [
        {
          id: "lint",
          script: "lint",
          label: "ESLint",
          reasons: ["core"],
          status: "PASS",
          durationMs: 2500,
          logPath: "tmp/ci-gate/logs/lint.log",
        },
      ],
    });
    expect(md).toContain("**PASS**");
    expect(md).toContain("`npm run lint`");
    expect(md).toContain("`tmp/ci-gate/logs/lint.log`");
  });
});
