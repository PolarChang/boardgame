import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/collection-session", () => ({
  authorizeCollection: vi.fn(),
}));

vi.mock("@/lib/notion", () => ({
  reconcilePlaySessionByClientRecordId: vi.fn(),
  getPlaySessionMetadata: vi.fn(),
  createPlaySession: vi.fn(),
  createPlayer: vi.fn(),
  deletePlaySession: vi.fn(),
}));

import { authorizeCollection } from "@/lib/collection-session";
import * as notionService from "@/lib/notion";
import { POST } from "./route";

const validBody = {
  clientRecordId: "rec-99",
  gameId: "game-1234",
  date: "2026-12-20",
  expectedScores: [
    { playerId: "p-1", score: 50, isWinner: true, firstPlay: false },
    { playerId: "p-2", score: 42, isWinner: false, firstPlay: false },
  ],
};

function makeReq(body: unknown) {
  return new NextRequest("http://localhost/api/plays/reconcile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/plays/reconcile (pure read-only with full field verification)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects unauthorized requests with 401 and never touches Notion", async () => {
    vi.mocked(authorizeCollection).mockResolvedValue(false);
    const res = await POST(makeReq(validBody));
    expect(res.status).toBe(401);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(notionService.reconcilePlaySessionByClientRecordId).not.toHaveBeenCalled();
  });

  it("rejects missing gameId, date, or expectedScores with 400", async () => {
    vi.mocked(authorizeCollection).mockResolvedValue(true);
    for (const badBody of [
      { clientRecordId: "rec-99" },
      { clientRecordId: "rec-99", gameId: "game-1234" },
      { clientRecordId: "rec-99", gameId: "game-1234", date: "2026-12-20", expectedScores: [] },
    ]) {
      const res = await POST(makeReq(badBody));
      expect(res.status).toBe(400);
      expect((await res.json()).status).toBe("missing_expected_data");
    }
    expect(notionService.reconcilePlaySessionByClientRecordId).not.toHaveBeenCalled();
  });

  it("returns complete_committed only when title, gameId, date, and expectedScores all match uniquely without writing", async () => {
    vi.mocked(authorizeCollection).mockResolvedValue(true);
    vi.mocked(notionService.reconcilePlaySessionByClientRecordId).mockResolvedValue({
      status: "complete_committed",
      playId: "notion-play-99",
      scoreIds: ["s1", "s2"],
      missingScores: [],
    });
    vi.mocked(notionService.getPlaySessionMetadata).mockResolvedValue({
      id: "notion-play-99",
      title: "rec-99",
      gameIds: ["game-1234"],
      date: "2026-12-20",
      location: "測試室",
      archived: false,
    });

    const res = await POST(makeReq(validBody));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(await res.json()).toEqual({
      status: "complete_committed",
      clientRecordId: "rec-99",
      id: "notion-play-99",
      scoreCount: 2,
      verifiedFields: { gameId: "game-1234", date: "2026-12-20" },
    });
    expect(notionService.createPlaySession).not.toHaveBeenCalled();
    expect(notionService.createPlayer).not.toHaveBeenCalled();
    expect(notionService.deletePlaySession).not.toHaveBeenCalled();
  });

  it("never reports success with incomplete or non-unique score readback", async () => {
    vi.mocked(authorizeCollection).mockResolvedValue(true);
    vi.mocked(notionService.getPlaySessionMetadata).mockResolvedValue({
      id: "notion-play-99", title: "rec-99", gameIds: ["game-1234"],
      date: "2026-12-20", location: "", archived: false,
    });
    for (const scoreIds of [[], ["s1", "s1"]]) {
      vi.mocked(notionService.reconcilePlaySessionByClientRecordId).mockResolvedValueOnce({
        status: "complete_committed", playId: "notion-play-99", scoreIds, missingScores: [],
      });
      const res = await POST(makeReq(validBody));
      expect(res.status).toBe(503);
      expect((await res.json()).status).toBe("query_failed");
    }
    expect(notionService.getPlaySessionMetadata).not.toHaveBeenCalled();
  });

  it("returns field_mismatch when gameId or date differs from expected values", async () => {
    vi.mocked(authorizeCollection).mockResolvedValue(true);
    vi.mocked(notionService.reconcilePlaySessionByClientRecordId).mockResolvedValue({
      status: "complete_committed",
      playId: "notion-play-99",
      scoreIds: ["s1", "s2"],
      missingScores: [],
    });
    vi.mocked(notionService.getPlaySessionMetadata).mockResolvedValue({
      id: "notion-play-99",
      title: "rec-99",
      gameIds: ["different-game"],
      date: "2026-12-20",
      location: "測試室",
      archived: false,
    });

    const res = await POST(makeReq(validBody));
    expect(res.status).toBe(200);
    expect((await res.json()).status).toBe("field_mismatch");
  });

  it("surfaces not_found, partial_pending, duplicate_candidates, score_mismatch, archived_only, and query_failed", async () => {
    vi.mocked(authorizeCollection).mockResolvedValue(true);

    for (const status of [
      "not_found",
      "partial_pending",
      "duplicate_candidates",
      "score_mismatch",
      "archived_only",
    ] as const) {
      vi.mocked(notionService.reconcilePlaySessionByClientRecordId).mockResolvedValueOnce({
        status,
        playId: status === "not_found" ? undefined : "p-1",
        scoreIds: [],
        missingScores: [],
      });
      const res = await POST(makeReq(validBody));
      expect(res.status).toBe(200);
      expect((await res.json()).status).toBe(status);
    }

    vi.mocked(notionService.reconcilePlaySessionByClientRecordId).mockResolvedValueOnce({
      status: "query_failed",
      scoreIds: [],
      missingScores: [],
      errorMessage: "Notion timeout",
    });
    const failedRes = await POST(makeReq(validBody));
    expect(failedRes.status).toBe(503);
    expect((await failedRes.json()).status).toBe("query_failed");
  });
});
