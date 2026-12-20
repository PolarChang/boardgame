import { createHash, randomBytes } from "node:crypto";
import * as fs from "node:fs";
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  unlinkSync,
  existsSync,
  renameSync,
  statSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

interface SqliteStatement {
  get(...params: unknown[]): unknown;
  all(...params: unknown[]): unknown[];
  run(...params: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint };
}

interface SqliteDatabase {
  exec(sql: string): void;
  prepare(sql: string): SqliteStatement;
  close(): void;
}

type SqliteDatabaseConstructor = new (
  path: string,
  options?: { timeout?: number },
) => SqliteDatabase;

let cachedSqliteCtor: SqliteDatabaseConstructor | null = null;

function getSqliteDatabaseConstructor(): SqliteDatabaseConstructor {
  if (cachedSqliteCtor) return cachedSqliteCtor;
  const builtinLoader = (
    process as unknown as {
      getBuiltinModule?: (id: string) => { DatabaseSync: SqliteDatabaseConstructor };
    }
  ).getBuiltinModule;
  if (typeof builtinLoader === "function") {
    const mod = builtinLoader("node:sqlite");
    cachedSqliteCtor = mod.DatabaseSync;
    return cachedSqliteCtor;
  }
  throw new Error("process.getBuiltinModule('node:sqlite') is required (Node.js >= 22.5)");
}

export type PlaySyncLeaseState =
  | "pending"
  | "rollback_failed"
  | "uncertain"
  | "committed"
  | "archived";

export interface PlaySyncCleanupItem {
  playId: string;
  scoreIds: string[];
}

export interface PlaySyncExpectedScore {
  playerId: string;
  score: number;
  isWinner: boolean;
  firstPlay: boolean;
}

export interface PlaySyncIntentState {
  playCreateDispatched?: boolean;
  playCreateConfirmed?: boolean;
  playId?: string;
  scoreIntents?: Record<
    string,
    {
      dispatched: boolean;
      confirmed: boolean;
      scoreId?: string;
      playerId: string;
      score: number;
      isWinner: boolean;
      firstPlay: boolean;
    }
  >;
  finalizeDispatched?: boolean;
  finalizeConfirmed?: boolean;
  uncertainReason?: string;
}

export interface PlaySyncLeaseRecord {
  clientRecordId: string;
  ownerId: string;
  state: PlaySyncLeaseState;
  expiresAt: number;
  playId?: string;
  scoreIds: string[];
  pendingCleanup: PlaySyncCleanupItem[];
  updatedAt: number;
  generation?: number;
  released?: boolean;
  payloadDigest?: string;
  expectedScores?: PlaySyncExpectedScore[];
  intent?: PlaySyncIntentState;
  committedPlayId?: string;
}

export type AcquireLeaseResult =
  | {
      status: "acquired";
      ownerId: string;
      generation: number;
      pendingCleanup: PlaySyncCleanupItem[];
      previousFailure?: { playId?: string; scoreIds: string[] };
      reclaimExpiredPlayId?: string;
      record?: PlaySyncLeaseRecord;
    }
  | {
      status: "busy";
      record: PlaySyncLeaseRecord;
      reason?: "active_owner" | "payload_conflict" | "uncertain" | "committed" | "archived";
    };

interface CommitLockRecord {
  ownerId: string;
  lockToken: string;
  playId: string;
  expiresAt: number;
  updatedAt: number;
  generation: number;
  released?: boolean;
}

export interface AcquirePlaySyncLeaseOptions {
  payloadDigest?: string;
  expectedScores?: PlaySyncExpectedScore[];
  allowReconcileUncertain?: boolean;
}

export const DEFAULT_PLAY_SYNC_LEASE_TTL_MS = 30_000;
const SQLITE_BUSY_TIMEOUT_MS = 15_000;
const SQLITE_DB_FILENAME = "play-sync-tx-v1.sqlite";

export function getPlaySyncLeaseDir(): string {
  const dir =
    process.env.BOARDGAME_PLAY_LEASE_DIR ||
    // Serverless bundles are read-only. This is instance-local scratch space,
    // not a cross-instance lock or a durable source of sync truth.
    (process.env.VERCEL === "1" || process.env.NODE_ENV === "production"
      ? join(tmpdir(), "boardgame-play-sync-leases-v1")
      : join(process.cwd(), "tmp", "play-sync-leases-v1"));
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function getPlaySyncSqlitePath(): string {
  return join(getPlaySyncLeaseDir(), SQLITE_DB_FILENAME);
}

function getDigest(clientRecordId: string): string {
  return createHash("sha256").update(clientRecordId.trim()).digest("hex");
}

export function getPlaySyncLeaseFilePath(clientRecordId: string): string {
  return join(getPlaySyncLeaseDir(), `${getDigest(clientRecordId)}.json`);
}

function getClaimGuardPath(clientRecordId: string): string {
  return join(getPlaySyncLeaseDir(), `${getDigest(clientRecordId)}.claim.lock`);
}

function getCommitFencePath(clientRecordId: string): string {
  return join(getPlaySyncLeaseDir(), `${getDigest(clientRecordId)}.commit.lock`);
}

const GUARD_LOCK_TTL_MS = 10_000;

function makeTempPath(targetPath: string): string {
  return `${targetPath}.${process.pid}.${randomBytes(8).toString("hex")}.tmp`;
}

function atomicCreatePopulatedFile(targetPath: string, content: string): boolean {
  try {
    writeFileSync(targetPath, content, { encoding: "utf8", flag: "wx" });
    return true;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === "EEXIST") {
      return false;
    }
    throw err;
  }
}

function atomicReplaceFile(targetPath: string, content: string): void {
  const tmpPath = makeTempPath(targetPath);
  writeFileSync(tmpPath, content, { encoding: "utf8", flag: "wx" });
  let lastErr: unknown;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    try {
      renameSync(tmpPath, targetPath);
      return;
    } catch (err: unknown) {
      lastErr = err;
      const code = (err as { code?: string })?.code;
      if (code !== "EPERM" && code !== "EACCES") {
        break;
      }
    }
  }
  try {
    unlinkSync(tmpPath);
  } catch {
    // ignore
  }
  throw lastErr;
}

function acquireClaimGuard(clientRecordId: string, now = Date.now()): (() => void) | null {
  const guardPath = getClaimGuardPath(clientRecordId);
  const guardToken = randomBytes(8).toString("hex");
  const payload = JSON.stringify({
    pid: process.pid,
    guardToken,
    expiresAt: now + GUARD_LOCK_TTL_MS,
  });

  if (!atomicCreatePopulatedFile(guardPath, payload)) {
    try {
      let expired = false;
      try {
        const parsed = JSON.parse(readFileSync(guardPath, "utf8")) as { expiresAt?: number };
        if (typeof parsed?.expiresAt === "number") {
          expired = parsed.expiresAt <= now;
        } else {
          const stat = statSync(guardPath);
          expired = now - stat.mtimeMs >= GUARD_LOCK_TTL_MS;
        }
      } catch {
        const stat = statSync(guardPath);
        expired = now - stat.mtimeMs >= GUARD_LOCK_TTL_MS;
      }
      if (!expired) return null;
      atomicReplaceFile(guardPath, payload);
    } catch {
      return null;
    }
  }

  return () => {
    try {
      if (!existsSync(guardPath)) return;
      const current = JSON.parse(readFileSync(guardPath, "utf8")) as { guardToken?: string };
      if (current?.guardToken === guardToken) {
        unlinkSync(guardPath);
      }
    } catch {
      // ignore
    }
  };
}

function syncMirrorFile(targetPath: string, payload: string | null): void {
  try {
    if (payload === null) {
      if (fs.existsSync(targetPath)) {
        fs.unlinkSync(targetPath);
      }
      return;
    }
    atomicReplaceFile(targetPath, payload);
  } catch {
    // ignore
  }
}

