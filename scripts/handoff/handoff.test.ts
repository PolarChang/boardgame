import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import {
  auditWorkPackage,
  handoffToPeer,
  initWorkPackage,
  recoverInterruptedSession,
  reviewImplementation,
  reviewSpec,
  saveCheckpoint,
  submitForReview,
  syncOrCheckSkills,
} from "./handoff.mjs";

async function createIsolatedGitRepo(prefix: string) {
  await mkdir(resolve("tmp/handoff-tests"), { recursive: true });
  const cwd = await mkdtemp(resolve(`tmp/handoff-tests/${prefix}-`));
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

  git("init", "--quiet");
  await mkdir(join(cwd, "src"), { recursive: true });
  await mkdir(join(cwd, "docs"), { recursive: true });
  await mkdir(join(cwd, "scripts/verification"), { recursive: true });
  await writeFile(join(cwd, ".gitignore"), "/tmp/\n/node_modules/\n", "utf8");
  await writeFile(join(cwd, "AGENTS.md"), "# Rules\n", "utf8");
  await writeFile(join(cwd, "docs/verification-mechanism.md"), "# Verification\n", "utf8");
  await writeFile(
    join(cwd, "scripts/verification/observe-rules.json"),
    JSON.stringify({ schema: 1, mode: "observe", rules: [] }),
    "utf8"
  );
  await writeFile(join(cwd, "src/feature.ts"), "export const answer = 41;\n", "utf8");

  git("add", ".");
  git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "--quiet", "-m", "Base commit");
  const baseSha = git("rev-parse", "HEAD");
  return { cwd, baseSha, git };
}

