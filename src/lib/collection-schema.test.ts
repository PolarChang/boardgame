import { describe, expect, it } from "vitest";
import type { NotionGame } from "./types";
import {
  auditCollectionSchema,
  getMissingGameFields,
  planCollectionPatches,
} from "./collection-schema";

function makeGame(overrides: Partial<NotionGame>): NotionGame {
  return {
    pageId: "p1",
    bggId: 100,
    name: "Complete Game",
    chineseName: "完整遊戲",
    publisher: "Test Publisher",
    image: "https://cf.geekdo-images.com/test.jpg",
    minPlayers: 2,
    maxPlayers: 4,
    bestPlayers: "3",
    playTime: 90,
    complexity: 3.1,
    rating: 8.0,
    playCount: 0,
    bggLink: "https://boardgamegeek.com/boardgame/100",
    ownership: "Owned",
    type: "Base",
    ...overrides,
  };
}

describe("collection-schema", () => {
  it("detects missing fields across a collection", () => {
    const games = [
      makeGame({ pageId: "1", name: "OK" }),
      makeGame({
        pageId: "2",
        name: "Gentes",
        chineseName: "",
        bestPlayers: "",
        publisher: "",
      }),
      makeGame({
        pageId: "3",
        name: "Nusfjord",
        chineseName: "努斯峽灣",
        bestPlayers: "",
        publisher: "",
      }),
    ];

    expect(getMissingGameFields(games[0])).toEqual([]);
    const report = auditCollectionSchema(games);
    expect(report.totalGames).toBe(3);
    expect(report.gamesWithIssues).toBe(2);
    expect(report.missingCounts.chineseName).toBe(1);
    expect(report.missingCounts.bestPlayers).toBe(2);
    expect(report.missingCounts.publisher).toBe(2);
  });

  it("plans non-destructive patches for the 4 new games without overwriting filled fields", () => {
    const games = [
      makeGame({
        pageId: "g1",
        bggId: 217780,
        name: "Gentes",
        chineseName: "",
        bestPlayers: "",
        publisher: "",
      }),
      makeGame({
        pageId: "g2",
        bggId: 234277,
        name: "Nusfjord",
        chineseName: "既有譯名",
        bestPlayers: "",
        publisher: "",
      }),
    ];

    const planned = planCollectionPatches(games);
    expect(planned).toHaveLength(2);
    expect(planned[0]).toEqual({
      pageId: "g1",
      bggId: 217780,
      name: "Gentes",
      updates: {
        chineseName: "文明脈動",
        bestPlayers: "3",
        publisher: "Spielworxx",
      },
    });
    expect(planned[1]).toEqual({
      pageId: "g2",
      bggId: 234277,
      name: "Nusfjord",
      updates: {
        bestPlayers: "3",
        publisher: "Lookout Games",
      },
    });
  });
});