export function computePlaySyncPayloadDigest(payload: {
  gameId: string;
  date: string;
  location?: string;
  notes?: string;
  gatheringPageId?: string;
  playerScores: PlaySyncExpectedScore[];
}): string {
  const canonicalScores = [...payload.playerScores]
    .map((s) => ({
      playerId: s.playerId.trim(),
      score: Number(s.score) || 0,
      isWinner: Boolean(s.isWinner),
      firstPlay: Boolean(s.firstPlay),
    }))
    .sort(
      (a, b) =>
        a.playerId.localeCompare(b.playerId) ||
        a.score - b.score ||
        Number(a.isWinner) - Number(b.isWinner) ||
        Number(a.firstPlay) - Number(b.firstPlay),
    );
  const canonical = {
    gameId: payload.gameId.trim(),
    date: payload.date.trim(),
    location: (payload.location ?? "").trim(),
    notes: (payload.notes ?? "").trim(),
    gatheringPageId: (payload.gatheringPageId ?? "").trim(),
    playerScores: canonicalScores,
  };
  return createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
}

let cachedDbPath: string | null = null;
let cachedDb: SqliteDatabase | null = null;

function getDb(): SqliteDatabase {
  const dbPath = getPlaySyncSqlitePath();
  if (cachedDb && cachedDbPath === dbPath && existsSync(dbPath)) {
    return cachedDb;
  }
  if (cachedDb) {
    try {
      cachedDb.close();
    } catch {
      // ignore
    }
    cachedDb = null;
    cachedDbPath = null;
  }
  const DatabaseSyncCtor = getSqliteDatabaseConstructor();
  const db = new DatabaseSyncCtor(dbPath, { timeout: SQLITE_BUSY_TIMEOUT_MS });
  let lastInitErr: unknown;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      db.exec(`
        PRAGMA busy_timeout = ${SQLITE_BUSY_TIMEOUT_MS};
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = NORMAL;

        CREATE TABLE IF NOT EXISTS play_sync_leases (
          client_record_id TEXT PRIMARY KEY,
          owner_id TEXT NOT NULL,
          state TEXT NOT NULL,
          expires_at INTEGER NOT NULL,
          play_id TEXT,
          score_ids_json TEXT NOT NULL,
          pending_cleanup_json TEXT NOT NULL,
          updated_at INTEGER NOT NULL,
          generation INTEGER NOT NULL,
          released INTEGER NOT NULL DEFAULT 0,
          payload_digest TEXT,
          expected_scores_json TEXT,
          intent_json TEXT,
          committed_play_id TEXT
        );

        CREATE TABLE IF NOT EXISTS play_sync_commit_locks (
          client_record_id TEXT PRIMARY KEY,
          owner_id TEXT NOT NULL,
          lock_token TEXT NOT NULL,
          play_id TEXT NOT NULL,
          expires_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL,
          generation INTEGER NOT NULL,
          released INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS play_sync_player_intents (
          normalized_name TEXT PRIMARY KEY,
          display_name TEXT NOT NULL,
          owner_id TEXT NOT NULL,
          status TEXT NOT NULL,
          player_id TEXT,
          expires_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL,
          generation INTEGER NOT NULL
        );
      `);
      lastInitErr = null;
      break;
    } catch (err: unknown) {
      lastInitErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (!/SQLITE_BUSY|database is locked/i.test(msg)) {
        throw err;
      }
    }
  }
  if (lastInitErr) {
    throw lastInitErr;
  }
  cachedDb = db;
  cachedDbPath = dbPath;
  return db;
}

export function closePlaySyncSqliteForTest(): void {
  if (cachedDb) {
    try {
      cachedDb.close();
    } catch {
      // ignore
    }
    cachedDb = null;
    cachedDbPath = null;
  }
}

/**
 * Execute `fn` inside a SQLite `BEGIN IMMEDIATE` write transaction so concurrent OS processes
 * sharing the database file serialize cleanly via SQLite's pager lock and `busy_timeout`.
 */
function withWriteTransaction<T>(fn: (db: SqliteDatabase) => T): T {
  const db = getDb();
  let lastError: unknown;
  for (let attempt = 0; attempt < 16; attempt += 1) {
    try {
      db.exec("BEGIN IMMEDIATE");
      try {
        const result = fn(db);
        db.exec("COMMIT");
        return result;
      } catch (innerErr) {
        try {
          db.exec("ROLLBACK");
        } catch {
          // ignore
        }
        throw innerErr;
      }
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (!/SQLITE_BUSY|database is locked/i.test(msg)) {
        throw err;
      }
    }
  }
  throw lastError;
}

const leaseAbortWatchers = new Map<string, Set<() => void>>();

export function registerPlaySyncLeaseAbortWatcher(
  clientRecordId: string,
  ownerId: string,
  onAborted: () => void,
): () => void {
  const key = `${clientRecordId.trim()}::${ownerId}`;
  let set = leaseAbortWatchers.get(key);
  if (!set) {
    set = new Set();
    leaseAbortWatchers.set(key, set);
  }
  set.add(onAborted);
  return () => {
    const currentSet = leaseAbortWatchers.get(key);
    if (currentSet) {
      currentSet.delete(onAborted);
      if (currentSet.size === 0) leaseAbortWatchers.delete(key);
    }
  };
}

function notifyLeaseAbortWatchers(clientRecordId: string, oldOwnerId?: string): void {
  if (!oldOwnerId) return;
  const key = `${clientRecordId.trim()}::${oldOwnerId}`;
  const set = leaseAbortWatchers.get(key);
  if (!set) return;
  leaseAbortWatchers.delete(key);
  for (const cb of set) {
    try {
      cb();
    } catch {
      // ignore
    }
  }
}

function makeClockChecker(explicitNow: number | undefined): () => number {
  if (explicitNow === undefined) {
    return () => Date.now();
  }
  return () => explicitNow;
}

function normalizeCleanupList(raw: unknown): PlaySyncCleanupItem[] {
  if (!Array.isArray(raw)) return [];
  const byPlayId = new Map<string, Set<string>>();
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const playId =
      typeof (item as { playId?: unknown }).playId === "string"
        ? (item as { playId: string }).playId.trim()
        : "";
    if (!playId) continue;
    const existingScores = byPlayId.get(playId) ?? new Set<string>();
    const rawScores = (item as { scoreIds?: unknown }).scoreIds;
    if (Array.isArray(rawScores)) {
      for (const s of rawScores) {
        if (typeof s === "string" && s.trim()) existingScores.add(s.trim());
      }
    }
    byPlayId.set(playId, existingScores);
  }
  return Array.from(byPlayId.entries()).map(([playId, scoreSet]) => ({
    playId,
    scoreIds: Array.from(scoreSet),
  }));
}

export function mergeCleanupItems(
  ...lists: (PlaySyncCleanupItem[] | undefined)[]
): PlaySyncCleanupItem[] {
  const flat: PlaySyncCleanupItem[] = [];
  for (const list of lists) {
    if (list) flat.push(...list);
  }
  return normalizeCleanupList(flat);
}

interface RawLeaseRow {
  client_record_id: string;
  owner_id: string;
  state: string;
  expires_at: number;
  play_id: string | null;
  score_ids_json: string;
  pending_cleanup_json: string;
  updated_at: number;
  generation: number;
  released: number;
  payload_digest: string | null;
  expected_scores_json: string | null;
  intent_json: string | null;
  committed_play_id: string | null;
}

