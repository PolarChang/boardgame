import { describe, expect, it } from "vitest";
import { buildSpotlightSlides, defaultSpotlightItems } from "./collection-spotlight";
import type { NotionGame } from "./types";

function makeGame(overrides: Partial<NotionGame> & { pageId: string; name: string }): NotionGame {
  return {
    bggId: 1,
    ownership: "Owned",
    type: "Base",
    image: `https://example.com/${overrides.pageId}.jpg`,
    minPlayers: 2,
    maxPlayers: 4,
    bestPlayers: "4",
    playTime: 60,
    complexity: 2.5,
    rating: 7.5,
    playCount: 1,
    bggLink: "https://boardgamegeek.com/boardgame/1",
    ...overrides,
  };
}

describe("buildSpotlightSlides", () => {
  it("builds multi-game curated strategy/rating slides and dynamic collection facets", () => {
    const games: NotionGame[] = [
      makeGame({
        pageId: "g1",
        name: "Brass",
        chineseName: "工業革命：伯明翰",
        complexity: 3.9,
        rating: 8.6,
        mechanics: ["手牌管理", "路線建設"],
        playFeel: ["燒腦互動"],
        designer: "Martin Wallace",
      }),
      makeGame({
        pageId: "g2",
        name: "Ark Nova",
        chineseName: "方舟動物園",
        complexity: 3.7,
        rating: 8.5,
        mechanics: ["手牌管理", "行動選擇"],
        playFeel: ["燒腦互動"],
        designer: "Mathias Wigge",
      }),
      makeGame({
        pageId: "g3",
        name: "Age of Steam",
        chineseName: "蒸汽時代",
        complexity: 3.8,
        rating: 7.9,
        mechanics: ["路線建設"],
        designer: "Martin Wallace",
      }),
      makeGame({
        pageId: "g4",
        name: "Splendor",
        chineseName: "璀璨寶石",
        complexity: 1.8,
        rating: 7.4,
        mechanics: ["成套收集"],
        playFeel: ["輕鬆歡樂"],
      }),
      makeGame({
        pageId: "exp",
        name: "Brass Expansion",
        type: "Expansion",
        complexity: 4.2,
        rating: 9.0,
        mechanics: ["手牌管理"],
        designer: "Martin Wallace",
      }),
    ];

    const slides = buildSpotlightSlides(games, defaultSpotlightItems, 4);
    const ids = slides.map(slide => slide.id);
    expect(ids).toEqual([
      "heavy",
      "light",
      "top_rated",
      "mechanic:手牌管理",
      "feel:燒腦互動",
      "designer:Martin Wallace",
    ]);

    const heavySlide = slides.find(slide => slide.id === "heavy")!;
    expect(heavySlide.totalCount).toBe(3);
    expect(heavySlide.games.map(g => g.pageId)).toEqual(["g1", "g2", "g3"]);

    const mechanicSlide = slides.find(slide => slide.id === "mechanic:手牌管理")!;
    expect(mechanicSlide.target).toEqual({ kind: "mechanic", value: "手牌管理" });
    expect(mechanicSlide.games.map(g => g.pageId)).toEqual(["g1", "g2"]);

    const designerSlide = slides.find(slide => slide.id === "designer:Martin Wallace")!;
    expect(designerSlide.target).toEqual({ kind: "designer", value: "Martin Wallace" });
    expect(designerSlide.games.map(g => g.pageId)).toEqual(["g1", "g3"]);
  });

  it("returns no slides when admin disables all spotlight items", () => {
    const games = [makeGame({ pageId: "g1", name: "Brass", complexity: 3.9, rating: 8.6 })];
    expect(buildSpotlightSlides(games, [])).toEqual([]);
  });

  it("places admin-pinned cover game first in its slide and caps games per slide", () => {
    const games = [
      makeGame({ pageId: "g1", name: "Top 1", rating: 8.9 }),
      makeGame({ pageId: "g2", name: "Top 2", rating: 8.5 }),
      makeGame({ pageId: "g3", name: "Top 3", rating: 8.2 }),
      makeGame({ pageId: "g4", name: "Top 4", rating: 8.0 }),
      makeGame({ pageId: "g5", name: "Pinned", rating: 7.8 }),
    ];

    const slides = buildSpotlightSlides(games, [{ themeId: "top_rated", gameId: "g5" }], 4);
    expect(slides).toHaveLength(1);
    expect(slides[0].totalCount).toBe(5);
    expect(slides[0].games.map(g => g.pageId)).toEqual(["g5", "g1", "g2", "g3"]);
  });
});
