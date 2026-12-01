import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";
import { invalidateCache } from "@/lib/notion-cache";

vi.mock("@/lib/notion", () => ({
  getGamesFromNotion: vi.fn().mockResolvedValue([
    {
      pageId: "p1",
      bggId: 342942,
      name: "Ark Nova",
      chineseName: "方舟動物園",
      designer: "Mathias Wigge",
    },
  ]),
}));

describe("GET /api/search/knowledge", () => {
  beforeEach(() => {
    invalidateCache();
    vi.stubEnv("BOARDGAME_RULES_API_URL", "http://rules.test");
    vi.stubEnv("RULES_API_KEY", "test-key");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    invalidateCache();
  });

  it("aggregates published games and rule/FAQ blocks with caching and supports refresh=1", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === "http://rules.test/api/knowledge/games") {
        return new Response(
          JSON.stringify({
            games: [
              { id: "bgg-342942", name: "Ark Nova", status: "published", designer: ["Mathias Wigge"] },
              { id: "draft-1", name: "Draft Game", status: "draft" },
            ],
          }),
          { status: 200 }
        );
      }
      if (url === "http://rules.test/api/knowledge/games/bgg-342942/editorial") {
        return new Response(
          JSON.stringify({
            document: {
              blocks: [
                { id: "R1", kind: "規則", fields: { 標題: "回合流程", 內容: "執行一張行動卡" } },
                { id: "S1", kind: "來源", fields: { 標題: "原書" } },
                { id: "F1", kind: "FAQ", fields: { 問題: "保育格怎麼算", 回答: "依圖示結算" } },
              ],
            },
          }),
          { status: 200 }
        );
      }
      return new Response("not found", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const first = await GET(new Request("http://localhost/api/search/knowledge"));
    expect(first.status).toBe(200);
    const data = await first.json();
    expect(data.errors).toEqual([]);
    expect(data.entries).toEqual([
      expect.objectContaining({
        title: "方舟動物園",
        kind: "規則書",
        designers: ["Mathias Wigge"],
        href: "/knowledge/bgg-342942/reader",
      }),
      expect.objectContaining({
        title: "回合流程",
        kind: "規則",
        designers: ["Mathias Wigge"],
        href: "/knowledge/bgg-342942/reader?block=R1",
      }),
      expect.objectContaining({
        title: "保育格怎麼算",
        kind: "FAQ",
        designers: ["Mathias Wigge"],
        href: "/knowledge/bgg-342942/reader?block=F1",
      }),
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Second request hits in-memory cache without upstream calls
    const second = await GET(new Request("http://localhost/api/search/knowledge"));
    expect(second.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // refresh=1 bypasses cache
    const refreshed = await GET(new Request("http://localhost/api/search/knowledge?refresh=1"));
    expect(refreshed.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("does not cache partial failures when an editorial request fails", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === "http://rules.test/api/knowledge/games") {
        return new Response(
          JSON.stringify({
            games: [{ id: "bgg-342942", name: "Ark Nova", status: "published" }],
          }),
          { status: 200 }
        );
      }
      return new Response("error", { status: 503 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const first = await GET(new Request("http://localhost/api/search/knowledge"));
    expect(first.status).toBe(200);
    expect((await first.json()).errors).toEqual(["方舟動物園"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Next request retries upstream instead of serving stale partial error
    await GET(new Request("http://localhost/api/search/knowledge"));
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});