function rowToLeaseRecord(row: RawLeaseRow): PlaySyncLeaseRecord {
  let scoreIds: string[] = [];
  try {
    const parsed = JSON.parse(row.score_ids_json);
    if (Array.isArray(parsed)) {
      scoreIds = parsed.filter((s): s is string => typeof s === "string");
    }
  } catch {
    // ignore
  }
  let pendingCleanup: PlaySyncCleanupItem[] = [];
  try {
    pendingCleanup = normalizeCleanupList(JSON.parse(row.pending_cleanup_json));
  } catch {
    // ignore
  }
  let expectedScores: PlaySyncExpectedScore[] | undefined;
  if (row.expected_scores_json) {
    try {
      const parsed = JSON.parse(row.expected_scores_json);
      if (Array.isArray(parsed)) expectedScores = parsed;
    } catch {
      // ignore
    }
  }
  let intent: PlaySyncIntentState | undefined;
  if (row.intent_json) {
    try {
      const parsed = JSON.parse(row.intent_json);
      if (parsed && typeof parsed === "object") intent = parsed;
    } catch {
      // ignore
    }
  }
  const validStates: PlaySyncLeaseState[] = [
    "pending",
    "rollback_failed",
    "uncertain",
    "committed",
    "archived",
  ];
  const state = validStates.includes(row.state as PlaySyncLeaseState)
    ? (row.state as PlaySyncLeaseState)
    : "pending";
  return {
    clientRecordId: row.client_record_id,
    ownerId: row.owner_id,
    state,
    expiresAt: Number(row.expires_at) || 0,
    playId: row.play_id ?? undefined,
    scoreIds,
    pendingCleanup,
    updatedAt: Number(row.updated_at) || 0,
    generation: Number(row.generation) || 1,
    released: row.released === 1,
    payloadDigest: row.payload_digest ?? undefined,
    expectedScores,
    intent,
    committedPlayId: row.committed_play_id ?? undefined,
  };
}

function readLeaseRow(db: SqliteDatabase, trimmed: string): PlaySyncLeaseRecord | null {
  const row = db
    .prepare("SELECT * FROM play_sync_leases WHERE client_record_id = ?")
    .get(trimmed) as RawLeaseRow | undefined;
  if (!row) return null;
  return rowToLeaseRecord(row);
}

function writeLeaseRow(db: SqliteDatabase, record: PlaySyncLeaseRecord): void {
  db.prepare(`
    INSERT INTO play_sync_leases (
      client_record_id,
      owner_id,
      state,
      expires_at,
      play_id,
      score_ids_json,
      pending_cleanup_json,
      updated_at,
      generation,
      released,
      payload_digest,
      expected_scores_json,
      intent_json,
      committed_play_id
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(client_record_id) DO UPDATE SET
      owner_id = excluded.owner_id,
      state = excluded.state,
      expires_at = excluded.expires_at,
      play_id = excluded.play_id,
      score_ids_json = excluded.score_ids_json,
      pending_cleanup_json = excluded.pending_cleanup_json,
      updated_at = excluded.updated_at,
      generation = excluded.generation,
      released = excluded.released,
      payload_digest = excluded.payload_digest,
      expected_scores_json = excluded.expected_scores_json,
      intent_json = excluded.intent_json,
      committed_play_id = excluded.committed_play_id
  `).run(
    record.clientRecordId,
    record.ownerId,
    record.state,
    record.expiresAt,
    record.playId ?? null,
    JSON.stringify(record.scoreIds),
    JSON.stringify(record.pendingCleanup),
    record.updatedAt,
    record.generation ?? 1,
    record.released ? 1 : 0,
    record.payloadDigest ?? null,
    record.expectedScores ? JSON.stringify(record.expectedScores) : null,
    record.intent ? JSON.stringify(record.intent) : null,
    record.committedPlayId ?? null,
  );
}

function parseLegacyLeaseFile(
  filePath: string,
  fallbackClientRecordId: string,
): PlaySyncLeaseRecord | null {
  if (!fs.existsSync(filePath)) return null;
  try {
    const raw = readFileSync(filePath, "utf8");
    if (!raw.trim()) return null;
    const parsed = JSON.parse(raw) as Partial<PlaySyncLeaseRecord>;
    if (!parsed || typeof parsed !== "object" || typeof parsed.ownerId !== "string") return null;
    return {
      clientRecordId:
        typeof parsed.clientRecordId === "string"
          ? parsed.clientRecordId
          : fallbackClientRecordId.trim(),
      ownerId: parsed.ownerId,
      state: parsed.state === "rollback_failed" ? "rollback_failed" : "pending",
      expiresAt: Number(parsed.expiresAt) || 0,
      playId:
        typeof parsed.playId === "string" && parsed.playId.trim() ? parsed.playId : undefined,
      scoreIds: Array.isArray(parsed.scoreIds)
        ? parsed.scoreIds.filter((s): s is string => typeof s === "string")
        : [],
      pendingCleanup: normalizeCleanupList(parsed.pendingCleanup),
      updatedAt: Number(parsed.updatedAt) || 0,
      generation: typeof parsed.generation === "number" ? parsed.generation : 1,
      released: parsed.released === true,
    };
  } catch {
    return null;
  }
}

function isUnreadableFileStillFresh(path: string, now: number, ttlMs: number): boolean {
  try {
    const stat = statSync(path);
    return now - stat.mtimeMs < ttlMs;
  } catch {
    return false;
  }
}

/**
 * Check if any in-flight remote write intent was dispatched on `record` without a confirmed outcome.
 * When true, an expired lease MUST NOT blindly hand over to a fresh creation attempt without reconciliation first!
 */
export function hasUnconfirmedDispatchedIntent(record: PlaySyncLeaseRecord): boolean {
  if (record.state === "uncertain") return true;
  const intent = record.intent;
  if (!intent) return false;
  if (intent.playCreateDispatched && !intent.playCreateConfirmed) return true;
  if (intent.finalizeDispatched && !intent.finalizeConfirmed) return true;
  if (intent.scoreIntents) {
    for (const s of Object.values(intent.scoreIntents)) {
      if (s.dispatched && !s.confirmed) return true;
    }
  }
  return false;
}

function readCommitLockRow(
  db: SqliteDatabase,
  trimmed: string,
): CommitLockRecord | null {
  const row = db
    .prepare("SELECT * FROM play_sync_commit_locks WHERE client_record_id = ?")
    .get(trimmed) as
    | {
        owner_id: string;
        lock_token: string;
        play_id: string;
        expires_at: number;
        updated_at: number;
        generation: number;
        released: number;
      }
    | undefined;
  if (!row) return null;
  return {
    ownerId: row.owner_id,
    lockToken: row.lock_token,
    playId: row.play_id,
    expiresAt: Number(row.expires_at) || 0,
    updatedAt: Number(row.updated_at) || 0,
    generation: Number(row.generation) || 1,
    released: row.released === 1,
  };
}

function writeCommitLockRow(
  db: SqliteDatabase,
  trimmed: string,
  record: CommitLockRecord,
): void {
  db.prepare(`
    INSERT INTO play_sync_commit_locks (
      client_record_id,
      owner_id,
      lock_token,
      play_id,
      expires_at,
      updated_at,
      generation,
      released
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(client_record_id) DO UPDATE SET
      owner_id = excluded.owner_id,
      lock_token = excluded.lock_token,
      play_id = excluded.play_id,
      expires_at = excluded.expires_at,
      updated_at = excluded.updated_at,
      generation = excluded.generation,
      released = excluded.released
  `).run(
    trimmed,
    record.ownerId,
    record.lockToken,
    record.playId,
    record.expiresAt,
    record.updatedAt,
    record.generation,
    record.released ? 1 : 0,
  );
}

