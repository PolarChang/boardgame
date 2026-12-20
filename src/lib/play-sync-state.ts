"use client";

export const PLAY_SYNC_STATE_KEY = "boardgame_play_sync_state_v1";

export interface ExpectedSyncScore {
  playerId: string;
  score: number;
  isWinner: boolean;
  firstPlay: boolean;
}

export interface PendingSyncMarker {
  clientRecordId: string;
  state: "pending_confirmation";
  gameId: string;
  date: string;
  expectedScores?: ExpectedSyncScore[];
  updatedAt: string;
  reason: string;
}

export type SyncMarkerMap = Record<string, PendingSyncMarker>;

function isValidMarker(value: unknown): value is PendingSyncMarker {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.clientRecordId === "string" &&
    record.clientRecordId.length > 0 &&
    record.state === "pending_confirmation" &&
    typeof record.gameId === "string" &&
    typeof record.date === "string" &&
    typeof record.updatedAt === "string" &&
    typeof record.reason === "string"
  );
}

/** Strict read: corrupted or inaccessible storage throws so callers stop before writing. */
export function readSyncMarkers(): SyncMarkerMap {
  if (typeof window === "undefined") return {};
  const raw = window.localStorage.getItem(PLAY_SYNC_STATE_KEY);
  if (!raw) return {};
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Invalid play sync marker map");
  }
  const result: SyncMarkerMap = {};
  for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
    if (!isValidMarker(val)) {
      throw new Error("Invalid play sync marker entry");
    }
    result[key] = val;
  }
  return result;
}

/** Persist a pending-confirmation marker and read it back to guarantee durability before any write. */
export function persistPendingMarker(marker: PendingSyncMarker): SyncMarkerMap {
  const current = readSyncMarkers();
  const next: SyncMarkerMap = { ...current, [marker.clientRecordId]: marker };
  window.localStorage.setItem(PLAY_SYNC_STATE_KEY, JSON.stringify(next));
  const verified = readSyncMarkers();
  if (verified[marker.clientRecordId]?.state !== "pending_confirmation") {
    throw new Error("無法確認同步待確認標記已寫入本機儲存。");
  }
  return verified;
}

/** Clear only the marker for a single confirmed or deterministically-rejected record. */
export function clearPendingMarker(clientRecordId: string): SyncMarkerMap {
  const current = readSyncMarkers();
  if (!(clientRecordId in current)) return current;
  const next: SyncMarkerMap = { ...current };
  delete next[clientRecordId];
  if (Object.keys(next).length === 0) {
    window.localStorage.removeItem(PLAY_SYNC_STATE_KEY);
  } else {
    window.localStorage.setItem(PLAY_SYNC_STATE_KEY, JSON.stringify(next));
  }
  return next;
}

export type CrossTabLockResult<T> =
  | { acquired: true; value: T }
  | { acquired: false; reason: "busy" | "unsupported" };

/**
 * Acquire a same-browser cross-tab exclusive lock using the Web Locks API.
 * If the browser does not support Web Locks, refuse to proceed so we never
 * silently drop the atomic cross-tab guard before a first write.
 */
export async function withCrossTabSyncLock<T>(
  clientRecordId: string,
  fn: () => Promise<T>
): Promise<CrossTabLockResult<T>> {
  const lockManager =
    typeof navigator !== "undefined" ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
  if (!lockManager || typeof lockManager.request !== "function") {
    return { acquired: false, reason: "unsupported" };
  }

  return new Promise<CrossTabLockResult<T>>((resolve, reject) => {
    void lockManager
      .request(`boardgame-play-sync:${clientRecordId}`, { ifAvailable: true }, async (lock) => {
        if (!lock) {
          resolve({ acquired: false, reason: "busy" });
          return;
        }
        try {
          const value = await fn();
          resolve({ acquired: true, value });
        } catch (err) {
          reject(err);
        }
      })
      .catch(reject);
  });
}
