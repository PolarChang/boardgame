import { describe, expect, it } from "vitest";
import {
  MAX_PICKS_COMPARISON,
  UNKNOWN_VALUE,
  getPicksComparisonValues,
  resolveSelectedPicks,
  togglePickComparisonSelection,
  type PicksComparisonItem,
} from "./picks-comparison";

function makeItem(overrides: Partial<PicksComparisonItem> = {}): PicksComparisonItem {
  return {
    bggId: "224517",
    primaryName: "工業革命：伯明罕",
    englishName: "Brass: Birmingham",
    chineseName: "工業革命：伯明罕",
    year: 2018,
    image: "",
    minPlayers: 2,
    maxPlayers: 4,
    bestFor: [3, 4],
    bestPlayersSummary: [3, 4],
    playTime: 120,
    weight: 3.87,
    rating: 8.59,
    usersRated: 48200,
    bggRank: 1,
    categories: ["Economic", "Industry / Manufacturing"],
    mechanics: ["Hand Management"],
    ...overrides,
  };
}

describe("picks-comparison", () => {
  it("formats_complete_item_fields_accurately_from_source_data", () => {
    const values = getPicksComparisonValues(makeItem());
    expect(values.players).toBe("2–4人（最佳 3–4人）");
    expect(values.playTime).toBe("120 分鐘");
    expect(values.complexity).toBe("3.9 / 5");
    expect(values.reason).toBe(
      "BGG #1 · 評分 8.59（48,200 人評價） · 最佳 3–4人 · Economic、Industry / Manufacturing",
    );
  });

  it("marks_missing_or_invalid_fields_as_unknown_without_fabricating", () => {
    const values = getPicksComparisonValues(
      makeItem({
        minPlayers: 0,
        maxPlayers: 0,
        bestFor: [],
        bestPlayersSummary: [],
        playTime: 0,
        weight: 0,
        rating: 0,
        usersRated: 0,
        bggRank: 0,
        categories: [],
      }),
    );
    expect(values.players).toBe(UNKNOWN_VALUE);
    expect(values.playTime).toBe(UNKNOWN_VALUE);
    expect(values.complexity).toBe(UNKNOWN_VALUE);
    expect(values.reason).toBe(UNKNOWN_VALUE);
  });

  it("handles_inverted_player_range_and_out_of_bound_complexity_as_unknown", () => {
    const values = getPicksComparisonValues(
      makeItem({
        minPlayers: 5,
        maxPlayers: 2,
        bestFor: [],
        bestPlayersSummary: [],
        weight: 6.2,
      }),
    );
    expect(values.players).toBe(UNKNOWN_VALUE);
    expect(values.complexity).toBe(UNKNOWN_VALUE);
  });

  it("enforces_max_three_selection_limit_and_allows_deselection", () => {
    let state = togglePickComparisonSelection([], "1");
    expect(state).toEqual({ selectedIds: ["1"], limitReached: false });

    state = togglePickComparisonSelection(state.selectedIds, "2");
    state = togglePickComparisonSelection(state.selectedIds, "3");
    expect(state.selectedIds).toHaveLength(MAX_PICKS_COMPARISON);
    expect(state.limitReached).toBe(false);

    // 4th selection is blocked
    const blocked = togglePickComparisonSelection(state.selectedIds, "4");
    expect(blocked).toEqual({ selectedIds: ["1", "2", "3"], limitReached: true });

    // Deselecting an existing item works
    const removed = togglePickComparisonSelection(state.selectedIds, "2");
    expect(removed).toEqual({ selectedIds: ["1", "3"], limitReached: false });
  });

  it("deduplicates_items_appearing_across_multiple_sections_and_preserves_selection_order", () => {
    const gameA = makeItem({ bggId: "100", primaryName: "Game A" });
    const gameB = makeItem({ bggId: "200", primaryName: "Game B" });
    const resolved = resolveSelectedPicks(
      ["200", "100", "missing"],
      [
        { count: 2, games: [gameA, gameB] },
        { count: 3, games: [gameA] },
      ],
    );
    expect(resolved.map((g) => g.bggId)).toEqual(["200", "100"]);
  });
});