function reconcileCommitLockMirror(trimmed: string): CommitLockRecord | null {
  const path = getCommitFencePath(trimmed);
  const current = readCommitLockRow(getDb(), trimmed);
  if (!current || current.released) {
    if (fs.existsSync(path)) {
      try {
        fs.unlinkSync(path);
      } catch {
        // ignore
      }
    }
    return null;
  }
  const payload = JSON.stringify(current);
  syncMirrorFile(path, payload);
  const after = readCommitLockRow(getDb(), trimmed);
  if (after && !after.released && after.lockToken !== current.lockToken) {
    syncMirrorFile(path, JSON.stringify(after));
    return after;
  }
  return after && !after.released ? after : null;
}

export function acquirePlaySyncCommitLock(
  clientRecordId: string,
  ownerId: string,
  playId: string,
  now?: number,
  ttlMs = DEFAULT_PLAY_SYNC_LEASE_TTL_MS,
):
  | { acquired: true; release: (releaseNow?: number) => void }
  | { acquired: false; existingPlayId?: string } {
  const effectiveNow = now ?? Date.now();
  const checkNow = makeClockChecker(now);
  const trimmed = clientRecordId.trim();
  const path = getCommitFencePath(trimmed);
  const lockToken = `${ownerId}::${randomBytes(8).toString("hex")}`;
  const tentativePayload = JSON.stringify({
    ownerId,
    lockToken,
    playId,
    expiresAt: effectiveNow + ttlMs,
    updatedAt: effectiveNow,
    generation: 0,
  } satisfies CommitLockRecord);

  const makeRelease = () => (releaseNow?: number) => {
    try {
      const currentBefore = readCommitLockRow(getDb(), trimmed);
      if (
        !currentBefore ||
        currentBefore.released ||
        currentBefore.lockToken !== lockToken ||
        currentBefore.ownerId !== ownerId
      ) {
        return;
      }
      const guardNow = releaseNow ?? (now !== undefined ? now : Date.now());
      const releaseGuard = acquireClaimGuard(`${trimmed}:commit`, guardNow);
      if (!releaseGuard) return;
      try {
        const currentUnderGuard = readCommitLockRow(getDb(), trimmed);
        if (
          !currentUnderGuard ||
          currentUnderGuard.released ||
          currentUnderGuard.lockToken !== lockToken ||
          currentUnderGuard.ownerId !== ownerId
        ) {
          return;
        }
        const guardPath = getClaimGuardPath(`${trimmed}:commit`);
        const guardBefore = fs.existsSync(guardPath) ? fs.readFileSync(guardPath, "utf8") : "";
        if (fs.existsSync(path)) {
          fs.unlinkSync(path);
        }
        const guardAfter = fs.existsSync(guardPath) ? fs.readFileSync(guardPath, "utf8") : "";

        if (guardBefore === guardAfter) {
          withWriteTransaction((db) => {
            const current = readCommitLockRow(db, trimmed);
            if (!current || current.released || current.lockToken !== lockToken) return;
            writeCommitLockRow(db, trimmed, {
              ...current,
              released: true,
              expiresAt: 0,
              updatedAt: guardNow,
            });
          });
        }
        reconcileCommitLockMirror(trimmed);
      } finally {
        releaseGuard();
      }
    } catch {
      // ignore
    }
  };

  // Precheck against authoritative SQLite table when `path` is absent
  if (!fs.existsSync(path)) {
    const preExisting = readCommitLockRow(getDb(), trimmed);
    if (preExisting && !preExisting.released && preExisting.expiresAt > checkNow()) {
      reconcileCommitLockMirror(trimmed);
      return { acquired: false, existingPlayId: preExisting.playId };
    }
  }

  // Fast path: exclusive file creation (`wx`) at `path`, then validate and commit into SQLite
  if (atomicCreatePopulatedFile(path, tentativePayload)) {
    const afterWx = readCommitLockRow(getDb(), trimmed);
    if (afterWx && !afterWx.released && afterWx.expiresAt > checkNow()) {
      reconcileCommitLockMirror(trimmed);
      return { acquired: false, existingPlayId: afterWx.playId };
    }
    const nextGeneration = Math.max(1, (afterWx?.generation ?? 0) + 1);
    const confirmedRecord: CommitLockRecord = {
      ownerId,
      lockToken,
      playId,
      expiresAt: effectiveNow + ttlMs,
      updatedAt: effectiveNow,
      generation: nextGeneration,
      released: false,
    };
    const confirmedPayload = JSON.stringify(confirmedRecord);

    // First renameSync (hookable by beforeRestore in tests)
    atomicReplaceFile(path, confirmedPayload);

    const committed = withWriteTransaction((db) => {
      const currentNow = checkNow();
      if (confirmedRecord.expiresAt <= currentNow) {
        return { ok: false as const, existingPlayId: undefined };
      }
      const latest = readCommitLockRow(db, trimmed);
      if (
        latest &&
        ((!latest.released && latest.expiresAt > currentNow && latest.lockToken !== lockToken) ||
          latest.generation >= nextGeneration)
      ) {
        return {
          ok: false as const,
          existingPlayId: !latest.released ? latest.playId : undefined,
        };
      }
      writeCommitLockRow(db, trimmed, confirmedRecord);
      return { ok: true as const };
    });

    if (!committed.ok) {
      reconcileCommitLockMirror(trimmed);
      return { acquired: false, existingPlayId: committed.existingPlayId };
    }

    // Second renameSync (hookable by chained beforeRestore in tests)
    atomicReplaceFile(path, confirmedPayload);
    const afterSecond = readCommitLockRow(getDb(), trimmed);
    if (
      !afterSecond ||
      afterSecond.released ||
      afterSecond.lockToken !== lockToken ||
      afterSecond.expiresAt <= checkNow()
    ) {
      if (afterSecond && afterSecond.lockToken === lockToken) {
        withWriteTransaction((db) => {
          const cur = readCommitLockRow(db, trimmed);
          if (cur && cur.lockToken === lockToken) {
            writeCommitLockRow(db, trimmed, { ...cur, released: true, expiresAt: 0 });
          }
        });
      }
      const latest = reconcileCommitLockMirror(trimmed);
      return { acquired: false, existingPlayId: latest?.playId };
    }

    return { acquired: true, release: makeRelease() };
  }

  const existingEffective = readCommitLockRow(getDb(), trimmed);
  if (existingEffective && !existingEffective.released && existingEffective.expiresAt > checkNow()) {
    return { acquired: false, existingPlayId: existingEffective.playId };
  }

  const releaseGuard = acquireClaimGuard(`${trimmed}:commit`, checkNow());
  if (!releaseGuard) {
    return {
      acquired: false,
      existingPlayId:
        existingEffective && !existingEffective.released ? existingEffective.playId : undefined,
    };
  }
  try {
    const rechecked = readCommitLockRow(getDb(), trimmed);
    if (rechecked && !rechecked.released && rechecked.expiresAt > checkNow()) {
      return { acquired: false, existingPlayId: rechecked.playId };
    }
    const nextGeneration = Math.max(1, (rechecked?.generation ?? 0) + 1);
    const confirmedRecord: CommitLockRecord = {
      ownerId,
      lockToken,
      playId,
      expiresAt: effectiveNow + ttlMs,
      updatedAt: effectiveNow,
      generation: nextGeneration,
      released: false,
    };
    const confirmedPayload = JSON.stringify(confirmedRecord);

    atomicReplaceFile(path, confirmedPayload);

    const committed = withWriteTransaction((db) => {
      const currentNow = checkNow();
      if (confirmedRecord.expiresAt <= currentNow) {
        return { ok: false as const, existingPlayId: undefined };
      }
      const latest = readCommitLockRow(db, trimmed);
      if (
        latest &&
        ((!latest.released && latest.expiresAt > currentNow && latest.lockToken !== lockToken) ||
          latest.generation >= nextGeneration)
      ) {
        return {
          ok: false as const,
          existingPlayId: !latest.released ? latest.playId : undefined,
        };
      }
      writeCommitLockRow(db, trimmed, confirmedRecord);
      return { ok: true as const };
    });

    if (!committed.ok) {
      reconcileCommitLockMirror(trimmed);
      return { acquired: false, existingPlayId: committed.existingPlayId };
    }

    atomicReplaceFile(path, confirmedPayload);
    const afterSecond = readCommitLockRow(getDb(), trimmed);
    if (
      !afterSecond ||
      afterSecond.released ||
      afterSecond.lockToken !== lockToken ||
      afterSecond.expiresAt <= checkNow()
    ) {
      if (afterSecond && afterSecond.lockToken === lockToken) {
        withWriteTransaction((db) => {
          const cur = readCommitLockRow(db, trimmed);
          if (cur && cur.lockToken === lockToken) {
            writeCommitLockRow(db, trimmed, { ...cur, released: true, expiresAt: 0 });
          }
        });
      }
      const latest = reconcileCommitLockMirror(trimmed);
      return { acquired: false, existingPlayId: latest?.playId };
    }

    return { acquired: true, release: makeRelease() };
  } catch {
    return { acquired: false };
  } finally {
    releaseGuard();
  }
}

