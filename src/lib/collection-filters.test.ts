import { describe, expect, it } from "vitest";
import type { NotionGame } from "./types";
import {
  clampWeightRange,
  compareCollectionGames,
  matchesBestPlayers,
  matchesComplexityRange,
  parseSortBy,
} from "./collection-filters";

function makeGame(overrides: Partial<NotionGame>): NotionGame {
  return {
    pageId: "p1",
    bggId: 1,
    name: "Sample Game",
    chineseName: "",
    image: "https://cf.geekdo-images.com/sample.jpg",
    minPlayers: 2,
    maxPlayers: 4,
    bestPlayers: "3",
    playTime: 60,
    complexity: 2.5,
    rating: 7.5,
    playCount: 0,
    bggLink: "https://boardgamegeek.com/boardgame/1",
    ownership: "Owned",
    type: "Base",
    ...overrides,
  };
}

describe("collection-filters", () => {
  it("parses valid sort modes and falls back to rating_desc", () => {
    expect(parseSortBy("playtime_asc")).toBe("playtime_asc");
    expect(parseSortBy("name_asc")).toBe("name_asc");
    expect(parseSortBy("least_played")).toBe("least_played");
    expect(parseSortBy("weight_asc")).toBe("weight_asc");
    expect(parseSortBy("unknown")).toBe("rating_desc");
    expect(parseSortBy(null)).toBe("rating_desc");
  });

  it("clamps weight range within 1.0..5.0 and maintains min <= max", () => {
    expect(clampWeightRange(1.2, 3.8)).toEqual({ minWeight: 1.2, maxWeight: 3.8 });
    expect(clampWeightRange(0.2, 6.5)).toEqual({ minWeight: 1, maxWeight: 5 });
    expect(clampWeightRange(4.0, 2.5)).toEqual({ minWeight: 2.5, maxWeight: 2.5 });
    expect(clampWeightRange(Number.NaN, 2.4)).toEqual({ minWeight: 1, maxWeight: 2.4 });
  });

  it("matches bestPlayers including ranges, lists, 5+, and empty values", () => {
    expect(matchesBestPlayers("2-4", 3)).toBe(true);
    expect(matchesBestPlayers("2-4", 1)).toBe(false);
    expect(matchesBestPlayers("2,4", 2)).toBe(true);
    expect(matchesBestPlayers("2,4", 3)).toBe(false);
    expect(matchesBestPlayers("5-6", 5)).toBe(true);
    expect(matchesBestPlayers("6", 5)).toBe(true);
    expect(matchesBestPlayers("5+", 5)).toBe(true);
    expect(matchesBestPlayers("2-4", 5)).toBe(false);
    expect(matchesBestPlayers("", 4)).toBe(true);
  });

  it("excludes out-of-range bestPlayers when playable range is provided while keeping valid solo control group", () => {
    // Out-of-range bestPlayers="1" on 3-8 / 4-12 / 2-5 games must never match 1-player best
    expect(matchesBestPlayers("1", 1, 3, 8)).toBe(false);
    expect(matchesBestPlayers("1", 1, 4, 12)).toBe(false);
    expect(matchesBestPlayers("1", 1, 2, 5)).toBe(false);
    expect(matchesBestPlayers("1", 4, 3, 8)).toBe(false);
    // Valid solo control group: Mage Knight (1-4 players, best 1)
    expect(matchesBestPlayers("1", 1, 1, 4)).toBe(true);
    // Partial out-of-range keeps valid values only
    expect(matchesBestPlayers("1,3", 1, 2, 4)).toBe(false);
    expect(matchesBestPlayers("1,3", 3, 2, 4)).toBe(true);
    // Blank still surfaces under missing-data group
    expect(matchesBestPlayers("", 1, 1, 4)).toBe(true);
  });

  it("matches complexity range with inclusive boundaries and keeps missing complexity", () => {
    expect(matchesComplexityRange(2.5, 1.0, 2.5)).toBe(true);
    expect(matchesComplexityRange(2.6, 1.0, 2.5)).toBe(false);
    expect(matchesComplexityRange(1.8, 2.0, 4.0)).toBe(false);
    expect(matchesComplexityRange(0, 2.0, 3.0)).toBe(true);
  });

  it("sorts by playtime_asc placing unknown (0) playtime last", () => {
    const games = [
      makeGame({ pageId: "a", name: "Long", playTime: 120 }),
      makeGame({ pageId: "b", name: "Unknown", playTime: 0 }),
      makeGame({ pageId: "c", name: "Short", playTime: 30 }),
    ];
    const sorted = [...games].sort((a, b) => compareCollectionGames(a, b, "playtime_asc"));
    expect(sorted.map((g) => g.pageId)).toEqual(["c", "a", "b"]);
  });

  it("sorts by name_asc using display title", () => {
    const games = [
      makeGame({ pageId: "a", name: "Zulu", chineseName: "" }),
      makeGame({ pageId: "b", name: "Alpha", chineseName: "" }),
      makeGame({ pageId: "c", name: "Beta", chineseName: "" }),
    ];
    const sorted = [...games].sort((a, b) => compareCollectionGames(a, b, "name_asc"));
    expect(sorted.map((g) => g.pageId)).toEqual(["b", "c", "a"]);
  });

  it("sorts by least_played with never-played first, then oldest lastPlayedDate, then playCount", () => {
    const games = [
      makeGame({ pageId: "recent", name: "Recent", playCount: 3, lastPlayedDate: "2026-12-01" }),
      makeGame({ pageId: "old", name: "Old", playCount: 5, lastPlayedDate: "2025-04-10" }),
      makeGame({ pageId: "never", name: "Never", playCount: 0 }),
      makeGame({ pageId: "nodate", name: "NoDate", playCount: 2 }),
    ];
    const sorted = [...games].sort((a, b) => compareCollectionGames(a, b, "least_played"));
    expect(sorted.map((g) => g.pageId)).toEqual(["never", "nodate", "old", "recent"]);
  });
});
