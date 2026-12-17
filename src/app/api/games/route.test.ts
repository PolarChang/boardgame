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
    expect(fetch).toHaveBeenCalledWith("https://boardgamegeek.com/xmlapi2/thing?id=42&stats=1", {
      headers: expect.any(Headers), redirect: "error",
    });
    const request = vi.mocked(fetch).mock.calls[0][1];
    expect(new Headers(request?.headers).get("Authorization")).toBe("Bearer fixture-bgg-token");
    expect(notion.create).toHaveBeenCalledOnce();
    expect(notion.create.mock.calls[0][0].properties).toMatchObject({
      "BGG ID": { number: 42 },
      "BGG Link": { url: "https://boardgamegeek.com/boardgame/42" },
      "Game Title": { title: [{ text: { content: "Fixture Game" } }] },
    });
  });

  it("populates full BGG metadata fields when available in thing XML", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(`
      <items>
        <item type="boardgame" id="342942">
          <image>https://cf.geekdo-images.com/arknova.jpg</image>
          <name type="primary" value="Ark Nova" />
          <name type="alternate" value="方舟動物園" />
          <minplayers value="1" />
          <maxplayers value="4" />
          <playingtime value="150" />
          <poll name="suggested_numplayers" title="User Suggested Number of Players">
            <results numplayers="2"><result value="Best" numvotes="120" /></results>
            <results numplayers="3"><result value="Best" numvotes="80" /></results>
          </poll>
          <link type="boardgamedesigner" id="1" value="Mathias Wigge" />
          <link type="boardgamedesigner" id="2" value="Co-Author" />
          <link type="boardgamepublisher" id="10" value="Feuerland Spiele" />
          <link type="boardgamepublisher" id="11" value="Capstone Games" />
          <statistics>
            <ratings>
              <average value="8.53" />
              <averageweight value="3.74" />
            </ratings>
          </statistics>
        </item>
      </items>
    `));

    const response = await submit(342942);
    expect(response.status).toBe(200);
    expect(notion.create.mock.calls[0][0].properties).toMatchObject({
      "Game Title": { title: [{ text: { content: "Ark Nova" } }] },
      "Chinese Name": { rich_text: [{ text: { content: "方舟動物園" } }] },
      "BGG ID": { number: 342942 },
      "BGG Link": { url: "https://boardgamegeek.com/boardgame/342942" },
      "Cover Image": { files: [{ name: "cover", type: "external", external: { url: "https://cf.geekdo-images.com/arknova.jpg" } }] },
      "Min Players": { number: 1 },
      "Max Players": { number: 4 },
      "Best Player Count": { rich_text: [{ text: { content: "2" } }] },
      Playtime: { number: 150 },
      Complexity: { number: 3.74 },
      "BGG Rating": { number: 8.53 },
      Designer: { rich_text: [{ text: { content: "Mathias Wigge, Co-Author" } }] },
      Publisher: { rich_text: [{ text: { content: "Feuerland Spiele, Capstone Games" } }] },
    });
  });

  it.each([false, true])("decodes legacy escaped names and never stores out-of-range best count (valid poll result: %s)", async valid => {
    vi.mocked(fetch).mockResolvedValue(new Response(`
      <items><item type="boardgame">
        <name type="primary" value="Darwin&amp;#039;s Journey &amp;amp; Company" />
        <minplayers value="3" /><maxplayers value="8" />
        <poll name="suggested_numplayers">
          <results numplayers="1"><result value="Best" numvotes="50" /></results>
          ${valid ? '<results numplayers="4"><result value="Best" numvotes="10" /></results>' : ''}
        </poll>
      </item></items>
    `));
    expect((await submit(42)).status).toBe(200);
    const stored = notion.create.mock.calls[0][0].properties;
    expect(stored["Game Title"]).toEqual({ title: [{ text: { content: "Darwin's Journey & Company" } }] });
    if (valid) expect(stored["Best Player Count"]).toEqual({ rich_text: [{ text: { content: "4", link: { url: "https://boardgamegeek.com/boardgame/42#polls" } } }] });
    else expect(stored).not.toHaveProperty("Best Player Count");
  });

  it("preserves a sourced solo vote within the playable range", async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(`<items><item type="boardgame">
      <name type="primary" value="Solo control"/><minplayers value="1"/><maxplayers value="4"/>
      <poll name="suggested_numplayers"><results numplayers="1"><result value="Best" numvotes="10"/></results></poll>
    </item></items>`));
    expect((await submit(42)).status).toBe(200);
    expect(notion.create.mock.calls[0][0].properties["Best Player Count"]).toEqual({
      rich_text: [{ text: { content: "1", link: { url: "https://boardgamegeek.com/boardgame/42#polls" } } }],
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
