import { describe, expect, it } from "vitest";
import type { AnalyzerGame } from "./collection-analyzer";
import { buyFit, buyPreference, buyRatingSignals, compareBuyCandidate, parseBuyId, searchBuyGames } from "./analyzer-buy-comparison";

function game(id: number, overrides: Partial<AnalyzerGame> = {}): AnalyzerGame {
  return {
    id, title: `遊戲 ${id}`, english: `Game ${id}`,
    minPlayers: 2, maxPlayers: 4, playTime: 60,
    tags: { categories: ["Economic"], mechanics: ["Hand Management"] },
    ...overrides,
  };
}

const candidate = game(900000001);

describe("買前比較", () => {
  it("accepts only canonical safe base game IDs", () => {
    expect(parseBuyId("42")).toBe(42);
    expect(parseBuyId("9007199254740991")).toBe(Number.MAX_SAFE_INTEGER);
    for (const input of ["", "0", "01", " 2", "2 ", "-1", "+2", "2.0", "1e3", "42,43", "280885", "9007199254740992"]) {
      expect(parseBuyId(input)).toBeNull();
    }
  });

  it("finds ambiguous normalized local titles without selecting one", () => {
    const games = [game(12, { english: "ＣＡＦÉ" }), game(11, { title: "Café 二版" }), game(280885, { title: "Café" })];
    expect(searchBuyGames(games, " cafe\u0301 ").map(g => g.id)).toEqual([11, 12]);
    expect(searchBuyGames(games, " ")).toEqual([]);
  });

  it("checks inclusive player and maximum time boundaries and distinguishes unknown", () => {
    expect(buyFit(candidate, { players: 2, minutes: 60 }).overall).toBe("pass");
    expect(buyFit(candidate, { players: 4 }).overall).toBe("pass");
    expect(buyFit(candidate, { players: 5 }).overall).toBe("fail");
    expect(buyFit(candidate, { minutes: 59 }).overall).toBe("fail");
    expect(buyFit(game(1, { minPlayers: 5, maxPlayers: 2 }), { players: 3 }).overall).toBe("unknown");
    expect(buyFit(game(1, { playTime: 0 }), { minutes: 60 }).overall).toBe("unknown");
    expect(buyFit(game(1, { playTime: 0 }), {}).overall).toBe("pass");
  });

  it("hard filters both sides and counts mutually exclusive rejection reasons", () => {
    const games = [game(901, { playTime: 90 }), game(902, { maxPlayers: 0 }), game(903), game(904, { minPlayers: 4, playTime: 0 })];
    const constraints = { players: 3, minutes: 60 };
    const result = compareBuyCandidate(candidate, games, {}, constraints);
    expect(result).toMatchObject({ excluded: 2, unknown: 1, feasible: 1 });
    expect(result.matches.map(match => match.game.id)).toEqual([903]);
    for (const playTime of [0, 61]) {
      const blocked = compareBuyCandidate({ ...candidate, playTime }, games, {}, constraints);
      expect(blocked.eligible).toBe(false);
      expect(blocked.matches).toEqual([]);
    }
  });

  it("removes self, duplicates, expansion, zero overlap and limits stable results to three", () => {
    const other = game(900000010, { tags: { categories: ["Fantasy"], mechanics: ["Dice Rolling"] } });
    const games = [candidate, game(280885), other, game(900000005), game(900000004), game(900000003), game(900000002), game(900000002)];
    const result = compareBuyCandidate(candidate, games, {});
    expect(result.owned).toBe(true);
    expect(result.total).toBe(5);
    expect(result.matches.map(item => item.game.id)).toEqual([900000002, 900000003, 900000004]);
    expect(compareBuyCandidate(candidate, [other], {}).matches).toEqual([]);
    expect(compareBuyCandidate(game(280885), games, {}).matches).toEqual([]);
  });

  it("keeps ratings and designer context out of Jaccard ranking and leaves unrated null", () => {
    const weaker = game(900000002, { designer: "Same", tags: { categories: ["Economic"], mechanics: ["Dice Rolling"] } });
    const stronger = game(900000003);
    const result = compareBuyCandidate({ ...candidate, designer: "Same" }, [weaker, stronger], { 900000002: 10 });
    expect(result.matches.map(match => match.game.id)).toEqual([stronger.id, weaker.id]);
    expect(result.matches[0]).toMatchObject({ score: null, jaccard: 1 });
    expect(result.matches[1].jaccard).toBeCloseTo(1 / 3);
    expect(result.matches[1].score).toBe(10);
    expect(result.matches[1].extra?.mechanics).toEqual(["Hand Management"]);
  });

  it("leaves incomplete evidence unknown and reports collection coverage", () => {
    const partial = game(900000002, { tags: { categories: [], mechanics: ["Hand Management"] } });
    expect(buyPreference(partial, { mechanic: "Hand Management", style: "space" })).toEqual({ mechanic: "unknown", style: "unknown" });
    expect(buyPreference(candidate, { mechanic: "Hand Management", style: "engine" })).toEqual({ mechanic: "yes", style: "unknown" });
    expect(buyPreference(candidate, { mechanic: "Dice Rolling" }).mechanic).toBe("no");
    const result = compareBuyCandidate(candidate, [partial, game(900000003, { tags: null })], {});
    expect(result).toMatchObject({ covered: 0, unknownTags: 2, collectionExtra: null, matches: [] });
    const mixed = compareBuyCandidate(candidate, [partial, game(900000004)], {});
    expect(mixed).toMatchObject({ covered: 1, total: 2, collectionExtra: { categories: [], mechanics: [] } });
  });
});

describe("買前比較的評分證據", () => {
  it("requires five confirmed rated games per group; unknown, unrated and self do not inflate samples", () => {
    const yes = Array.from({length:5},(_,i)=>game(900001000+i));
    const no = Array.from({length:5},(_,i)=>game(900002000+i,{tags:{categories:["Fantasy"],mechanics:["Dice Rolling"]}}));
    const unknown = game(900003000,{tags:null});
    const games = [candidate,...yes,...no,unknown,game(900004000)];
    const ratings = Object.fromEntries([...yes.map(g=>[g.id,8]),...no.map(g=>[g.id,4]),[unknown.id,10],[candidate.id,10]]);
    const good = buyRatingSignals(candidate,games,ratings);
    expect(good).toMatchObject({checked:2,sufficient:2});
    expect(good.signals.every(s=>s.gap===4&&s.yes===5&&s.no===5&&s.unknown===1)).toBe(true);
    delete ratings[no[0].id];
    expect(buyRatingSignals(candidate,games,ratings).signals).toEqual([]);
    expect(buyRatingSignals(candidate,games,{}).signals).toEqual([]);
  });
});