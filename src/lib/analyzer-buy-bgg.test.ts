import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchBuyBgg, parseBuyBgg } from "./analyzer-buy-bgg";

function item(id = 42, type = "boardgame") {
  return `<item type="${type}" id="${id}">
    <name type="primary" value="A &amp; B"/><name type="alternate" value="Other"/>
    <minplayers value="2"/><maxplayers value="5"/><playingtime value="30"/><maxplaytime value="90"/>
    <link type="boardgamecategory" value="Economic"/>
    <link type="boardgamemechanic" value="Hand Management"/>
    <link type="boardgamemechanic" value="Hand Management"/>
    <link type="boardgamedesigner" value="Designer"/><link type="boardgameartist" value="Artist"/>
  </item>`;
}
const xml = (id = 42) => `<items>${item(id)}</items>`;

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("BGG 買前比較資料", () => {
  it("returns sanitized primary identity, deduplicated tags and maximum time", () => {
    expect(parseBuyBgg(xml(), 42)).toEqual({
      id: 42, title: "A & B", english: "A & B", minPlayers: 2, maxPlayers: 5, playTime: 90,
      designer: "Designer", artist: "Artist",
      tags: { categories: ["Economic"], mechanics: ["Hand Management"] },
    });
  });

  it("rejects mismatches, multiple identities, expansions and unsafe XML", () => {
    for (const body of [xml(43), `<items>${item(42, "boardgameexpansion")}</items>`, `<items>${item()}${item()}</items>`,
      "<items>", "<items/>", `<!DOCTYPE items>${xml()}`, `<!ENTITY a 'x'>${xml()}`,
      xml().replace('id="42"', 'id="042"'), xml().replace('type="primary"', 'type="alternate"'),
      xml().replace('id="42"', '').replace('<name', '<id>42</id><name'), "x".repeat(1_000_001)]) {
      expect(() => parseBuyBgg(body, 42)).toThrow();
    }
    expect(() => parseBuyBgg(xml(280885), 280885)).toThrow();
  });

  it("keeps partial tags, invalid ranges and unavailable maximum time unknown", () => {
    for (const type of ["boardgamecategory", "boardgamemechanic"]) {
      expect(parseBuyBgg(xml().replaceAll(type, "irrelevant"), 42).tags).toBeNull();
    }
    const game = parseBuyBgg(xml().replace('minplayers value="2"', 'minplayers value="6"').replace('<maxplaytime value="90"/>', ''), 42);
    expect(game.minPlayers).toBeUndefined();
    expect(game.maxPlayers).toBeUndefined();
    expect(game.playTime).toBeUndefined();
    expect(parseBuyBgg(xml().replace('maxplaytime value="90"', 'maxplaytime value="0"'), 42).playTime).toBeUndefined();
  });

  it("uses only the fixed upstream with server authorization and bounded reads", async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(xml())).mockResolvedValueOnce(new Response("x".repeat(1_000_001)));
    await expect(fetchBuyBgg(42, "", request)).rejects.toThrow();
    await expect(fetchBuyBgg(280885, "fake", request)).rejects.toThrow();
    expect(request).not.toHaveBeenCalled();
    await expect(fetchBuyBgg(42, "fake", request)).resolves.toMatchObject({ id: 42 });
    expect(request).toHaveBeenCalledWith("https://boardgamegeek.com/xmlapi2/thing?id=42&type=boardgame", expect.objectContaining({
      headers: { Authorization: "Bearer fake" }, redirect: "error", cache: "no-store", signal: expect.any(AbortSignal),
    }));
    await expect(fetchBuyBgg(42, "fake", request)).rejects.toThrow("too large");
  });

  it.each([202, 401, 429, 503])("rejects HTTP %s", async status => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(xml(), { status }));
    await expect(fetchBuyBgg(42, "fake", request)).rejects.toThrow("temporarily unavailable");
  });

  it("coalesces requests, budgets globally and expires successful cache entries", async () => {
    vi.useFakeTimers();
    vi.stubEnv("BGG_XML_API_TOKEN", "fake");
    const request = vi.fn<typeof fetch>().mockImplementation(async url => {
      const id = Number(new URL(String(url)).searchParams.get("id"));
      return new Response(xml(id));
    });
    vi.stubGlobal("fetch", request);
    const { loadBuyCandidate } = await import("./analyzer-buy-bgg-server");
    const pair = await Promise.all([loadBuyCandidate(42), loadBuyCandidate(42)]);
    expect(pair[0]?.id).toBe(42);
    expect(pair[1]).toEqual(pair[0]);
    expect(request).toHaveBeenCalledTimes(1);
    for (let id = 43; id <= 47; id++) expect((await loadBuyCandidate(id))?.id).toBe(id);
    expect(await loadBuyCandidate(48)).toBeNull();
    expect((await loadBuyCandidate(42))?.id).toBe(42);
    expect(request).toHaveBeenCalledTimes(6);
    vi.advanceTimersByTime(60_000);
    expect((await loadBuyCandidate(48))?.id).toBe(48);
    vi.advanceTimersByTime(3_600_000);
    expect((await loadBuyCandidate(42))?.id).toBe(42);
    expect(request).toHaveBeenCalledTimes(8);
  });

  it("applies failure cooldown without storing a failed result", async () => {
    vi.useFakeTimers();
    vi.stubEnv("BGG_XML_API_TOKEN", "fake");
    const request = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response("", { status: 503 })).mockResolvedValueOnce(new Response(xml()));
    vi.stubGlobal("fetch", request);
    const { loadBuyCandidate } = await import("./analyzer-buy-bgg-server");
    expect(await loadBuyCandidate(42)).toBeNull();
    vi.advanceTimersByTime(59_999);
    expect(await loadBuyCandidate(43)).toBeNull();
    expect(request).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect((await loadBuyCandidate(42))?.id).toBe(42);
    expect(request).toHaveBeenCalledTimes(2);
  });
});

describe("錯誤 ID 不阻擋其他遊戲", () => {
  it("returns unknown for expansion or missing identity but immediately serves a valid base", async () => {
    vi.useFakeTimers();
    vi.stubEnv("BGG_XML_API_TOKEN", "fake");
    const request = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("<items/>"))
      .mockResolvedValueOnce(new Response("<items>" + item(43, "boardgameexpansion") + "</items>"))
      .mockResolvedValueOnce(new Response("", { status: 404 }))
      .mockResolvedValueOnce(new Response(xml(45)));
    vi.stubGlobal("fetch", request);
    const { loadBuyCandidate } = await import("./analyzer-buy-bgg-server");
    expect(await loadBuyCandidate(42)).toBeNull();
    expect(await loadBuyCandidate(43)).toBeNull();
    expect(await loadBuyCandidate(44)).toBeNull();
    expect((await loadBuyCandidate(45))?.id).toBe(45);
    expect(request).toHaveBeenCalledTimes(4);
  });
});