/**
 * Read the current durable record for `clientRecordId` from SQLite (including `committed`, `archived`,
 * `uncertain`, `rollback_failed`, or `pending` states). Returns `null` only if no record exists or if it was
 * cleanly released without committing (`released === true && state === "pending"`).
 */
export function readPlaySyncTransactionRecord(clientRecordId: string): PlaySyncLeaseRecord | null {
  const trimmed = clientRecordId.trim();
  if (!trimmed) return null;
  const db = getDb();
  const row = readLeaseRow(db, trimmed);
  if (row) {
    if (row.released && row.state === "pending") return null;
    return row;
  }
  const legacyPath = getPlaySyncLeaseFilePath(trimmed);
  const legacy = parseLegacyLeaseFile(legacyPath, trimmed);
  if (legacy && !legacy.released) {
    return legacy;
  }
  return null;
}

/**
 * Backwards-compatible lease reader: returns the active/failed/uncertain lease record, or `null` when
 * the lease is vacant or already terminal (`committed`).
 */
export function readPlaySyncLease(clientRecordId: string): PlaySyncLeaseRecord | null {
  const record = readPlaySyncTransactionRecord(clientRecordId);
  if (!record) return null;
  if (record.released) return null;
  return record;
}

function reconcileLeaseMirror(trimmed: string): PlaySyncLeaseRecord | null {
  const path = getPlaySyncLeaseFilePath(trimmed);
  const current = readLeaseRow(getDb(), trimmed);
  if (!current || current.released) {
    if (fs.existsSync(path)) {
      try {
        fs.unlinkSync(path);
      } catch {
        // ignore
      }
    }
    return null;
  }
  syncMirrorFile(path, JSON.stringify(current));
  const after = readLeaseRow(getDb(), trimmed);
  if (after && !after.released && after.ownerId !== current.ownerId) {
    syncMirrorFile(path, JSON.stringify(after));
    return after;
  }
  return after && !after.released ? after : null;
}

