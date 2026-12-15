import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { getRuleBeginnerGuide } from "./rule-beginner-guide";
import { getInlineRuleVisuals } from "./rule-inline-visuals";

const PUBLIC_ROOT = resolve(process.cwd(), "public");

describe("getRuleBeginnerGuide", () => {
  it("returns_complete_beginner_guide_for_trismegistus", () => {
    const guide = getRuleBeginnerGuide("bgg-281442");
    expect(guide).not.toBeNull();
    if (!guide) return;

    expect(guide.plainGoal.trim().length).toBeGreaterThan(20);
    expect(guide.keyTerms).toHaveLength(5);
    for (const term of guide.keyTerms) {
      expect(term.termId).toMatch(/^TERM-\d{3}$/);
      expect(term.zh.trim().length).toBeGreaterThan(0);
      expect(term.en.trim().length).toBeGreaterThan(0);
      expect(term.oneLiner.trim().length).toBeGreaterThan(10);
      expect(getInlineRuleVisuals("bgg-281442", term.termId).length).toBeGreaterThan(0);
    }

    expect(guide.sampleTurnSteps).toHaveLength(5);
    guide.sampleTurnSteps.forEach((step, idx) => {
      expect(step.stepNumber).toBe(idx + 1);
      expect(step.title.trim().length).toBeGreaterThan(0);
      expect(step.summary.trim().length).toBeGreaterThan(10);
      expect(step.page).toBeGreaterThan(0);

      const rel = step.imageSrc.replace(/^\/+/, "");
      const filePath = resolve(PUBLIC_ROOT, rel);
      expect(existsSync(filePath), `missing WebP for sample turn step ${step.stepNumber}`).toBe(true);
      expect(statSync(filePath).size).toBeGreaterThan(0);
    });

    expect(guide.setup.sharedSteps.length).toBeGreaterThanOrEqual(4);
    expect(guide.setup.playerSteps.length).toBeGreaterThanOrEqual(4);
    expect(guide.setup.playerCountVariants?.map((v) => v.players)).toEqual(["2", "3", "4"]);
    for (const variant of guide.setup.playerCountVariants ?? []) {
      expect(variant.sharedSteps.length).toBeGreaterThanOrEqual(4);
      expect(variant.playerSteps.length).toBeGreaterThanOrEqual(4);
      expect(variant.sourcePage).toBeGreaterThan(0);
    }

    expect(guide.scoring.rows.length).toBeGreaterThanOrEqual(5);
    expect(guide.scoring.tiebreaker.trim().length).toBeGreaterThan(10);
  });

  it("returns_null_for_unconfigured_games", () => {
    expect(getRuleBeginnerGuide("unknown-game")).toBeNull();
    expect(getRuleBeginnerGuide("")).toBeNull();
  });
});