describe("Antigravity <-> Codex handoff & two-stage supervision engine", { timeout: 20_000 }, () => {
  it("completes full two-stage supervision with mid-task low-token handoff and cumulative budget inheritance", async () => {
    const { cwd, baseSha } = await createIsolatedGitRepo("happy-path");
    try {
      // Pre-existing dirty file unrelated to this work package (mirrors real active workspace).
      await writeFile(join(cwd, "src/unrelated-dirty.ts"), "export const wip = true;\n", "utf8");

      const initState = await initWorkPackage({
        cwd,
        workPackageId: "WP-HANDOFF-01",
        author: "antigravity",
        objective: "Fix answer calculation and preserve boundary behavior",
        outOfScope: "Backend schema migration",
        acceptanceCriteria: [
          "answer equals 42 for valid input",
          "invalid input throws explicit error",
        ],
        requiredChecks: ["test", "lint", "build"],
        baseSha,
      });
      expect(initState.phase).toBe("AWAITING_STAGE1_REVIEW");
      expect(initState.expectedReviewer).toBe("codex");

      // Stage 1 peer spec review by Codex.
      const s1 = await reviewSpec({
        cwd,
        reviewer: "codex",
        verdict: "APPROVED",
        notes: "Observable criteria and checks verified",
      });
      expect(s1.phase).toBe("IN_IMPLEMENTATION");

      // Antigravity edits feature file and saves a write-ahead checkpoint, then hits low token quota.
      await writeFile(join(cwd, "src/feature.ts"), "export const answer = 42;\n", "utf8");
      await saveCheckpoint({
        cwd,
        actor: "antigravity",
        reason: "completed-core-edit",
        completed: "Updated src/feature.ts to 42",
        nextAction: "Add boundary validation and run test/lint/build",
        budgetUpdates: { addStrategyRounds: 1, addActiveMinutes: 25 },
      });

      const handoff = await handoffToPeer({
        cwd,
        fromAgent: "antigravity",
        toAgent: "codex",
        reason: "token-quota-low",
        completed: "Core edit done; handing off before running full suite",
        nextAction: "Add unit test, run test/lint/build, and submit for Stage 2 review",
        budgetUpdates: { addFixRounds: 1, addActiveMinutes: 5 },
      });
      expect(handoff.state.activeAgent).toBe("codex");
      expect(handoff.state.expectedReviewer).toBe("antigravity");
      expect(handoff.state.budget.strategyRoundsUsed).toBe(1);
      expect(handoff.state.budget.fixRoundsUsed).toBe(1);
      expect(handoff.state.budget.activeMinutesUsed).toBe(30);
      // Pre-existing dirty file is NOT counted in deltaFilesSinceInit!
      expect(handoff.inspection.deltaFilesSinceInit).toEqual(["src/feature.ts"]);

      // Codex finishes test file (untracked new file) and submits for review.
      await writeFile(join(cwd, "src/feature.test.ts"), "export const tested = true;\n", "utf8");
      const sub = await submitForReview({
        cwd,
        author: "codex",
        checks: { test: "PASS", lint: "PASS", build: "PASS" },
        evidencePaths: ["tmp/verification/results.json"],
        completed: "Added test and ran test/lint/build",
        budgetUpdates: { addActiveMinutes: 15 },
      });
      expect(sub.state.phase).toBe("AWAITING_STAGE2_REVIEW");
      expect(sub.state.expectedReviewer).toBe("antigravity");
      expect(sub.state.budget.activeMinutesUsed).toBe(45);
      expect(sub.inspection.deltaFilesSinceInit).toEqual(["src/feature.test.ts", "src/feature.ts"]);

      // Antigravity performs independent Stage 2 review.
      const s2 = await reviewImplementation({
        cwd,
        reviewer: "antigravity",
        verdict: "APPROVED",
        notes: "Diff inspected; assertions intact and all required checks PASS",
      });
      expect(s2.state.phase).toBe("COMPLETED");
      expect(s2.inspection.readyForCompletion).toBe(true);
      expect(s2.inspection.humanReviewRequired).toBe(false);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });

  it("blocks self-review in both Stage 1 and Stage 2, and invalidates stale evidence after 1-byte file edits", async () => {
    const { cwd, baseSha } = await createIsolatedGitRepo("tamper-checks");
    try {
      await initWorkPackage({
        cwd,
        workPackageId: "WP-TAMPER-02",
        author: "codex",
        acceptanceCriteria: ["Observable behavior A"],
        requiredChecks: ["test"],
        baseSha,
        objective: "Verify tamper detection",
      });

      // Fault 1: Stage 1 self-review rejected.
      await expect(
        reviewSpec({ cwd, reviewer: "codex", verdict: "APPROVED" })
      ).rejects.toThrow(/Self-review forbidden/);

      // Valid Stage 1 approval by Antigravity.
      await reviewSpec({ cwd, reviewer: "antigravity", verdict: "APPROVED" });

      await writeFile(join(cwd, "src/new-untracked.ts"), "export const v = 1;\n", "utf8");
      await submitForReview({
        cwd,
        author: "codex",
        checks: { test: "PASS" },
      });

      // Fault 2: Stage 2 self-review rejected.
      await expect(
        reviewImplementation({ cwd, reviewer: "codex", verdict: "APPROVED" })
      ).rejects.toThrow(/Self-review forbidden/);

      // Fault 3: 1-byte edit to untracked file after submission blocks Stage 2 review!
      await writeFile(join(cwd, "src/new-untracked.ts"), "export const v = 2;\n", "utf8");
      await expect(
        reviewImplementation({ cwd, reviewer: "antigravity", verdict: "APPROVED" })
      ).rejects.toThrow(/Workspace drifted since submission/);

      const midAudit = await auditWorkPackage({ cwd });
      expect(midAudit.readyForCompletion).toBe(false);
      expect(midAudit.issues.some((i) => i.startsWith("STALE_SUBMISSION_EVIDENCE"))).toBe(true);

      // Re-submit on updated tree, approve Stage 2, then mutate tracked file -> invalidates Stage 2!
      await submitForReview({ cwd, author: "codex", checks: { test: "PASS" } });
      const approved = await reviewImplementation({
        cwd,
        reviewer: "antigravity",
        verdict: "APPROVED",
      });
      expect(approved.inspection.readyForCompletion).toBe(true);

      await writeFile(join(cwd, "src/feature.ts"), "export const answer = 999;\n", "utf8");
      const postTamperAudit = await auditWorkPackage({ cwd });
      expect(postTamperAudit.readyForCompletion).toBe(false);
      expect(postTamperAudit.stage2Status).toBe("STALE_STAGE2_REVIEW");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });

  it("prevents budget counter regression, enforces round caps, rejects incomplete checks, and flags protected rule edits for human review", async () => {
    const { cwd, baseSha } = await createIsolatedGitRepo("budget-and-rules");
    try {
      await initWorkPackage({
        cwd,
        workPackageId: "WP-BUDGET-03",
        author: "antigravity",
        objective: "Test budget & rule guardrails",
        acceptanceCriteria: ["Guarded behavior"],
        requiredChecks: ["test", "verify"],
        baseSha,
      });
      await reviewSpec({ cwd, reviewer: "codex", verdict: "APPROVED" });

      await saveCheckpoint({
        cwd,
        actor: "antigravity",
        budgetUpdates: { strategyRoundsUsed: 2, fixRoundsUsed: 2 },
      });

      // Attempting to reset or lower counters during handoff is forbidden.
      await expect(
        handoffToPeer({
          cwd,
          fromAgent: "antigravity",
          toAgent: "codex",
          budgetUpdates: { strategyRoundsUsed: 1 },
        })
      ).rejects.toThrow(/Budget counter regression forbidden/);

      // Modifying AGENTS.md triggers humanReviewRequired.
      await writeFile(join(cwd, "AGENTS.md"), "# Modified Rules\n", "utf8");
      await submitForReview({
        cwd,
        author: "antigravity",
        checks: { test: "PASS", verify: "NOT_RUN" },
      });

      // Cannot approve Stage 2 while verify=NOT_RUN.
      await expect(
        reviewImplementation({ cwd, reviewer: "codex", verdict: "APPROVED" })
      ).rejects.toThrow(/Cannot APPROVE Stage 2 while required check "verify" is "NOT_RUN"/);

      // Even after verify=PASS, protected rule modification leaves phase as APPROVED_PENDING_HUMAN for peer reviewer.
      await submitForReview({
        cwd,
        author: "antigravity",
        checks: { test: "PASS", verify: "PASS" },
      });
      const peerApproved = await reviewImplementation({
        cwd,
        reviewer: "codex",
        verdict: "APPROVED",
      });
      expect(peerApproved.state.humanReviewRequired).toBe(true);
      expect(peerApproved.state.phase).toBe("APPROVED_PENDING_HUMAN");

      // Exceeding maxFixRounds (3) blocks completion and escalates to human.
      await saveCheckpoint({
        cwd,
        actor: "antigravity",
        budgetUpdates: { addFixRounds: 2 }, // 2 + 2 = 4 > 3
      });
      const overBudgetAudit = await auditWorkPackage({ cwd });
      expect(overBudgetAudit.readyForCompletion).toBe(false);
      expect(overBudgetAudit.issues.some((i) => i.startsWith("BUDGET_EXCEEDED"))).toBe(true);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });

  it("recovers cleanly from abrupt mid-turn token exhaustion and surfaces uncheckpointed file drift plus verification artifacts", async () => {
    const { cwd, baseSha } = await createIsolatedGitRepo("crash-recovery");
    try {
      await initWorkPackage({
        cwd,
        workPackageId: "WP-RECOVER-04",
        author: "antigravity",
        objective: "Survive sudden token exhaustion mid-turn",
        acceptanceCriteria: ["State reconstructed without guessing"],
        requiredChecks: ["test"],
        baseSha,
      });
      await reviewSpec({ cwd, reviewer: "codex", verdict: "APPROVED" });
      await saveCheckpoint({
        cwd,
        actor: "antigravity",
        completed: "Checkpoint 1 saved",
        budgetUpdates: { addActiveMinutes: 10 },
      });

      // Simulate Antigravity editing files and running Playwright verify, then running out of tokens before checkpoint/handoff!
      await writeFile(join(cwd, "src/feature.ts"), "export const answer = 100;\n", "utf8");
      await writeFile(join(cwd, "src/mid-turn-helper.ts"), "export const helper = true;\n", "utf8");
      await mkdir(join(cwd, "tmp/verification"), { recursive: true });
      await writeFile(
        join(cwd, "tmp/verification/version.json"),
        JSON.stringify({ head: baseSha }),
        "utf8"
      );
      await writeFile(
        join(cwd, "tmp/verification/results.json"),
        JSON.stringify({ stats: { expected: 10, unexpected: 0 } }),
        "utf8"
      );

      const recovered = await recoverInterruptedSession({ cwd, toAgent: "codex" });
      expect(recovered.state.activeAgent).toBe("codex");
      expect(recovered.state.phase).toBe("RECOVERED_HANDOFF");
      expect(recovered.state.budget.activeMinutesUsed).toBe(10);
      expect(recovered.inspection.uncheckpointedDriftFiles).toEqual([
        "src/feature.ts",
        "src/mid-turn-helper.ts",
      ]);
      expect(recovered.inspection.verificationArtifacts.length).toBe(1);

      const briefMarkdown = await readFile(recovered.briefPath, "utf8");
      expect(briefMarkdown).toContain("Uncheckpointed Live Drift Detected");
      expect(briefMarkdown).toContain("`src/mid-turn-helper.ts`");
      expect(briefMarkdown).toContain("verify (fixture E2E)");
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });

  it("syncs and verifies byte-for-byte skill parity between docs/, .agents/skills/, and .codex/skills/", async () => {
    const { cwd } = await createIsolatedGitRepo("skill-parity");
    try {
      const canonical = join(cwd, "docs/agent-handoff-supervision/SKILL.md");
      await mkdir(join(cwd, "docs/agent-handoff-supervision"), { recursive: true });
      await writeFile(canonical, "# Shared Skill Content\n", "utf8");

      const beforeSync = await syncOrCheckSkills({ cwd, mode: "check" });
      expect(beforeSync.ok).toBe(false);

      const synced = await syncOrCheckSkills({ cwd, mode: "sync" });
      expect(synced.ok).toBe(true);
      expect(synced.targets.every((t) => t.matchesCanonical)).toBe(true);

      // Drift 1 byte in .codex copy -> check must fail.
      await writeFile(
        join(cwd, ".codex/skills/agent-handoff-supervision/SKILL.md"),
        "# Drifted Skill Content\n",
        "utf8"
      );
      const drifted = await syncOrCheckSkills({ cwd, mode: "check" });
      expect(drifted.ok).toBe(false);
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
});