export function acquirePlaySyncLease(
  clientRecordId: string,
  now?: number,
  ttlMs = DEFAULT_PLAY_SYNC_LEASE_TTL_MS,
  options?: AcquirePlaySyncLeaseOptions,
): AcquireLeaseResult {
  const effectiveNow = now ?? Date.now();
  const checkNow = makeClockChecker(now);
  const trimmed = clientRecordId.trim();
  const path = getPlaySyncLeaseFilePath(trimmed);
  const ownerId = randomBytes(16).toString("hex");
  const baseRecord: PlaySyncLeaseRecord = {
    clientRecordId: trimmed,
    ownerId,
    state: "pending",
    expiresAt: effectiveNow + ttlMs,
    scoreIds: [],
    pendingCleanup: [],
    updatedAt: effectiveNow,
    generation: 0,
  };

  // Preserve compatibility with tests that open `getPlaySyncLeaseFilePath(id)` with `openSync(path, "wx")`
  if (existsSync(path)) {
    const parsedLegacy = parseLegacyLeaseFile(path, trimmed);
    if (!parsedLegacy && isUnreadableFileStillFresh(path, checkNow(), ttlMs)) {
      return {
        status: "busy",
        record: {
          ...baseRecord,
          ownerId: "initializing",
        },
      };
    }
  }

  const checkTerminalOrBusyRow = (
    existing: PlaySyncLeaseRecord | null,
    currentNow: number,
  ): Extract<AcquireLeaseResult, { status: "busy" }> | null => {
    if (!existing || existing.released) return null;
    if (
      options?.payloadDigest &&
      existing.payloadDigest &&
      options.payloadDigest !== existing.payloadDigest
    ) {
      return {
        status: "busy",
        reason: "payload_conflict",
        record: existing,
      };
    }
    if (existing.state === "archived") {
      return {
        status: "busy",
        reason: "archived",
        record: existing,
      };
    }
    if (existing.state === "pending" && existing.expiresAt > currentNow) {
      return {
        status: "busy",
        reason: "active_owner",
        record: existing,
      };
    }
    if (existing.state === "uncertain" && existing.expiresAt > currentNow) {
      return {
        status: "busy",
        reason: "uncertain",
        record: existing,
      };
    }
    if (
      (existing.state === "uncertain" ||
        (options?.allowReconcileUncertain === false && hasUnconfirmedDispatchedIntent(existing))) &&
      !options?.allowReconcileUncertain
    ) {
      return {
        status: "busy",
        reason: "uncertain",
        record: {
          ...existing,
          state: "uncertain",
        },
      };
    }
    return null;
  };

  const buildNextLeaseRecord = (existing: PlaySyncLeaseRecord | null) => {
    const nextGeneration = Math.max(1, (existing?.generation ?? 0) + 1);
    const hasUnconfirmedIntent =
      existing && !existing.released && hasUnconfirmedDispatchedIntent(existing);
    // Only move previous `playId` into `pendingCleanup` if we are taking over a failed/expired lease that is NOT
    // in `uncertain` / `committed` reconciliation mode!
    // Notably, if `existing.state === "rollback_failed"`, it MUST be treated as a known failed rollback whose
    // `playId` and `scoreIds` are moved into `pendingCleanup` so the next caller cleans them up and retries creation!
    const preserveForReconciliation =
      Boolean(options?.allowReconcileUncertain) &&
      existing &&
      !existing.released &&
      existing.state !== "rollback_failed" &&
      (existing.state === "uncertain" ||
        existing.state === "committed" ||
        hasUnconfirmedIntent);

    const inheritedCleanup =
      existing && !existing.released
        ? preserveForReconciliation
          ? normalizeCleanupList(existing.pendingCleanup)
          : mergeCleanupItems(
              existing.pendingCleanup,
              existing.playId
                ? [{ playId: existing.playId, scoreIds: existing.scoreIds }]
                : undefined,
            )
        : [];

    const nextState: PlaySyncLeaseState = preserveForReconciliation
      ? existing!.state === "committed"
        ? "committed"
        : "uncertain"
      : "pending";

    const nextRecord: PlaySyncLeaseRecord = {
      clientRecordId: trimmed,
      ownerId,
      state: nextState,
      expiresAt: effectiveNow + ttlMs,
      playId: preserveForReconciliation ? existing?.playId : undefined,
      scoreIds: preserveForReconciliation ? existing?.scoreIds ?? [] : [],
      pendingCleanup: inheritedCleanup,
      updatedAt: effectiveNow,
      generation: nextGeneration,
      released: false,
      payloadDigest: options?.payloadDigest ?? existing?.payloadDigest,
      expectedScores: options?.expectedScores ?? existing?.expectedScores,
      intent: preserveForReconciliation ? existing?.intent : undefined,
      committedPlayId: preserveForReconciliation ? existing?.committedPlayId : undefined,
    };

    return {
      nextRecord,
      nextGeneration,
      inheritedCleanup,
      preserveForReconciliation: Boolean(preserveForReconciliation),
    };
  };

  const commitLeaseToSqliteAndMirror = (): AcquireLeaseResult => {
    const preSnapshot = readLeaseRow(getDb(), trimmed);
    const busyPre = checkTerminalOrBusyRow(preSnapshot, checkNow());
    if (busyPre) {
      reconcileLeaseMirror(trimmed);
      return busyPre;
    }

    const { nextRecord } = buildNextLeaseRecord(preSnapshot);
    const candidatePayload = JSON.stringify(nextRecord);

    // First renameSync (hookable by beforeRestore in tests)
    atomicReplaceFile(path, candidatePayload);

    let notifyOldOwnerId: string | undefined;

    const txResult = withWriteTransaction((db): AcquireLeaseResult | { superseded: true; record: PlaySyncLeaseRecord } => {
      const currentNow = checkNow();
      const latest = readLeaseRow(db, trimmed);
      const busyLatest = checkTerminalOrBusyRow(latest, currentNow);
      if (busyLatest) {
        return { superseded: true, record: busyLatest.record };
      }
      if (latest && latest.generation !== undefined && latest.generation >= (nextRecord.generation ?? 1)) {
        return {
          superseded: true,
          record: latest,
        };
      }

      const rebuilt = buildNextLeaseRecord(latest);
      if (rebuilt.nextRecord.expiresAt <= currentNow) {
        return {
          superseded: true,
          record: rebuilt.nextRecord,
        };
      }

      writeLeaseRow(db, rebuilt.nextRecord);

      if (latest && !latest.released && latest.ownerId !== ownerId) {
        notifyOldOwnerId = latest.ownerId;
      }

      if (latest && !latest.released && latest.state === "rollback_failed") {
        return {
          status: "acquired",
          ownerId,
          generation: rebuilt.nextGeneration,
          pendingCleanup: rebuilt.inheritedCleanup,
          previousFailure: {
            playId: latest.playId ?? rebuilt.inheritedCleanup[0]?.playId,
            scoreIds: latest.playId ? latest.scoreIds : (rebuilt.inheritedCleanup[0]?.scoreIds ?? []),
          },
          record: rebuilt.nextRecord,
        };
      }

      return {
        status: "acquired",
        ownerId,
        generation: rebuilt.nextGeneration,
        pendingCleanup: rebuilt.inheritedCleanup,
        reclaimExpiredPlayId:
          !rebuilt.preserveForReconciliation && latest && !latest.released
            ? latest.playId
            : undefined,
        record: rebuilt.nextRecord,
      };
    });

    if ("superseded" in txResult) {
      const reconciled = reconcileLeaseMirror(trimmed);
      return {
        status: "busy",
        record: reconciled ?? txResult.record,
      };
    }

    // Second renameSync (hookable by chained beforeRestore in tests)
    atomicReplaceFile(path, JSON.stringify(txResult.record ?? nextRecord));

    const afterSecond = readLeaseRow(getDb(), trimmed);
    if (
      !afterSecond ||
      afterSecond.released ||
      afterSecond.ownerId !== ownerId ||
      afterSecond.expiresAt <= checkNow()
    ) {
      if (afterSecond && afterSecond.ownerId === ownerId) {
        withWriteTransaction((db) => {
          const cur = readLeaseRow(db, trimmed);
          if (cur && cur.ownerId === ownerId) {
            writeLeaseRow(db, { ...cur, released: true, expiresAt: 0 });
          }
        });
      }
      const reconciled = reconcileLeaseMirror(trimmed);
      return {
        status: "busy",
        record: reconciled ?? afterSecond ?? baseRecord,
      };
    }

    if (notifyOldOwnerId) {
      notifyLeaseAbortWatchers(trimmed, notifyOldOwnerId);
    }

    return txResult;
  };

  if (!fs.existsSync(path)) {
    const preExisting = readLeaseRow(getDb(), trimmed);
    const busyPre = checkTerminalOrBusyRow(preExisting, checkNow());
    if (busyPre) {
      reconcileLeaseMirror(trimmed);
      return busyPre;
    }
  }

  if (atomicCreatePopulatedFile(path, JSON.stringify(baseRecord))) {
    const afterWx = readLeaseRow(getDb(), trimmed);
    const busyAfterWx = checkTerminalOrBusyRow(afterWx, checkNow());
    if (busyAfterWx) {
      reconcileLeaseMirror(trimmed);
      return busyAfterWx;
    }
    return commitLeaseToSqliteAndMirror();
  }

  const existingRow = readLeaseRow(getDb(), trimmed);
  const busyExisting = checkTerminalOrBusyRow(existingRow, checkNow());
  if (busyExisting) {
    return busyExisting;
  }

  const releaseGuard = acquireClaimGuard(trimmed, checkNow());
  if (!releaseGuard) {
    return {
      status: "busy",
      record: existingRow ?? { ...baseRecord, ownerId: "busy" },
    };
  }
  try {
    return commitLeaseToSqliteAndMirror();
  } finally {
    releaseGuard();
  }
}

/**
 * Verify that `ownerId` still holds an active, non-expired lease (`pending` or active `uncertain`/`committed`
 * reconciliation lease) for `clientRecordId`.
 */
export function isPlaySyncLeaseOwned(
  clientRecordId: string,
  ownerId: string,
  now = Date.now(),
): boolean {
  const current = readPlaySyncLease(clientRecordId.trim());
  if (!current || current.ownerId !== ownerId || current.released) return false;
  if (
    current.state !== "pending" &&
    current.state !== "uncertain" &&
    current.state !== "committed"
  ) {
    return false;
  }
  return current.expiresAt > now;
}

export function renewPlaySyncLease(
  clientRecordId: string,
  ownerId: string,
  now?: number,
  ttlMs = DEFAULT_PLAY_SYNC_LEASE_TTL_MS,
): boolean {
  const effectiveNow = now ?? Date.now();
  const checkNow = makeClockChecker(now);
  const trimmed = clientRecordId.trim();
  const path = getPlaySyncLeaseFilePath(trimmed);

  const releaseGuard = acquireClaimGuard(trimmed, effectiveNow);
  if (!releaseGuard) return false;
  try {
    const pre = readLeaseRow(getDb(), trimmed);
    if (!pre || pre.released || pre.ownerId !== ownerId) return false;
    if (
      pre.state !== "pending" &&
      pre.state !== "uncertain" &&
      pre.state !== "committed"
    ) {
      return false;
    }
    const currentNow = checkNow();
    if (pre.expiresAt <= currentNow) return false;

    const candidate: PlaySyncLeaseRecord = {
      ...pre,
      expiresAt: Math.max(pre.expiresAt, effectiveNow + ttlMs),
      updatedAt: effectiveNow,
      generation: Math.max(1, pre.generation ?? 1),
    };
    atomicReplaceFile(path, JSON.stringify(candidate));

    const ok = withWriteTransaction((db) => {
      const current = readLeaseRow(db, trimmed);
      if (!current || current.released || current.ownerId !== ownerId) return false;
      if (
        current.state !== "pending" &&
        current.state !== "uncertain" &&
        current.state !== "committed"
      ) {
        return false;
      }
      const nowAfter = checkNow();
      if (current.expiresAt <= nowAfter) return false;
      const nextExpiresAt = Math.max(current.expiresAt, effectiveNow + ttlMs);
      if (nextExpiresAt <= nowAfter) return false;

      const updated: PlaySyncLeaseRecord = {
        ...current,
        expiresAt: nextExpiresAt,
        updatedAt: effectiveNow,
        generation: Math.max(1, current.generation ?? 1),
      };
      writeLeaseRow(db, updated);
      return updated.expiresAt > checkNow();
    });

    if (!ok) {
      reconcileLeaseMirror(trimmed);
      return false;
    }
    return true;
  } finally {
    releaseGuard();
  }
}

