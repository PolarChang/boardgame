import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "./route";

const notion = vi.hoisted(() => ({ query: vi.fn(), create: vi.fn() }));
vi.mock("@notionhq/client", () => ({
  Client: class {
    databases = { query: notion.query };
    pages = { create: notion.create };
  },
}));
vi.mock("@/lib/notion", () => ({ getGamesFromNotion: vi.fn(), invalidateDashboardCache: vi.fn() }));

const submit = (bggId: unknown, password = "test-password") => POST(new NextRequest("http://localhost/api/games", {
  method: "POST", body: JSON.stringify({ bggId, password }),
}));

beforeEach(() => {
  vi.stubEnv("ADMIN_PASSWORD", "test-password");
  vi.stubEnv("NOTION_DATABASE_ID", "fixture-db");
  vi.stubEnv("NOTION_TOKEN", "fixture-token");
  vi.stubEnv("BGG_AUTH_VALUE", "Bearer fixture-bgg-token");
  notion.query.mockReset().mockResolvedValue({ results: [] });
  notion.create.mockReset().mockResolvedValue({ id: "fixture-game" });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(
    '<items><item type="boardgame"><name type="primary" value="Fixture Game"/><name type="alternate" value="測試桌遊"/></item></items>',
  )));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("adding a game by BGG ID", () => {
  it.each(["", "0", "1&other=2", "9007199254740992"])("rejects invalid ID %s before accessing providers", async id => {
    expect((await submit(id)).status).toBe(400);
    expect(notion.query).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("rejects a duplicate ID without creating a Notion page", async () => {
    notion.query.mockResolvedValue({ results: [{ id: "existing-game" }] });
    expect((await submit("00042")).status).toBe(409);
    expect(notion.query).toHaveBeenCalledWith({
      database_id: "fixture-db", filter: { property: "BGG ID", number: { equals: 42 } }, page_size: 1,
    });
    expect(fetch).not.toHaveBeenCalled();
    expect(notion.create).not.toHaveBeenCalled();
  });

  it("saves the fetched game with the canonical numeric ID", async () => {
    const result = await submit(" 0042 ");
    expect(result.status).toBe(200);
    expect(await result.json()).toEqual({ success: true, pageId: "fixture-game", type: "Base" });
    expect(fetch).toHaveBeenCalledWith("https://boardgamegeek.com/xmlapi2/thing?id=42", {
      headers: expect.any(Headers), redirect: "error",
    });
    const request = vi.mocked(fetch).mock.calls[0][1];
    expect(new Headers(request?.headers).get("Authorization")).toBe("Bearer fixture-bgg-token");
    expect(notion.create).toHaveBeenCalledOnce();
    expect(notion.create.mock.calls[0][0].properties).toMatchObject({
      "BGG ID": { number: 42 },
      "Game Title": { title: [{ text: { content: "Fixture Game" } }] },
    });
  });

  it.each([["boardgame", "Base"], ["boardgameexpansion", "Expansion"], ["other", null], ["", null]])("stores BGG type %s as %s", async (source, expected) => {
    vi.mocked(fetch).mockResolvedValue(new Response(`<items><item ${source ? `type="${source}"` : ""}><name type="primary" value="Fixture"/></item></items>`));
    const response = await submit(42);
    expect((await response.json()).type).toBe(expected);
    expect(notion.create.mock.calls[0][0].properties.Type).toEqual({select: expected ? {name:expected} : null});
  });

  it("rejects incorrect credentials without checking the database", async () => {
    expect((await submit(42, "wrong")).status).toBe(401);
    expect(notion.query).not.toHaveBeenCalled();
  });
});
