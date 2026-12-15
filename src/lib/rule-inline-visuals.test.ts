import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  getAllInlineRuleVisualEntries,
  getInlineRuleVisuals,
} from "./rule-inline-visuals";

const PUBLIC_ROOT = resolve(process.cwd(), "public");

describe("getInlineRuleVisuals", () => {
  it("returns_mapped_token_visuals_for_trismegistus_terms", () => {
    const termIds = [
      "TERM-001",
      "TERM-002",
      "TERM-003",
      "TERM-004",
      "TERM-005",
      "TERM-006",
      "TERM-007",
      "TERM-008",
      "TERM-009",
      "TERM-010",
      "TERM-012",
      "TERM-013",
      "TERM-015",
      "TERM-017",
    ];
    for (const id of termIds) {
      const visuals = getInlineRuleVisuals("bgg-281442", id);
      expect(visuals.length, `expected visuals for ${id}`).toBeGreaterThan(0);
      for (const item of visuals) {
        expect(item.src).toMatch(/^\/knowledge\/visuals\/bgg-281442\/.+\.webp$/);
        expect(item.caption.trim().length).toBeGreaterThan(0);
        expect(item.alt.trim().length).toBeGreaterThan(0);
        expect(item.page).toBeGreaterThan(0);
      }
    }
  });

  it("returns_mapped_action_and_board_visuals_for_trismegistus_rules", () => {
    const ruleIds = [
      "RULE-001",
      "RULE-002",
      "RULE-003",
      "RULE-004",
      "RULE-005",
      "RULE-006",
      "RULE-007",
      "RULE-008",
      "RULE-009",
      "RULE-010",
      "RULE-011",
      "RULE-012",
      "RULE-014",
      "RULE-015",
    ];
    for (const id of ruleIds) {
      const visuals = getInlineRuleVisuals("bgg-281442", id);
      expect(visuals.length, `expected visuals for ${id}`).toBeGreaterThan(0);
    }
  });

  it("returns_empty_array_for_unknown_game_or_block", () => {
    expect(getInlineRuleVisuals("unknown-game", "RULE-001")).toEqual([]);
    expect(getInlineRuleVisuals("bgg-281442", "RULE-999")).toEqual([]);
    expect(getInlineRuleVisuals("", "")).toEqual([]);
  });

  it("verifies_every_referenced_webp_file_exists_on_disk_and_is_non_empty", () => {
    const entries = getAllInlineRuleVisualEntries("bgg-281442");
    const uniqueSrcs = new Set(
      Object.values(entries)
        .flat()
        .map((item) => item.src)
    );
    expect(uniqueSrcs.size).toBeGreaterThanOrEqual(16);

    for (const src of uniqueSrcs) {
      const rel = src.replace(/^\/+/, "");
      const filePath = resolve(PUBLIC_ROOT, rel);
      expect(existsSync(filePath), `missing WebP asset: ${filePath}`).toBe(true);
      expect(statSync(filePath).size, `empty WebP asset: ${filePath}`).toBeGreaterThan(0);
    }
  });
});
