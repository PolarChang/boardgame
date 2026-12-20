import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeCollection } from "@/lib/collection-session";
import * as notionService from "@/lib/notion";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

const reconcileBodySchema = z
  .object({
    clientRecordId: z.string().trim().min(1).max(200),
    gameId: z.string().trim().min(1).max(128),
    date: z.string().trim().min(1).max(32),
    expectedScores: z
      .array(
        z.object({
          playerId: z.string().trim().min(1).max(128),
          score: z.number().finite(),
          isWinner: z.boolean(),
          firstPlay: z.boolean(),
        })
      )
      .min(1),
  })
  .strict();

function normalizeId(value: string): string {
  return value.replaceAll("-", "").trim().toLowerCase();
}

/**
 * Pure read-only reconciliation endpoint for play sync verification.
 *
 * Uses POST solely so expected player IDs, scores, and dates travel in the
 * validated JSON body instead of URL query strings/access logs.
 *
 * Guarantees:
 * - Requires admin session (401 when unauthorized).
 * - Pure read-only: NEVER creates/updates/deletes Notion pages or writes SQLite leases.
 * - Requires complete expected metadata (clientRecordId, gameId, date, expectedScores).
 * - Returns `complete_committed` ONLY when a single active Notion play session uniquely
 *   matches clientRecordId, gameId, date, AND the exact expectedScores multiset.
 */
export async function POST(req: NextRequest) {
  if (!(await authorizeCollection(req, req.headers.get("x-boardgame-admin")))) {
    return NextResponse.json(
      { error: "管理登入已失效，請重新登入後再手動核對。" },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json(
      { error: "核對請求格式不正確。" },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const parsed = reconcileBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        status: "missing_expected_data",
        error: "缺少必要的核對欄位（遊戲、日期或完整玩家分數），已保留本機紀錄。",
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const { clientRecordId, gameId, date, expectedScores } = parsed.data;

  try {
    const result = await notionService.reconcilePlaySessionByClientRecordId(clientRecordId, {
      expectedScores,
      requireScoreReadback: true,
    });

    if (result.status === "query_failed") {
      return NextResponse.json(
        {
          status: "query_failed",
          clientRecordId,
          error: result.errorMessage || "Notion 查詢失敗，已保留本機紀錄。",
        },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }

    if (result.status !== "complete_committed" || !result.playId) {
      return NextResponse.json(
        {
          status: result.status,
          clientRecordId,
          id: result.playId ?? null,
        },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    if (result.scoreIds.length !== expectedScores.length ||
        new Set(result.scoreIds).size !== expectedScores.length ||
        result.missingScores.length !== 0) {
      return NextResponse.json(
        { status: "query_failed", clientRecordId, error: "Notion 分數未完整核對，已保留本機紀錄。" },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }

    // Verify core play session fields (title, game relation, date) by read-back.
    const metadata = await notionService.getPlaySessionMetadata(result.playId);
    if (!metadata || metadata.archived) {
      return NextResponse.json(
        {
          status: "field_mismatch",
          clientRecordId,
          id: result.playId,
          error: "無法讀回對應的 Notion 場次欄位或場次已封存，已保留本機紀錄。",
        },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    const titleMatches = metadata.title.trim() === clientRecordId;
    const expectedGameNorm = normalizeId(gameId);
    const gameMatches = metadata.gameIds.some((id) => normalizeId(id) === expectedGameNorm);
    const dateMatches = metadata.date.slice(0, 10) === date.slice(0, 10);

    if (!titleMatches || !gameMatches || !dateMatches) {
      return NextResponse.json(
        {
          status: "field_mismatch",
          clientRecordId,
          id: result.playId,
          error: "Notion 場次的識別、遊戲或日期與本機紀錄不一致，已保留本機紀錄。",
        },
        { status: 200, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        status: "complete_committed",
        clientRecordId,
        id: result.playId,
        scoreCount: result.scoreIds.length,
        verifiedFields: { gameId: metadata.gameIds[0] ?? gameId, date: metadata.date },
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      {
        status: "query_failed",
        clientRecordId,
        error: err instanceof Error ? err.message : "Notion 查詢失敗，已保留本機紀錄。",
      },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }
}