export function updatePlaySyncLease(
  clientRecordId: string,
  ownerId: string,
  updates: Partial<
    Pick<
      PlaySyncLeaseRecord,
      | "state"
      | "playId"
      | "scoreIds"
      | "expiresAt"
      | "pendingCleanup"
      | "payloadDigest"
      | "expectedScores"
      | "intent"
      | "committedPlayId"
    >
  >,
  now?: number,
): boolean {
  const effectiveNow = now ?? Date.now();
  const checkNow = makeClockChecker(now);
  const trimmed = clientRecordId.trim();
  const path = getPlaySyncLeaseFilePath(trimmed);

  const releaseGuard = acquireClaimGuard(trimmed, effectiveNow);
  if (!releaseGuard) return false;
  try {
    const pre = readLeaseRow(getDb(), trimmed);
    if (!pre || pre.released || pre.ownerId !== ownerId) return false;

    const requireActiveFence =
      (pre.state === "pending" || pre.state === "uncertain") &&
      updates.state !== "rollback_failed" &&
      updates.state !== "uncertain" &&
      updates.state !== "archived" &&
      updates.expiresAt === undefined;

    if (requireActiveFence && pre.expiresAt <= checkNow()) {
      return false;
    }

    const nextPendingCleanup =
      updates.pendingCleanup !== undefined
        ? normalizeCleanupList(updates.pendingCleanup)
        : updates.state === "rollback_failed" && (updates.playId ?? pre.playId)
          ? mergeCleanupItems(pre.pendingCleanup, [
              {
                playId: (updates.playId ?? pre.playId) as string,
                scoreIds: updates.scoreIds ?? pre.scoreIds,
              },
            ])
          : pre.pendingCleanup;

    const candidate: PlaySyncLeaseRecord = {
      ...pre,
      ...updates,
      pendingCleanup: nextPendingCleanup,
      updatedAt: effectiveNow,
      generation: Math.max(1, pre.generation ?? 1),
    };
    atomicReplaceFile(path, JSON.stringify(candidate));

    const ok = withWriteTransaction((db) => {
      const current = readLeaseRow(db, trimmed);
      if (!current || current.released || current.ownerId !== ownerId) return false;
      if (requireActiveFence && current.expiresAt <= checkNow()) {
        return false;
      }
      const updated: PlaySyncLeaseRecord = {
        ...current,
        ...updates,
        pendingCleanup: nextPendingCleanup,
        updatedAt: effectiveNow,
        generation: Math.max(1, current.generation ?? 1),
      };
      writeLeaseRow(db, updated);
      if (requireActiveFence && updated.expiresAt <= checkNow()) {
        return false;
      }
      return true;
    });

    if (!ok) {
      reconcileLeaseMirror(trimmed);
      return false;
    }
    return true;
  } finally {
    releaseGuard();
  }
}

/**
 * Record write-ahead intent or confirmation in SQLite inside an atomic transaction before/after
 * dispatching a Notion API request (play creation, score creation, or finalization).
 */
export function recordPlaySyncIntent(
  clientRecordId: string,
  ownerId: string,
  updater: (prev: PlaySyncIntentState, record: PlaySyncLeaseRecord) => {
    intent: PlaySyncIntentState;
    playId?: string;
    scoreIds?: string[];
    state?: PlaySyncLeaseState;
    committedPlayId?: string;
  },
  now?: number,
): boolean {
  const effectiveNow = now ?? Date.now();
  const checkNow = makeClockChecker(now);
  const trimmed = clientRecordId.trim();

  return withWriteTransaction((db) => {
    const current = readLeaseRow(db, trimmed);
    if (!current || current.released || current.ownerId !== ownerId) return false;
    const prevIntent: PlaySyncIntentState = current.intent ? { ...current.intent } : {};
    const patch = updater(prevIntent, current);

    // If transitioning to a non-uncertain/non-rollback state, enforce lease expiry fencing
    const isErrorTransition =
      patch.state === "uncertain" ||
      patch.state === "rollback_failed" ||
      patch.state === "archived";
    if (!isErrorTransition && current.expiresAt <= checkNow()) {
      return false;
    }

    const updated: PlaySyncLeaseRecord = {
      ...current,
      state: patch.state ?? current.state,
      playId: patch.playId !== undefined ? patch.playId : current.playId,
      scoreIds: patch.scoreIds !== undefined ? patch.scoreIds : current.scoreIds,
      committedPlayId:
        patch.committedPlayId !== undefined ? patch.committedPlayId : current.committedPlayId,
      intent: patch.intent,
      updatedAt: effectiveNow,
      generation: Math.max(1, current.generation ?? 1),
    };
    writeLeaseRow(db, updated);
    return true;
  });
}

/**
 * Mark a `clientRecordId` transaction as durably `committed` (or `archived`) in SQLite.
 */
export function markPlaySyncRecordTerminal(
  clientRecordId: string,
  ownerId: string,
  terminal:
    | { state: "committed"; committedPlayId: string; scoreIds: string[] }
    | { state: "archived"; committedPlayId?: string },
  now = Date.now(),
): boolean {
  const trimmed = clientRecordId.trim();
  return withWriteTransaction((db) => {
    const current = readLeaseRow(db, trimmed);
    if (!current || current.ownerId !== ownerId) return false;
    if (terminal.state === "committed") {
      if (current.pendingCleanup.length > 0) return false;
      const updated: PlaySyncLeaseRecord = {
        ...current,
        state: "committed",
        playId: terminal.committedPlayId,
        committedPlayId: terminal.committedPlayId,
        scoreIds: terminal.scoreIds,
        expiresAt: 0,
        released: false,
        updatedAt: now,
        intent: {
          ...(current.intent ?? {}),
          playCreateDispatched: true,
          playCreateConfirmed: true,
          playId: terminal.committedPlayId,
          finalizeDispatched: true,
          finalizeConfirmed: true,
          uncertainReason: undefined,
        },
      };
      writeLeaseRow(db, updated);
      return true;
    }
    const updated: PlaySyncLeaseRecord = {
      ...current,
      state: "archived",
      committedPlayId: terminal.committedPlayId ?? current.committedPlayId ?? current.playId,
      expiresAt: 0,
      released: false,
      updatedAt: now,
    };
    writeLeaseRow(db, updated);
    return true;
  });
}

export function completePlaySyncCleanupItem(
  clientRecordId: string,
  ownerId: string,
  cleanedPlayId: string,
  now = Date.now(),
): boolean {
  const trimmed = clientRecordId.trim();
  return withWriteTransaction((db) => {
    const current = readLeaseRow(db, trimmed);
    if (!current || current.released || current.ownerId !== ownerId) return false;
    const remaining = current.pendingCleanup.filter((item) => item.playId !== cleanedPlayId);
    const clearPrimaryPlayId = current.playId === cleanedPlayId;
    const nextIntent = current.intent ? { ...current.intent } : undefined;
    if (clearPrimaryPlayId && nextIntent) {
      if (nextIntent.playId === cleanedPlayId) {
        nextIntent.playId = undefined;
        nextIntent.playCreateDispatched = false;
        nextIntent.playCreateConfirmed = false;
        nextIntent.finalizeDispatched = false;
        nextIntent.finalizeConfirmed = false;
        nextIntent.scoreIntents = {};
      }
    }
    const updated: PlaySyncLeaseRecord = {
      ...current,
      pendingCleanup: remaining,
      ...(clearPrimaryPlayId ? { playId: undefined, scoreIds: [] } : {}),
      intent: nextIntent,
      updatedAt: now,
      generation: Math.max(1, current.generation ?? 1),
    };
    writeLeaseRow(db, updated);
    return true;
  });
}

