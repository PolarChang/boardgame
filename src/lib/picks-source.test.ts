import { afterEach, expect, it, vi } from "vitest";
import { BOARDGAME_NEWS_URL } from "@/lib/boardgamenews";
import { getPicks, resetPicksCache } from "./picks-source";

afterEach(() => {
  resetPicksCache();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("reads recommendation sections from the fallback when the configured source returns 404", async () => {
  const cloudUrl = "https://example.test/picks.json";
  const fallback = { "4": [] };
  const fetchSource = vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(Response.json(fallback));
  vi.stubEnv("ALL_GAMES_JSON_URL", cloudUrl);
  vi.stubGlobal("fetch", fetchSource);

  await expect(getPicks()).resolves.toEqual(fallback);
  expect(fetchSource.mock.calls.map(([url]) => url)).toEqual([cloudUrl, BOARDGAME_NEWS_URL]);
});

it("falls back to the last known good snapshot when both upstream sources fail, and throws when cold with no snapshot", async () => {
  const cloudUrl = "https://example.test/picks.json";
  vi.stubEnv("ALL_GAMES_JSON_URL", cloudUrl);

  // Cold start failure with no snapshot throws honestly
  const failingFetch = vi.fn().mockResolvedValue(new Response(null, { status: 503 }));
  vi.stubGlobal("fetch", failingFetch);
  await expect(getPicks()).rejects.toThrow("無法載入 精選推薦");

  // Warm snapshot from fallback
  const goodSnapshot = {
    "2": [],
    "4": [
      {
        bgg_id: "224517",
        name: "Brass: Birmingham",
        year: 2018,
        image: "",
        thumbnail: "",
        min_players: 2,
        max_players: 4,
        play_time: 120,
        min_age: 14,
        weight: 3.87,
        rating: 8.6,
        users_rated: 45000,
        bgg_rank: 1,
        categories: ["Economic"],
        mechanics: ["Hand Management"],
        designers: ["Gavan Brown"],
        best_players_summary: [3, 4],
        best_for: [4],
      },
    ],
  };
  vi.stubGlobal(
    "fetch",
    vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(Response.json(goodSnapshot))
  );
  await expect(getPicks()).resolves.toEqual(goodSnapshot);

  // Subsequent outage of both upstreams returns the last known good snapshot
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 502 })));
  await expect(getPicks()).resolves.toEqual(goodSnapshot);
});

it("rejects malformed HTTP 200 payloads from overwriting the last known good snapshot while allowing valid empty recommendation lists", async () => {
  const cloudUrl = "https://example.test/picks.json";
  vi.stubEnv("ALL_GAMES_JSON_URL", cloudUrl);

  const validSnapshot = {
    "4": [
      {
        bgg_id: "321608",
        name: "Hegemony",
        year: 2023,
        image: "",
        thumbnail: "",
        min_players: 2,
        max_players: 4,
        play_time: 180,
        min_age: 14,
        weight: 4.2,
        rating: 8.5,
        users_rated: 8000,
        bgg_rank: 45,
        categories: ["Political"],
        mechanics: ["Card Driven"],
        designers: ["Vangelis Bagiartakis"],
        best_players_summary: [4],
        best_for: [4],
      },
    ],
  };

  // 1. Seed valid snapshot
  vi.stubGlobal(
    "fetch",
    vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(Response.json(validSnapshot))
  );
  await expect(getPicks()).resolves.toEqual(validSnapshot);

  // 2. Both sources return HTTP 200 with malformed structures (including partial entries with only name and bgg_id missing best_for/weight/rating)
  //    -> must reject both and preserve validSnapshot
  vi.stubGlobal(
    "fetch",
    vi.fn()
      .mockResolvedValueOnce(Response.json({ unexpected: "object", status: "ok" }))
      .mockResolvedValueOnce(Response.json({ "4": [{ bgg_id: "321608", name: "Hegemony" }] }))
  );
  await expect(getPicks()).resolves.toEqual(validSnapshot);

  // Subsequent dual outage still returns the intact validSnapshot with all renderable fields
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 503 })));
  const recovered = await getPicks();
  expect(recovered).toEqual(validSnapshot);
  expect(recovered["4"][0].best_for.map((n) => String(n))).toEqual(["4"]);

  // 3. Valid empty bucket list from fallback is accepted honestly
  const validEmptyList = { "2": [], "3": [], "4": [], "5": [], "6": [] };
  vi.stubGlobal(
    "fetch",
    vi.fn()
      .mockResolvedValueOnce(Response.json({ error: "rate_limited" }))
      .mockResolvedValueOnce(Response.json(validEmptyList))
  );
  await expect(getPicks()).resolves.toEqual(validEmptyList);
});
