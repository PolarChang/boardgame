import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
const { query, retrieve, mutate } = vi.hoisted(() => ({
  query: vi.fn(), retrieve: vi.fn(), mutate: vi.fn(),
}));
vi.mock("@/lib/collection-session", () => ({ authorizeCollection: async () => true }));
vi.mock("@notionhq/client", () => ({
  Client: class {
    databases = { query };
    pages = { retrieve, create: mutate, update: mutate };
  },
}));
import { setNotionClientForTest } from "@/lib/notion";
import { POST } from "./route";

const recId = "single-play-readback";
const title = { type: "title", title: [{ plain_text: recId }] };
const play = {
  object: "page", id: "play-1", archived: false,
  properties: {
    "Play ID": title,
    Game: { type: "relation", relation: [{ id: "game-1" }] },
    Date: { type: "date", date: { start: "2026-12-20" } },
  },
};
const score = {
  object: "page", id: "score-1", archived: false,
  properties: {
    Player: { type: "relation", relation: [{ id: "player-1" }] },
    Score: { type: "number", number: 42 },
    "Is Winner": { type: "checkbox", checkbox: true },
    "First Play": { type: "checkbox", checkbox: false },
  },
};

function withNotionRows(scores: unknown[], duplicate = false) {
  query.mockImplementation(async ({ database_id, filter }) => ({
    results: database_id === "scores" ? scores : filter?.title?.equals === recId
      ? duplicate ? [play, { ...play, id: "play-2" }] : [play] : [],
    has_more: false,
  }));
}

async function reconcile() {
  const res = await POST(new NextRequest("http://localhost/api/plays/reconcile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      clientRecordId: recId, gameId: "game-1", date: "2026-12-20",
      expectedScores: [{ playerId: "player-1", score: 42, isWinner: true, firstPlay: false }],
    }),
  }));
  return { status: res.status, body: await res.json() };
}

describe("reconcile route with real Notion comparison and isolated Notion responses", () => {
  beforeEach(() => {
    vi.stubEnv("NOTION_TOKEN", "fixture-only");
    vi.stubEnv("NOTION_PLAYS_DB_ID", "plays");
    vi.stubEnv("NOTION_PLAYER_SCORES_DB_ID", "scores");
    retrieve.mockResolvedValue(play);
  });
  afterEach(() => {
    expect(mutate).not.toHaveBeenCalled();
    setNotionClientForTest(null);
    vi.unstubAllEnvs();
    vi.resetAllMocks();
  });
  it("does not accept a matching play title when the scores database is unavailable", async () => {
    vi.stubEnv("NOTION_PLAYER_SCORES_DB_ID", undefined);
    withNotionRows([]);
    const result = await reconcile();
    expect(result).toMatchObject({ status: 503, body: { status: "query_failed" } });
    expect(retrieve).not.toHaveBeenCalled();
  });
  it("accepts one matching play with its verified score", async () => {
    withNotionRows([score]);
    expect(await reconcile()).toMatchObject({
      status: 200, body: { status: "complete_committed", id: "play-1", scoreCount: 1 },
    });
    expect(query).toHaveBeenCalledWith(expect.objectContaining({ database_id: "scores" }));
  });
  it("rejects a wrong score and duplicate plays", async () => {
    withNotionRows([{ ...score, properties: { ...score.properties, Score: { type: "number", number: 41 } } }]);
    expect((await reconcile()).body.status).toBe("score_mismatch");
    withNotionRows([score], true);
    expect((await reconcile()).body.status).toBe("duplicate_candidates");
  });
});
