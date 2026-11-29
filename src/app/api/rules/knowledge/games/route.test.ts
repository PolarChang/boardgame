import { afterEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/rules/knowledge/games/route";
import { NextRequest } from "next/server";

vi.mock("@/lib/notion", () => ({ getGamesFromNotion: vi.fn(async () => [{ bggId: 100, chineseName: "港灣" }]) }));

describe("GET /api/rules/knowledge/games", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("proxies the structured knowledge-game contract", async () => {
    const games = [{ id: "sky-mines", name: "Skymines", publisher: null, designer: ["Alexander Pfister"], player_count: { min: 1, max: 4 }, play_time: { min: 75, max: 150 }, complexity: "3.5", status: "published" }];
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ games }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(new Request("http://localhost/api/rules/knowledge/games"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ games });
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8000/api/knowledge/games",
      expect.objectContaining({ cache: "no-store" }),
    );
  });

  it("matches collection translations by BGG ID and keeps unpublished games private", async () => {
    const games = [
      { id: "bgg-100", name: "Harbor", chineseName: "海港", status: "published" },
      { id: "bgg-101", name: "Harbor", status: "draft" },
      { id: "bgg-342942", name: "Ark Nova", status: "published" },
    ];
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ games })));
    const response = await GET(new Request("http://localhost/api/rules/knowledge/games?public=1"));
    expect((await response.json()).games).toEqual([
      { ...games[0], chineseName: "港灣", aliases: ["海港"] },
      { ...games[2], chineseName: "方舟動物園", aliases: ["方舟動物園"] },
    ]);
  });

  it("returns a gateway error when the knowledge service is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

    const response = await GET(new Request("http://localhost/api/rules/knowledge/games"));

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "Failed to connect to rules knowledge service" });
  });
});

describe("POST /api/rules/knowledge/games", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("proxies a new structured knowledge game when authenticated", async () => {
    const game = { id: "sky-mines", name: "Skymines", designer: ["Alexander Pfister"] };
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(game), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(new NextRequest("http://localhost/api/rules/knowledge/games", {
      method: "POST",
      headers: { "X-Knowledge-Admin": "admin-key", origin: "http://localhost" },
      body: JSON.stringify(game),
    }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(game);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8000/api/knowledge/games",
      expect.objectContaining({ method: "POST", body: JSON.stringify(game) }),
    );
  });

  it("blocks unauthenticated or cross-origin game creation before contacting the backend", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const unauth = await POST(new NextRequest("http://localhost/api/rules/knowledge/games", {
      method: "POST",
      body: JSON.stringify({ id: "sky-mines", name: "Skymines" }),
    }));
    expect(unauth.status).toBe(401);

    const crossOrigin = await POST(new NextRequest("http://localhost/api/rules/knowledge/games", {
      method: "POST",
      headers: { "X-Knowledge-Admin": "admin-key", origin: "https://evil.test" },
      body: JSON.stringify({ id: "sky-mines", name: "Skymines" }),
    }));
    expect(crossOrigin.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a game without an id or name", async () => {
    const response = await POST(new NextRequest("http://localhost/api/rules/knowledge/games", {
      method: "POST",
      headers: { "X-Knowledge-Admin": "admin-key" },
      body: JSON.stringify({ id: "" }),
    }));

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Game id and name are required" });
  });
});