export function releasePlaySyncLease(
  clientRecordId: string,
  ownerId: string,
  now = Date.now(),
): boolean {
  const trimmed = clientRecordId.trim();
  const path = getPlaySyncLeaseFilePath(trimmed);
  const pre = readLeaseRow(getDb(), trimmed);
  if (!pre || pre.released || pre.ownerId !== ownerId) return false;

  const releaseGuard = acquireClaimGuard(trimmed, now);
  if (!releaseGuard) return false;
  try {
    const current = readLeaseRow(getDb(), trimmed);
    if (!current || current.released || current.ownerId !== ownerId) return false;

    if (current.pendingCleanup.length > 0) {
      const first = current.pendingCleanup[0];
      const updated: PlaySyncLeaseRecord = {
        ...current,
        state: "rollback_failed",
        playId: first.playId,
        scoreIds: first.scoreIds,
        pendingCleanup: current.pendingCleanup,
        updatedAt: now,
        generation: Math.max(1, current.generation ?? 1),
      };
      withWriteTransaction((db) => {
        const cur = readLeaseRow(db, trimmed);
        if (!cur || cur.released || cur.ownerId !== ownerId) return;
        writeLeaseRow(db, updated);
      });
      reconcileLeaseMirror(trimmed);
      return false;
    }

    if (
      current.state === "uncertain" ||
      current.state === "committed" ||
      current.state === "archived"
    ) {
      withWriteTransaction((db) => {
        const cur = readLeaseRow(db, trimmed);
        if (!cur || cur.released || cur.ownerId !== ownerId) return;
        writeLeaseRow(db, {
          ...cur,
          expiresAt: 0,
          updatedAt: now,
          generation: Math.max(1, cur.generation ?? 1),
        });
      });
      reconcileLeaseMirror(trimmed);
      return true;
    }

    const guardPath = getClaimGuardPath(trimmed);
    const guardBefore = fs.existsSync(guardPath) ? fs.readFileSync(guardPath, "utf8") : "";
    if (fs.existsSync(path)) {
      fs.unlinkSync(path);
    }
    const guardAfter = fs.existsSync(guardPath) ? fs.readFileSync(guardPath, "utf8") : "";

    if (guardBefore !== guardAfter) {
      reconcileLeaseMirror(trimmed);
      return false;
    }

    const releasedOk = withWriteTransaction((db) => {
      const cur = readLeaseRow(db, trimmed);
      if (!cur || cur.released || cur.ownerId !== ownerId) return false;
      writeLeaseRow(db, {
        ...cur,
        released: true,
        expiresAt: 0,
        updatedAt: now,
        generation: Math.max(1, cur.generation ?? 1),
      });
      return true;
    });
    reconcileLeaseMirror(trimmed);
    return releasedOk;
  } catch {
    return false;
  } finally {
    releaseGuard();
  }
}

/**
 * Player batch creation write-ahead intent and coordination in the shared SQLite database:
 * Ensures concurrent or retried `/api/players/batch` requests for the same player name serialize and
 * reconcile against Notion before dispatching a second `createPlayer` request.
 */
export function acquirePlayerCreationIntent(
  rawName: string,
  now = Date.now(),
  ttlMs = DEFAULT_PLAY_SYNC_LEASE_TTL_MS,
):
  | { status: "acquired"; ownerId: string; priorUncertain: boolean; knownPlayerId?: string }
  | { status: "already_confirmed"; playerId: string }
  | { status: "busy"; priorUncertain: boolean } {
  const displayName = rawName.trim();
  const normalizedName = displayName.toLowerCase();
  const ownerId = randomBytes(12).toString("hex");

  return withWriteTransaction((db) => {
    const existing = db
      .prepare("SELECT * FROM play_sync_player_intents WHERE normalized_name = ?")
      .get(normalizedName) as
      | {
          normalized_name: string;
          display_name: string;
          owner_id: string;
          status: string;
          player_id: string | null;
          expires_at: number;
          updated_at: number;
          generation: number;
        }
      | undefined;

    if (existing) {
      if (existing.status === "confirmed" && existing.player_id) {
        return { status: "already_confirmed", playerId: existing.player_id };
      }
      if (
        (existing.status === "dispatched" || existing.status === "uncertain") &&
        existing.expires_at > now
      ) {
        return { status: "busy", priorUncertain: existing.status === "uncertain" };
      }
    }

    const nextGen = Math.max(1, (existing?.generation ?? 0) + 1);
    const priorUncertain = Boolean(
      existing && (existing.status === "dispatched" || existing.status === "uncertain"),
    );

    db.prepare(`
      INSERT INTO play_sync_player_intents (
        normalized_name,
        display_name,
        owner_id,
        status,
        player_id,
        expires_at,
        updated_at,
        generation
      ) VALUES (?, ?, ?, 'dispatched', ?, ?, ?, ?)
      ON CONFLICT(normalized_name) DO UPDATE SET
        display_name = excluded.display_name,
        owner_id = excluded.owner_id,
        status = 'dispatched',
        expires_at = excluded.expires_at,
        updated_at = excluded.updated_at,
        generation = excluded.generation
    `).run(
      normalizedName,
      displayName,
      ownerId,
      existing?.player_id ?? null,
      now + ttlMs,
      now,
      nextGen,
    );

    return {
      status: "acquired",
      ownerId,
      priorUncertain,
      knownPlayerId: existing?.player_id ?? undefined,
    };
  });
}

export function completePlayerCreationIntent(
  rawName: string,
  ownerId: string,
  outcome: { status: "confirmed"; playerId: string } | { status: "uncertain" } | { status: "aborted" },
  now = Date.now(),
): void {
  const normalizedName = rawName.trim().toLowerCase();
  withWriteTransaction((db) => {
    const existing = db
      .prepare("SELECT * FROM play_sync_player_intents WHERE normalized_name = ?")
      .get(normalizedName) as { owner_id: string } | undefined;
    if (!existing || existing.owner_id !== ownerId) return;

    if (outcome.status === "aborted") {
      db.prepare("DELETE FROM play_sync_player_intents WHERE normalized_name = ? AND owner_id = ?").run(
        normalizedName,
        ownerId,
      );
      return;
    }
    if (outcome.status === "confirmed") {
      db.prepare(`
        UPDATE play_sync_player_intents
        SET status = 'confirmed', player_id = ?, expires_at = 0, updated_at = ?
        WHERE normalized_name = ? AND owner_id = ?
      `).run(outcome.playerId, now, normalizedName, ownerId);
      return;
    }
    db.prepare(`
      UPDATE play_sync_player_intents
      SET status = 'uncertain', expires_at = 0, updated_at = ?
      WHERE normalized_name = ? AND owner_id = ?
    `).run(now, normalizedName, ownerId);
  });
}

export function clearPlaySyncLeaseForTest(clientRecordId: string): void {
  const trimmed = clientRecordId.trim();
  try {
    withWriteTransaction((db) => {
      db.prepare("DELETE FROM play_sync_leases WHERE client_record_id = ?").run(trimmed);
      db.prepare("DELETE FROM play_sync_commit_locks WHERE client_record_id = ?").run(trimmed);
    });
  } catch {
    // ignore
  }
  for (const p of [
    getPlaySyncLeaseFilePath(trimmed),
    getClaimGuardPath(trimmed),
    getClaimGuardPath(`${trimmed}:commit`),
    getCommitFencePath(trimmed),
  ]) {
    try {
      if (existsSync(p)) unlinkSync(p);
    } catch {
      // ignore
    }
  }
}
