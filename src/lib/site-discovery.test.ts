import { describe, expect, it } from "vitest";
import { buildLlmsTxt, buildSitemapEntries, STATIC_PUBLIC_ROUTES } from "@/lib/site-discovery";
import type { KnowledgeGameSummary } from "@/lib/rules-knowledge";
import type { NotionGame, PlayLog } from "@/lib/types";

const sampleGames: NotionGame[] = [
  {
    pageId: "abc-123",
    bggId: 281442,
    name: "Trismegistus: The Ultimate Formula",
    chineseName: "煉金大師",
    minPlayers: 1,
    maxPlayers: 4,
    playTime: 120,
    complexity: 4.1,
    rating: 7.7,
    designer: "Federico Pierlorenzi, Daniele Tascini",
    type: "Base",
    image: "",
    bestPlayers: "",
    playCount: 0,
    bggLink: "",
    mechanics: [],
  },
];

const sampleKnowledgeGames: KnowledgeGameSummary[] = [
  {
    id: "bgg-281442",
    name: "Trismegistus",
    chineseName: "煉金大師",
    publisher: null,
    designer: [],
    player_count: { min: 1, max: 4 },
    play_time: { min: 120, max: 120 },
    complexity: null,
    status: "published",
  },
];

const sampleLogs: PlayLog[] = [
  {
    id: "log-1",
    gameId: "abc-123",
    gameName: "Trismegistus",
    date: "2026-12-10",
    durationMinutes: 120,
    players: [
      { name: "Alice", score: 110, isWinner: true },
      { name: "Bob", score: 95, isWinner: false },
    ],
  },
];

describe("site-discovery", () => {
  it("builds sitemap entries for static public routes, games, and published knowledge pages", () => {
    const entries = buildSitemapEntries({
      siteUrl: "https://boardgame-olive.vercel.app",
      games: [...sampleGames, ...sampleGames],
      knowledgeGames: sampleKnowledgeGames,
    });

    const urls = entries.map((entry) => entry.url);
    const excluded = ["/dashboard", "/search", "/meet/index.html", "/deep-dive"];
    for (const route of STATIC_PUBLIC_ROUTES) {
      const url = `https://boardgame-olive.vercel.app${route.path}`;
      if (excluded.includes(route.path)) expect(urls).not.toContain(url);
      else expect(urls).toContain(url);
    }
    expect(entries.find(entry => entry.url.endsWith("/radar"))?.lastModified).toBe("2026-12-04");
    expect(entries.find(entry => entry.url.endsWith("/reader"))?.lastModified).toBeUndefined();
    expect(urls).toContain("https://boardgame-olive.vercel.app/games/abc-123");
    expect(urls).toContain("https://boardgame-olive.vercel.app/knowledge/bgg-281442");
    expect(urls).toContain("https://boardgame-olive.vercel.app/knowledge/bgg-281442/reader");
    expect(new Set(urls).size).toBe(urls.length);
  });

  it("builds plain-text llms.txt covering all site features, games, rules, and play stats", () => {
    const text = buildLlmsTxt({
      siteUrl: "https://boardgame-olive.vercel.app",
      games: sampleGames,
      knowledgeGames: sampleKnowledgeGames,
      playLogs: sampleLogs,
    });

    expect(text).toContain("https://boardgame-olive.vercel.app/sitemap.xml");
    expect(text).toContain("https://boardgame-olive.vercel.app/dashboard");
    expect(text).toContain("https://boardgame-olive.vercel.app/radar");
    expect(text).toContain("https://boardgame-olive.vercel.app/deep-dive");
    expect(text).toContain("煉金大師 (Trismegistus: The Ultimate Formula)");
    expect(text).toContain("https://boardgame-olive.vercel.app/games/abc-123");
    expect(text).toContain("https://boardgame-olive.vercel.app/knowledge/bgg-281442/reader");
    expect(text).toContain("累計遊玩紀錄：1 場");
    expect(text).toContain("Alice（1場 / 1勝）");
  });
});
