import { isUncertainNotionWrite } from '@/lib/notion-write-outcome';
import { authorizeCollection } from "@/lib/collection-session";
import { NextRequest, NextResponse } from "next/server";
import { getPlayers, createPlayer, invalidateDashboardCache } from "@/lib/notion";
import {
  acquirePlayerCreationIntent,
  completePlayerCreationIntent,
} from "@/lib/play-sync-lease";

/**
 * POST /api/players/batch
 *
 * Batch-create players in Notion Players DB with SQLite write-ahead intent & reconciliation:
 * - Requires admin password (same as POST /api/players).
 * - Deduplicates names case-insensitively within the batch and against Notion.
 * - Records a durable SQLite intent before calling `createPlayer(name)`.
 * - If a prior intent for `name` was left in `uncertain` / `dispatched` state (e.g. lost response or crash),
 *   invalidates the cached player list and re-queries Notion first; if still unconfirmed, refuses to blindly
 *   create a duplicate player and returns `409` with `pendingConfirmationNames` so the caller preserves its local log.
 */
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!(await authorizeCollection(req, body?.password ?? req.headers.get("x-boardgame-admin")))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const names: string[] = body?.names;
  if (!Array.isArray(names) || names.length === 0) {
    return NextResponse.json({ error: "names array is required" }, { status: 400 });
  }

  const realNames = names.filter((n) => typeof n === "string" && n.trim() !== "__verify__");
  if (realNames.length === 0) {
    return NextResponse.json({ created: [], total: 0 });
  }

  try {
    let existingPlayers = await getPlayers();
    const existingByLower = new Map(
      existingPlayers.map((p) => [p.name.trim().toLowerCase(), p]),
    );

    const createdPlayers: { name: string; id: string }[] = [];
    const pendingConfirmationNames: string[] = [];
    const seenInBatch = new Set<string>();

    for (const rawName of realNames) {
      const name = rawName.trim();
      if (!name) continue;
      const lower = name.toLowerCase();
      if (seenInBatch.has(lower)) continue;
      seenInBatch.add(lower);

      if (existingByLower.has(lower)) {
        continue;
      }

      const intent = acquirePlayerCreationIntent(name);
      if (intent.status === "already_confirmed") {
        // Re-check Notion to ensure the confirmed player is still active in Notion
        invalidateDashboardCache();
        existingPlayers = await getPlayers();
        for (const p of existingPlayers) {
          existingByLower.set(p.name.trim().toLowerCase(), p);
        }
        if (existingByLower.has(lower)) {
          continue;
        }
      }

      if (intent.status === "busy") {
        // Another process is currently creating or reconciling this player
        invalidateDashboardCache();
        existingPlayers = await getPlayers();
        for (const p of existingPlayers) {
          existingByLower.set(p.name.trim().toLowerCase(), p);
        }
        if (existingByLower.has(lower)) {
          continue;
        }
        pendingConfirmationNames.push(name);
        continue;
      }

      if (intent.status === "acquired") {
        if (intent.priorUncertain) {
          // Reconcile against fresh Notion query before deciding
          invalidateDashboardCache();
          existingPlayers = await getPlayers();
          for (const p of existingPlayers) {
            existingByLower.set(p.name.trim().toLowerCase(), p);
          }
          const reconciledPlayer = existingByLower.get(lower);
          if (reconciledPlayer) {
            completePlayerCreationIntent(name, intent.ownerId, {
              status: "confirmed",
              playerId: reconciledPlayer.id,
            });
            continue;
          }
          // Prior dispatched player creation is still unconfirmed in Notion -> keep uncertain, do not duplicate!
          completePlayerCreationIntent(name, intent.ownerId, {
            status: "uncertain",
          });
          pendingConfirmationNames.push(name);
          continue;
        }

        try {
          const player = await createPlayer(name);
          completePlayerCreationIntent(name, intent.ownerId, {
            status: "confirmed",
            playerId: player.id,
          });
          createdPlayers.push(player);
          existingByLower.set(lower, player);
        } catch (err) {
          if (isUncertainNotionWrite(err)) {
            completePlayerCreationIntent(name, intent.ownerId, {
              status: "uncertain",
            });
            pendingConfirmationNames.push(name);
          } else {
            completePlayerCreationIntent(name, intent.ownerId, {
              status: "aborted",
            });
          }
        }
      }
    }

    if (pendingConfirmationNames.length > 0) {
      return NextResponse.json(
        {
          code: "PLAYER_BATCH_UNCERTAIN",
          status: "pending_confirmation",
          pendingConfirmationNames,
          created: createdPlayers,
          error: `玩家「${pendingConfirmationNames.join("、")}」的遠端建立結果尚未確認（待確認），為避免重複建立玩家已保留本機紀錄。`,
        },
        { status: 409 },
      );
    }

    return NextResponse.json({
      created: createdPlayers,
      total: existingByLower.size,
    });
  } catch (error) {
    console.error("Failed to batch-create players:", error);
    return NextResponse.json(
      { error: "Failed to batch-create players" },
      { status: 500 },
    );
  }
}
