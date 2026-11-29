import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { closeSync, existsSync, mkdtempSync, openSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { POST } from '@/app/api/plays/route';
import { POST as batchPlayersPOST } from '@/app/api/players/batch/route';
import {
  acquirePlaySyncLease,
  clearPlaySyncLeaseForTest,
  closePlaySyncSqliteForTest,
  completePlaySyncCleanupItem,
  getPlaySyncLeaseFilePath,
  readPlaySyncLease,
  readPlaySyncTransactionRecord,
  renewPlaySyncLease,
  updatePlaySyncLease,
} from '@/lib/play-sync-lease';
import * as notionService from '@/lib/notion';
import { NextRequest } from 'next/server';

// Mock the notion service
vi.mock('@/lib/notion', async () => {
  const actual = await vi.importActual<typeof import('@/lib/notion')>('@/lib/notion');
  return {
    ...actual,
    createPlaySession: vi.fn(),
    createPlayerScore: vi.fn(),
    deletePlaySession: vi.fn(),
    finalizePlaySessionClientRecordId: vi.fn(),
    findPlaySessionByClientRecordId: vi.fn(),
    reconcilePlaySessionByClientRecordId: vi.fn(),
    invalidateDashboardCache: vi.fn(),
    getPlayers: vi.fn(),
    createPlayer: vi.fn(),
  };
});

describe('POST /api/plays', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearPlaySyncLeaseForTest('play_1732500000_abc1234');
    clearPlaySyncLeaseForTest('play_concurrent_999');
    clearPlaySyncLeaseForTest('play_partial_rollback_1');
    vi.stubEnv('ADMIN_PASSWORD', 'test-password');
  });
  afterEach(() => {
    clearPlaySyncLeaseForTest('play_1732500000_abc1234');
    clearPlaySyncLeaseForTest('play_concurrent_999');
    clearPlaySyncLeaseForTest('play_partial_rollback_1');
    vi.unstubAllEnvs();
  });

  it('should return 201 when payload is valid', async () => {
    const payload = {
      gameId: 'game-123',
      date: '2026-06-07',
      location: 'Home',
      notes: 'Great game',
      playerScores: [
        { playerId: 'player-1', score: 10, isWinner: true, firstPlay: false },
      ],
    };

    vi.mocked(notionService.createPlaySession).mockResolvedValue({ id: 'play-123' } as any);
    vi.mocked(notionService.createPlayerScore).mockResolvedValue({ id: 'score-123' } as any);

    const req = new NextRequest('http://localhost/api/plays', {
      method: 'POST',
      headers: { 'X-Boardgame-Admin': 'test-password' },
      body: JSON.stringify(payload),
    });

    const response = await POST(req);
    expect(response.status).toBe(201);
    expect(notionService.createPlaySession).toHaveBeenCalledTimes(1);
    expect(notionService.createPlayerScore).toHaveBeenCalledTimes(1);
  });

  it('should return 400 when playerScores is empty', async () => {
    const payload = {
      gameId: 'game-123',
      date: '2026-06-07',
      location: 'Home',
      playerScores: [],
    };

    const req = new NextRequest('http://localhost/api/plays', {
      method: 'POST',
      headers: { 'X-Boardgame-Admin': 'test-password' },
      body: JSON.stringify(payload),
    });

    const response = await POST(req);
    expect(response.status).toBe(400);
    expect(notionService.createPlaySession).not.toHaveBeenCalled();
  });

  it('should return 500 when phase 2 fails', async () => {
    const payload = {
      gameId: 'game-123',
      date: '2026-06-07',
      location: 'Home',
      playerScores: [{ playerId: 'player-1', score: 10, isWinner: true, firstPlay: false }],
    };

    vi.mocked(notionService.createPlaySession).mockResolvedValue({ id: 'play-123' } as any);
    vi.mocked(notionService.createPlayerScore).mockRejectedValue(new Error('API Failure'));

    const req = new NextRequest('http://localhost/api/plays', {
      method: 'POST',
      headers: { 'X-Boardgame-Admin': 'test-password' },
      body: JSON.stringify(payload),
    });

    const response = await POST(req);
    expect(response.status).toBe(500);
    expect(notionService.deletePlaySession).toHaveBeenCalledWith('play-123');
    expect(notionService.finalizePlaySessionClientRecordId).not.toHaveBeenCalled();
  });

  it('deduplicates repeated POST requests carrying the same clientRecordId without creating a duplicate play session', async () => {
    const payload = {
      clientRecordId: 'play_1732500000_abc1234',
      gameId: 'game-123',
      date: '2026-06-07',
      location: 'Home',
      playerScores: [{ playerId: 'player-1', score: 10, isWinner: true, firstPlay: false }],
    };

    vi.mocked(notionService.findPlaySessionByClientRecordId)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'play-123' });
    vi.mocked(notionService.createPlaySession).mockResolvedValue({ id: 'play-123' } as any);
    vi.mocked(notionService.createPlayerScore).mockResolvedValue({ id: 'score-123' } as any);
    vi.mocked(notionService.finalizePlaySessionClientRecordId).mockResolvedValue();

    const firstRes = await POST(
      new NextRequest('http://localhost/api/plays', {
        method: 'POST',
        headers: { 'X-Boardgame-Admin': 'test-password' },
        body: JSON.stringify(payload),
      }),
    );
    expect(firstRes.status).toBe(201);
    expect(notionService.createPlaySession).toHaveBeenCalledTimes(1);
    expect(notionService.finalizePlaySessionClientRecordId).toHaveBeenCalledWith(
      'play-123',
      'play_1732500000_abc1234',
      expect.objectContaining({ ownerId: expect.any(String) }),
    );

    const retryRes = await POST(
      new NextRequest('http://localhost/api/plays', {
        method: 'POST',
        headers: { 'X-Boardgame-Admin': 'test-password' },
        body: JSON.stringify(payload),
      }),
    );
    expect(retryRes.status).toBe(200);
    expect(await retryRes.json()).toEqual({
      id: 'play-123',
      clientRecordId: 'play_1732500000_abc1234',
      status: 'committed',
      deduplicated: true,
    });
    expect(notionService.createPlaySession).toHaveBeenCalledTimes(1);
    expect(notionService.createPlayerScore).toHaveBeenCalledTimes(1);
  });

  it('atomically coalesces concurrent POST requests across independently loaded route instances sharing the same Notion backend', async () => {
    const payload = {
      clientRecordId: 'play_concurrent_999',
      gameId: 'game-123',
      date: '2026-06-07',
      location: 'Home',
      playerScores: [
        { playerId: 'player-1', score: 10, isWinner: true, firstPlay: false },
        { playerId: 'player-2', score: 8, isWinner: false, firstPlay: false },
      ],
    };

    const scoreResolvers: (() => void)[] = [];
    let scoreWriteResolved = false;
    let committedInNotion = false;

    vi.mocked(notionService.findPlaySessionByClientRecordId).mockImplementation(async () =>
      committedInNotion ? { id: 'play-concurrent-1' } : null,
    );
    vi.mocked(notionService.createPlaySession).mockResolvedValue({ id: 'play-concurrent-1' } as any);
    vi.mocked(notionService.createPlayerScore).mockImplementation(
      () =>
        new Promise((resolve) => {
          scoreResolvers.push(() => {
            resolve({ id: `score-${scoreResolvers.length}` } as any);
          });
        }),
    );
    vi.mocked(notionService.finalizePlaySessionClientRecordId).mockImplementation(async () => {
      committedInNotion = true;
    });

    // Load a second independent route module instance via vi.resetModules() (no shared in-memory Map is used; coordination is via filesystem lease!)
    vi.resetModules();
    const secondRouteInstance = await import('@/app/api/plays/route');

    const makeReq = () =>
      new NextRequest('http://localhost/api/plays', {
        method: 'POST',
        headers: { 'X-Boardgame-Admin': 'test-password' },
        body: JSON.stringify(payload),
      });

    // Launch two concurrent requests across TWO SEPARATE route module instances!
    const p1 = POST(makeReq());
    const p2 = secondRouteInstance.POST(makeReq());

    let p2FinishedEarly = false;
    void p2.then(() => {
      if (!scoreWriteResolved) p2FinishedEarly = true;
    });

    await new Promise((r) => setTimeout(r, 20));
    expect(notionService.createPlaySession).toHaveBeenCalledTimes(1);
    expect(scoreResolvers).toHaveLength(2);
    expect(p2FinishedEarly).toBe(false);

    scoreWriteResolved = true;
    for (const r of scoreResolvers) r();
    const [res1, res2] = await Promise.all([p1, p2]);

    expect(res1.status).toBe(201);
    expect(res2.status).toBe(200);
    expect(await res1.json()).toEqual({
      id: 'play-concurrent-1',
      clientRecordId: 'play_concurrent_999',
      status: 'committed',
    });
    expect(await res2.json()).toEqual({
      id: 'play-concurrent-1',
      clientRecordId: 'play_concurrent_999',
      status: 'committed',
      deduplicated: true,
    });
    expect(notionService.createPlaySession).toHaveBeenCalledTimes(1);
    expect(notionService.createPlayerScore).toHaveBeenCalledTimes(2);
    expect(notionService.finalizePlaySessionClientRecordId).toHaveBeenCalledTimes(1);
  });

  it('waits for all in-flight player score writes to settle before executing rollback, and retries failed cleanup on the next attempt', async () => {
    const payload = {
      clientRecordId: 'play_partial_rollback_1',
      gameId: 'game-123',
      date: '2026-06-07',
      location: 'Home',
      playerScores: [
        { playerId: 'player-fast-fail', score: 10, isWinner: true, firstPlay: false },
        { playerId: 'player-slow-success', score: 8, isWinner: false, firstPlay: false },
      ],
    };

    const events: string[] = [];
    let resolveDelayedScore!: () => void;

    vi.mocked(notionService.findPlaySessionByClientRecordId).mockResolvedValue(null);
    vi.mocked(notionService.createPlaySession).mockResolvedValue({ id: 'play-partial-1' } as any);
    vi.mocked(notionService.createPlayerScore).mockImplementation(({ playerId }) => {
      if (playerId === 'player-fast-fail') {
        events.push('fast-score-failed');
        return Promise.reject(Object.assign(new Error('Fast score failed'), { code: 'validation_error' }));
      }
      return new Promise((resolve) => {
        resolveDelayedScore = () => {
          events.push('delayed-score-completed');
          resolve({ id: 'score-delayed-2' } as any);
        };
      });
    });

    // First rollback fails both attempts -> tracked as cleanupPending / rollback_failed
    vi.mocked(notionService.deletePlaySession)
      .mockImplementationOnce(async () => {
        events.push('rollback-attempt-1-failed');
        throw new Error('Notion delete timeout');
      })
      .mockImplementationOnce(async () => {
        events.push('rollback-attempt-2-failed');
        throw new Error('Notion delete timeout');
      })
      .mockImplementationOnce(async (_playId, scoreIds) => {
        events.push(`rollback-recovered-with-scores:${(scoreIds ?? []).join(',')}`);
      });

    const req1Promise = POST(
      new NextRequest('http://localhost/api/plays', {
        method: 'POST',
        headers: { 'X-Boardgame-Admin': 'test-password' },
        body: JSON.stringify(payload),
      }),
    );

    // Wait a tick: fast score has failed, but delayed score is still in flight -> rollback MUST NOT have started yet!
    await new Promise((r) => setTimeout(r, 20));
    expect(events).toEqual(['fast-score-failed']);
    expect(notionService.deletePlaySession).not.toHaveBeenCalled();

    // Now resolve the delayed score -> only AFTER it completes should rollback execute!
    resolveDelayedScore();
    const res1 = await req1Promise;
    expect(res1.status).toBe(500);
    expect(await res1.json()).toMatchObject({
      error: 'Failed to create player scores',
      cleanupPending: true,
      playId: 'play-partial-1',
    });
    expect(events).toEqual([
      'fast-score-failed',
      'delayed-score-completed',
      'rollback-attempt-1-failed',
      'rollback-attempt-2-failed',
    ]);
    // Verify the failed rollback state and exact scoreIds are durably persisted on disk for any future process/instance
    expect(readPlaySyncLease('play_partial_rollback_1')).toMatchObject({
      clientRecordId: 'play_partial_rollback_1',
      state: 'rollback_failed',
      playId: 'play-partial-1',
      scoreIds: ['score-delayed-2'],
    });

    // Subsequent retry of the same clientRecordId first cleans up the tracked rollback_failed session & its delayed score before creating a clean session!
    vi.mocked(notionService.createPlaySession).mockResolvedValueOnce({ id: 'play-clean-2' } as any);
    vi.mocked(notionService.createPlayerScore).mockResolvedValue({ id: 'score-clean' } as any);
    vi.mocked(notionService.finalizePlaySessionClientRecordId).mockResolvedValue();

    const res2 = await POST(
      new NextRequest('http://localhost/api/plays', {
        method: 'POST',
        headers: { 'X-Boardgame-Admin': 'test-password' },
        body: JSON.stringify(payload),
      }),
    );
    expect(res2.status).toBe(201);
    expect(await res2.json()).toEqual({
      id: 'play-clean-2',
      clientRecordId: 'play_partial_rollback_1',
      status: 'committed',
    });
    expect(events).toContain('rollback-recovered-with-scores:score-delayed-2');
  });

  it('does not delete or steal a lease file when a writer has opened the lease file with wx and paused before writing JSON', () => {
    const id = 'play_empty_file_race_1';
    clearPlaySyncLeaseForTest(id);
    const leasePath = getPlaySyncLeaseFilePath(id);

    // Simulate Writer 1 pausing right after openSync(leasePath, "wx") before writing JSON bytes
    const fd = openSync(leasePath, 'wx');
    try {
      const secondAttempt = acquirePlaySyncLease(id, Date.now(), 30_000);
      expect(secondAttempt.status).toBe('busy');
      expect(existsSync(leasePath)).toBe(true);

      // Writer 1 now finishes writing its lease record
      const writer1Record = {
        clientRecordId: id,
        ownerId: 'writer-1-owner',
        state: 'pending',
        expiresAt: Date.now() + 30_000,
        scoreIds: [],
        pendingCleanup: [],
        updatedAt: Date.now(),
      };
      writeFileSync(fd, JSON.stringify(writer1Record), 'utf8');
    } finally {
      closeSync(fd);
    }

    expect(readPlaySyncLease(id)?.ownerId).toBe('writer-1-owner');
    clearPlaySyncLeaseForTest(id);
  });

  it('persists pendingCleanup on disk across takeovers so a takeover crash before cleanup never loses rollback_failed playId and scoreIds', () => {
    const id = 'play_takeover_crash_1';
    clearPlaySyncLeaseForTest(id);
    const t0 = 1_700_000_000_000;

    // 1. Writer 1 acquires lease and transitions to rollback_failed with playId & scoreIds
    const w1 = acquirePlaySyncLease(id, t0, 30_000);
    expect(w1.status).toBe('acquired');
    if (w1.status !== 'acquired') return;
    updatePlaySyncLease(
      id,
      w1.ownerId,
      {
        state: 'rollback_failed',
        playId: 'play-failed-99',
        scoreIds: ['score-a', 'score-b'],
      },
      t0 + 100,
    );

    // 2. Writer 2 takes over the failed lease at t0 + 200, then crashes BEFORE calling deletePlaySession
    const w2 = acquirePlaySyncLease(id, t0 + 200, 30_000);
    expect(w2.status).toBe('acquired');
    if (w2.status !== 'acquired') return;
    expect(w2.pendingCleanup).toEqual([{ playId: 'play-failed-99', scoreIds: ['score-a', 'score-b'] }]);

    // Verify that the lease file on disk STILL contains the pendingCleanup list even after takeover overwrote the file!
    const onDiskDuringW2 = readPlaySyncLease(id);
    expect(onDiskDuringW2?.ownerId).toBe(w2.ownerId);
    expect(onDiskDuringW2?.pendingCleanup).toEqual([
      { playId: 'play-failed-99', scoreIds: ['score-a', 'score-b'] },
    ]);

    // 3. Writer 2's lease expires after 30s without cleaning up; Writer 3 takes over at t0 + 35_000
    const w3 = acquirePlaySyncLease(id, t0 + 35_000, 30_000);
    expect(w3.status).toBe('acquired');
    if (w3.status !== 'acquired') return;
    expect(w3.pendingCleanup).toEqual([{ playId: 'play-failed-99', scoreIds: ['score-a', 'score-b'] }]);

    // Once Writer 3 finishes cleaning 'play-failed-99', completePlaySyncCleanupItem removes it from disk
    expect(completePlaySyncCleanupItem(id, w3.ownerId, 'play-failed-99', t0 + 35_100)).toBe(true);
    expect(readPlaySyncLease(id)?.pendingCleanup).toEqual([]);
    clearPlaySyncLeaseForTest(id);
  });

  it('fences an expired writer after takeover so the old writer cannot renew, update, or finalize the play session', async () => {
    const id = 'play_fenced_writer_1';
    clearPlaySyncLeaseForTest(id);

    const payload = {
      clientRecordId: id,
      gameId: 'game-123',
      date: '2026-06-07',
      location: 'Home',
      playerScores: [{ playerId: 'player-1', score: 10, isWinner: true, firstPlay: false }],
    };

    let resolveSlowScore!: () => void;
    vi.mocked(notionService.findPlaySessionByClientRecordId).mockResolvedValue(null);
    vi.mocked(notionService.createPlaySession).mockResolvedValueOnce({ id: 'play-old-writer' } as any);
    vi.mocked(notionService.createPlayerScore).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveSlowScore = () => resolve({ id: 'score-old-1' } as any);
        }),
    );

    const oldWriterPromise = POST(
      new NextRequest('http://localhost/api/plays', {
        method: 'POST',
        headers: { 'X-Boardgame-Admin': 'test-password' },
        body: JSON.stringify(payload),
      }),
    );

    await new Promise((r) => setTimeout(r, 20));
    const activeLease = readPlaySyncLease(id);
    expect(activeLease?.playId).toBe('play-old-writer');
    const oldOwnerId = activeLease!.ownerId;

    // Simulate 30s expiry and takeover by Writer 2 at future timestamp
    const futureNow = Date.now() + 60_000;
    const takeover = acquirePlaySyncLease(id, futureNow, 30_000);
    expect(takeover.status).toBe('acquired');
    if (takeover.status === 'acquired') {
      expect(takeover.reclaimExpiredPlayId).toBe('play-old-writer');
      expect(takeover.pendingCleanup).toEqual([{ playId: 'play-old-writer', scoreIds: [] }]);
    }

    // Old writer can no longer renew or update the lease
    expect(renewPlaySyncLease(id, oldOwnerId)).toBe(false);
    expect(updatePlaySyncLease(id, oldOwnerId, { scoreIds: ['score-old-1'] })).toBe(false);

    // When old writer's score write finally settles, fencing aborts before finalizePlaySessionClientRecordId, rolls back its orphan play/scores, and returns 409!
    resolveSlowScore();
    const oldRes = await oldWriterPromise;
    expect(oldRes.status).toBe(409);
    expect(notionService.finalizePlaySessionClientRecordId).not.toHaveBeenCalled();
    expect(notionService.deletePlaySession).toHaveBeenCalledWith('play-old-writer', ['score-old-1']);

    // And Writer 2's lease on disk is still intact and owned by Writer 2!
    if (takeover.status === 'acquired') {
      expect(readPlaySyncLease(id)?.ownerId).toBe(takeover.ownerId);
    }
    clearPlaySyncLeaseForTest(id);
  });

  it('returns a retryable 409 (never 200 deduplicated) when finalizePlaySessionClientRecordId fails with PlaySyncCommitBusyError and no committed session exists in Notion', async () => {
    const id = 'play_commit_busy_no_winner_1';
    clearPlaySyncLeaseForTest(id);

    const payload = {
      clientRecordId: id,
      gameId: 'game-123',
      date: '2026-06-07',
      location: 'Home',
      playerScores: [{ playerId: 'player-1', score: 10, isWinner: true, firstPlay: false }],
    };

    vi.mocked(notionService.findPlaySessionByClientRecordId).mockResolvedValue(null);
    vi.mocked(notionService.createPlaySession).mockResolvedValueOnce({ id: 'play-uncommitted-1' } as any);
    vi.mocked(notionService.createPlayerScore).mockResolvedValueOnce({ id: 'score-uncommitted-1' } as any);
    vi.mocked(notionService.finalizePlaySessionClientRecordId).mockRejectedValueOnce(
      new notionService.PlaySyncCommitBusyError(),
    );

    const res = await POST(
      new NextRequest('http://localhost/api/plays', {
        method: 'POST',
        headers: { 'X-Boardgame-Admin': 'test-password' },
        body: JSON.stringify(payload),
      }),
    );

    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.deduplicated).toBeUndefined();
    expect(notionService.deletePlaySession).toHaveBeenCalledWith('play-uncommitted-1', ['score-uncommitted-1']);
    clearPlaySyncLeaseForTest(id);
  });

  it('matrix 1: two separate OS Node processes sharing the same SQLite database coordinate atomically so only one writer acquires and commits', async () => {
    const sharedDir = mkdtempSync(resolve('tmp/wp2-multiproc-'));
    vi.stubEnv('BOARDGAME_PLAY_LEASE_DIR', sharedDir);
    closePlaySyncSqliteForTest();

    // Part A: Explicit inter-process barrier ensures Process 2 attempts `acquirePlaySyncLease`
    // WHILE Process 1 is actively holding the lease (no timing guesswork or sleep race!).
    const holderReadyFile = resolve(sharedDir, 'holder-acquired.flag');
    const contenderDoneFile = resolve(sharedDir, 'contender-checked.flag');
    const leaseModuleUrl = pathToFileURL(resolve(process.cwd(), 'src/lib/play-sync-lease.ts')).href;
    const workerScript = `
      import { existsSync, writeFileSync } from 'node:fs';
      import { acquirePlaySyncLease, markPlaySyncRecordTerminal, releasePlaySyncLease } from ${JSON.stringify(leaseModuleUrl)};
      const id = process.argv[2];
      const role = process.argv[3];
      const holderFlag = process.argv[4];
      const contenderFlag = process.argv[5];

      if (role === 'contender') {
        while (!existsSync(holderFlag)) {
          await new Promise((r) => setTimeout(r, 10));
        }
      }

      const acquired = acquirePlaySyncLease(id, Date.now(), 30000);
      if (acquired.status === 'acquired') {
        writeFileSync(holderFlag, String(process.pid), 'utf8');
        while (!existsSync(contenderFlag)) {
          await new Promise((r) => setTimeout(r, 10));
        }
        markPlaySyncRecordTerminal(id, acquired.ownerId, {
          state: 'committed',
          committedPlayId: 'play-from-' + process.pid,
          scoreIds: ['score-1', 'score-2'],
        });
        releasePlaySyncLease(id, acquired.ownerId);
        console.log(JSON.stringify({ pid: process.pid, status: 'acquired', ownerId: acquired.ownerId }));
      } else {
        writeFileSync(contenderFlag, String(process.pid), 'utf8');
        console.log(JSON.stringify({ pid: process.pid, status: 'busy', reason: acquired.reason }));
      }
    `;
    const workerPath = resolve(sharedDir, 'worker.mjs');
    writeFileSync(workerPath, workerScript, 'utf8');

    const runWorker = (role: 'holder' | 'contender') =>
      new Promise<{ pid: number; status: string; ownerId?: string }>((resolvePromise, rejectPromise) => {
        const child = spawn(
          process.execPath,
          ['--import', 'tsx', workerPath, 'play_multiproc_record_1', role, holderReadyFile, contenderDoneFile],
          {
            cwd: process.cwd(),
            env: { ...process.env, BOARDGAME_PLAY_LEASE_DIR: sharedDir },
            windowsHide: true,
          },
        );
        let out = '';
        let err = '';
        child.stdout.on('data', (chunk) => {
          out += String(chunk);
        });
        child.stderr.on('data', (chunk) => {
          err += String(chunk);
        });
        child.on('close', (code) => {
          if (code !== 0) {
            rejectPromise(new Error(`Worker exited ${code}: ${err}`));
            return;
          }
          const line = out.trim().split(/\r?\n/).pop() || '{}';
          resolvePromise(JSON.parse(line));
        });
      });

    const [w1, w2] = await Promise.all([runWorker('holder'), runWorker('contender')]);
    const acquiredCount = [w1, w2].filter((w) => w.status === 'acquired').length;
    const busyCount = [w1, w2].filter((w) => w.status === 'busy').length;
    expect(acquiredCount).toBe(1);
    expect(busyCount).toBe(1);

    const winner = [w1, w2].find((w) => w.status === 'acquired')!;
    const durable = readPlaySyncTransactionRecord('play_multiproc_record_1');
    expect(durable?.state).toBe('committed');
    expect(durable?.committedPlayId).toBe(`play-from-${winner.pid}`);
    expect(durable?.scoreIds).toEqual(['score-1', 'score-2']);

    // Part B: Two separate OS Node processes invoking the actual POST /api/plays route handler
    // with an explicit barrier inside `pages.create` so Process B enters `POST /api/plays` while
    // Process A is mid-flight inside Notion creation, guaranteeing true overlap!
    const { DatabaseSync } = (
      process as unknown as {
        getBuiltinModule: (id: string) => {
          DatabaseSync: new (
            path: string,
            options?: { timeout?: number },
          ) => {
            exec(sql: string): void;
            prepare(sql: string): { all(...args: unknown[]): unknown[] };
            close(): void;
          };
        };
      }
    ).getBuiltinModule('node:sqlite');
    const notionDoubleDbPath = resolve(sharedDir, 'notion-double.sqlite');
    const initDoubleDb = new DatabaseSync(notionDoubleDbPath, { timeout: 15000 });
    initDoubleDb.exec(`
      PRAGMA busy_timeout = 15000;
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS double_pages (
        id TEXT PRIMARY KEY,
        db_id TEXT NOT NULL,
        title TEXT NOT NULL,
        archived INTEGER NOT NULL DEFAULT 0,
        props_json TEXT NOT NULL
      );
    `);
    initDoubleDb.close();

    const routeBarrierFile = resolve(sharedDir, 'route-in-flight.flag');
    const routeModuleUrl = pathToFileURL(resolve(process.cwd(), 'src/app/api/plays/route.ts')).href;
    const notionModuleUrl = pathToFileURL(resolve(process.cwd(), 'src/lib/notion.ts')).href;
    const routeWorkerPath = resolve(sharedDir, 'route-worker.mjs');
    writeFileSync(
      routeWorkerPath,
      `
      import { existsSync, writeFileSync } from 'node:fs';
      import { DatabaseSync } from 'node:sqlite';
      import { NextRequest } from 'next/server';
      import { setNotionClientForTest } from ${JSON.stringify(notionModuleUrl)};
      import { POST } from ${JSON.stringify(routeModuleUrl)};

      const doubleDb = new DatabaseSync(process.argv[2], { timeout: 15000 });
      doubleDb.exec('PRAGMA busy_timeout = 15000;');
      const recordId = process.argv[3];
      const role = process.argv[4];
      const inFlightFlag = process.argv[5];

      process.env.ADMIN_PASSWORD = 'test-password';
      process.env.NOTION_TOKEN = 'test-token';
      process.env.NOTION_PLAYS_DB_ID = 'plays-db';
      process.env.NOTION_PLAYER_SCORES_DB_ID = 'scores-db';
      process.env.NOTION_DATABASE_ID = 'games-db';

      let seq = 0;
      const fakeNotion = {
        databases: {
          retrieve: async () => ({
            properties: { Game: { type: 'relation', relation: { database_id: 'games-db' } } },
          }),
          query: async ({ database_id, filter }) => {
            const rows = doubleDb.prepare('SELECT * FROM double_pages WHERE db_id = ?').all(database_id);
            const results = [];
            for (const r of rows) {
              const props = JSON.parse(r.props_json);
              if (filter?.property === 'Play ID' && filter?.title?.equals) {
                if (r.title !== filter.title.equals) continue;
              }
              if (filter?.property === 'Plays (遊玩場次)' && filter?.relation?.contains) {
                const rels = props['Plays (遊玩場次)']?.relation ?? [];
                if (!rels.some((item) => item.id === filter.relation.contains)) continue;
              }
              results.push({
                object: 'page',
                id: r.id,
                archived: r.archived === 1,
                properties: props,
              });
            }
            return { results, has_more: false };
          },
        },
        pages: {
          retrieve: async ({ page_id }) => {
            if (page_id === 'game-123') {
              return {
                object: 'page',
                id: 'game-123',
                parent: { type: 'database_id', database_id: 'games-db' },
                properties: { 'BGG ID': { type: 'number', number: 224517 } },
              };
            }
            const r = doubleDb.prepare('SELECT * FROM double_pages WHERE id = ?').get(page_id);
            if (!r) throw new Error('Not found: ' + page_id);
            return {
              object: 'page',
              id: r.id,
              archived: r.archived === 1,
              properties: JSON.parse(r.props_json),
            };
          },
          create: async ({ parent, properties }) => {
            if (parent.database_id === 'plays-db') {
              writeFileSync(inFlightFlag, String(process.pid), 'utf8');
              await new Promise((r) => setTimeout(r, 120));
            }
            seq += 1;
            const id = (parent.database_id === 'plays-db' ? 'play-' : 'score-') + process.pid + '-' + seq;
            let title = id;
            const normalizedProps = { ...properties };
            if (properties['Play ID']?.title?.[0]?.text?.content) {
              title = properties['Play ID'].title[0].text.content;
              normalizedProps['Play ID'] = {
                type: 'title',
                title: [{ plain_text: title }],
              };
            }
            if (properties.Game?.relation) {
              normalizedProps.Game = { type: 'relation', relation: properties.Game.relation };
            }
            if (properties['Plays (遊玩場次)']?.relation) {
              normalizedProps['Plays (遊玩場次)'] = {
                type: 'relation',
                relation: properties['Plays (遊玩場次)'].relation,
              };
            }
            if (properties.Player?.relation) {
              normalizedProps.Player = { type: 'relation', relation: properties.Player.relation };
            }
            if (typeof properties.Score?.number === 'number') {
              normalizedProps.Score = { type: 'number', number: properties.Score.number };
            }
            if (typeof properties['Is Winner']?.checkbox === 'boolean') {
              normalizedProps['Is Winner'] = {
                type: 'checkbox',
                checkbox: properties['Is Winner'].checkbox,
              };
            }
            if (typeof properties['First Play']?.checkbox === 'boolean') {
              normalizedProps['First Play'] = {
                type: 'checkbox',
                checkbox: properties['First Play'].checkbox,
              };
            }
            doubleDb
              .prepare('INSERT INTO double_pages (id, db_id, title, archived, props_json) VALUES (?, ?, ?, 0, ?)')
              .run(id, parent.database_id, title, JSON.stringify(normalizedProps));
            return { object: 'page', id, archived: false, properties: normalizedProps };
          },
          update: async ({ page_id, archived, properties }) => {
            const existing = doubleDb.prepare('SELECT * FROM double_pages WHERE id = ?').get(page_id);
            if (!existing) return { object: 'page', id: page_id };
            const props = JSON.parse(existing.props_json);
            let title = existing.title;
            if (properties?.['Play ID']?.title?.[0]?.text?.content) {
              title = properties['Play ID'].title[0].text.content;
              props['Play ID'] = { type: 'title', title: [{ plain_text: title }] };
            }
            const nextArchived = archived ? 1 : existing.archived;
            doubleDb
              .prepare('UPDATE double_pages SET title = ?, archived = ?, props_json = ? WHERE id = ?')
              .run(title, nextArchived, JSON.stringify(props), page_id);
            return { object: 'page', id: page_id, archived: nextArchived === 1, properties: props };
          },
        },
      };

      setNotionClientForTest(fakeNotion);

      if (role === 'second') {
        while (!existsSync(inFlightFlag)) {
          await new Promise((r) => setTimeout(r, 10));
        }
      }

      const payload = {
        clientRecordId: recordId,
        gameId: 'game-123',
        date: '2026-06-07',
        location: 'Home',
        playerScores: [
          { playerId: 'player-1', score: 10, isWinner: true, firstPlay: false },
          { playerId: 'player-2', score: 8, isWinner: false, firstPlay: false },
        ],
      };

      const req = new NextRequest('http://localhost/api/plays', {
        method: 'POST',
        headers: { 'X-Boardgame-Admin': 'test-password' },
        body: JSON.stringify(payload),
      });
      const res = await POST(req);
      const body = await res.json();
      console.log(JSON.stringify({ pid: process.pid, status: res.status, body }));
      `,
      'utf8',
    );

    const runRouteWorker = (role: 'first' | 'second') =>
      new Promise<{ pid: number; status: number; body: Record<string, unknown> }>(
        (resolvePromise, rejectPromise) => {
          const child = spawn(
            process.execPath,
            ['--import', 'tsx', routeWorkerPath, notionDoubleDbPath, 'play_multiproc_e2e_1', role, routeBarrierFile],
            {
              cwd: process.cwd(),
              env: { ...process.env, BOARDGAME_PLAY_LEASE_DIR: sharedDir },
              windowsHide: true,
            },
          );
          let out = '';
          let err = '';
          child.stdout.on('data', (chunk) => {
            out += String(chunk);
          });
          child.stderr.on('data', (chunk) => {
            err += String(chunk);
          });
          child.on('close', (code) => {
            if (code !== 0) {
              rejectPromise(new Error(`Route worker exited ${code}: ${err}`));
              return;
            }
            const line = out.trim().split(/\r?\n/).pop() || '{}';
            resolvePromise(JSON.parse(line));
          });
        },
      );

    const [rw1, rw2] = await Promise.all([runRouteWorker('first'), runRouteWorker('second')]);
    const statuses = [rw1.status, rw2.status].sort();
    // One process creates the play session (201) and the other coalesces after commit (200 deduplicated)!
    expect(statuses).toEqual([200, 201]);
    expect(rw1.body.id).toBe(rw2.body.id);
    expect(rw1.body.clientRecordId).toBe('play_multiproc_e2e_1');
    expect(rw2.body.clientRecordId).toBe('play_multiproc_e2e_1');
    expect(rw1.body.status).toBe('committed');
    expect(rw2.body.status).toBe('committed');

    const verifyDoubleDb = new DatabaseSync(notionDoubleDbPath);
    const activePlays = verifyDoubleDb
      .prepare("SELECT * FROM double_pages WHERE db_id = 'plays-db' AND archived = 0")
      .all();
    const activeScores = verifyDoubleDb
      .prepare("SELECT * FROM double_pages WHERE db_id = 'scores-db' AND archived = 0")
      .all();
    verifyDoubleDb.close();

    // Exact 1 play session and 2 player score rows created across both concurrent OS processes!
    expect(activePlays).toHaveLength(1);
    expect(activeScores).toHaveLength(2);
  }, 20_000);

  it('matrix 2: rejects same clientRecordId with a different payload digest (409 PLAY_SYNC_PAYLOAD_CONFLICT) and preserves durable state across process restart', async () => {
    const sharedDir = mkdtempSync(resolve('tmp/wp2-conflict-'));
    vi.stubEnv('BOARDGAME_PLAY_LEASE_DIR', sharedDir);
    closePlaySyncSqliteForTest();

    const id = 'play_payload_conflict_1';
    const payloadA = {
      clientRecordId: id,
      gameId: 'game-123',
      date: '2026-06-07',
      location: 'Home',
      playerScores: [{ playerId: 'player-1', score: 10, isWinner: true, firstPlay: false }],
    };
    const payloadB = {
      ...payloadA,
      playerScores: [{ playerId: 'player-1', score: 99, isWinner: true, firstPlay: false }],
    };

    vi.mocked(notionService.findPlaySessionByClientRecordId).mockResolvedValue(null);
    vi.mocked(notionService.createPlaySession).mockResolvedValue({ id: 'play-a-1' } as any);
    vi.mocked(notionService.createPlayerScore).mockResolvedValue({ id: 'score-a-1' } as any);
    vi.mocked(notionService.finalizePlaySessionClientRecordId).mockResolvedValue();

    const resA = await POST(
      new NextRequest('http://localhost/api/plays', {
        method: 'POST',
        headers: { 'X-Boardgame-Admin': 'test-password' },
        body: JSON.stringify(payloadA),
      }),
    );
    expect(resA.status).toBe(201);

    // Simulate process restart by closing the SQLite connection and re-opening from disk
    closePlaySyncSqliteForTest();
    const persisted = readPlaySyncTransactionRecord(id);
    expect(persisted?.state).toBe('committed');
    expect(persisted?.committedPlayId).toBe('play-a-1');
    expect(persisted?.scoreIds).toEqual(['score-a-1']);

    // Resend same clientRecordId with different score payload -> 409 PLAY_SYNC_PAYLOAD_CONFLICT
    const resB = await POST(
      new NextRequest('http://localhost/api/plays', {
        method: 'POST',
        headers: { 'X-Boardgame-Admin': 'test-password' },
        body: JSON.stringify(payloadB),
      }),
    );
    expect(resB.status).toBe(409);
    const bodyB = await resB.json();
    expect(bodyB.code).toBe('PLAY_SYNC_PAYLOAD_CONFLICT');
    expect(notionService.createPlaySession).toHaveBeenCalledTimes(1);
  });

  it('matrix 3 & 4: when Notion write response is lost or times out, enters uncertain state ("待確認"), does NOT create a duplicate when Notion is still invisible, and reconciles cleanly once visible', async () => {
    const sharedDir = mkdtempSync(resolve('tmp/wp2-uncertain-'));
    vi.stubEnv('BOARDGAME_PLAY_LEASE_DIR', sharedDir);
    closePlaySyncSqliteForTest();

    const id = 'play_lost_response_1';
    const payload = {
      clientRecordId: id,
      gameId: 'game-123',
      date: '2026-06-07',
      location: 'Home',
      playerScores: [
        { playerId: 'player-1', score: 10, isWinner: true, firstPlay: false },
        { playerId: 'player-2', score: 8, isWinner: false, firstPlay: false },
      ],
    };

    // Unset findPlaySessionByClientRecordId mock so route uses reconcilePlaySessionByClientRecordId
    (notionService as any).findPlaySessionByClientRecordId = undefined;

    // Step 1: First attempt dispatches createPlaySession, which times out (lost response)
    vi.mocked(notionService.reconcilePlaySessionByClientRecordId).mockResolvedValueOnce({
      status: 'not_found',
      scoreIds: [],
      missingScores: payload.playerScores,
    });
    vi.mocked(notionService.createPlaySession).mockRejectedValueOnce(
      new Error('Request timed out after 15000ms'),
    );

    const res1 = await POST(
      new NextRequest('http://localhost/api/plays', {
        method: 'POST',
        headers: { 'X-Boardgame-Admin': 'test-password' },
        body: JSON.stringify(payload),
      }),
    );
    expect(res1.status).toBe(409);
    expect(await res1.json()).toMatchObject({
      code: 'PLAY_SYNC_UNCERTAIN',
      status: 'pending_confirmation',
    });
    expect(notionService.createPlaySession).toHaveBeenCalledTimes(1);

    // Simulate process restart
    closePlaySyncSqliteForTest();
    expect(readPlaySyncTransactionRecord(id)?.state).toBe('uncertain');

    // Step 2: Retry while Notion STILL returns not_found -> MUST NOT call createPlaySession a second time!
    vi.mocked(notionService.reconcilePlaySessionByClientRecordId).mockResolvedValueOnce({
      status: 'not_found',
      scoreIds: [],
      missingScores: payload.playerScores,
    });
    const res2 = await POST(
      new NextRequest('http://localhost/api/plays', {
        method: 'POST',
        headers: { 'X-Boardgame-Admin': 'test-password' },
        body: JSON.stringify(payload),
      }),
    );
    expect(res2.status).toBe(409);
    expect(await res2.json()).toMatchObject({
      code: 'PLAY_SYNC_UNCERTAIN',
      status: 'pending_confirmation',
    });
    // Still only 1 createPlaySession call!
    expect(notionService.createPlaySession).toHaveBeenCalledTimes(1);

    // Step 3: Next retry discovers the pending session landed in Notion with 1 of 2 scores ->
    // First attempt to write the missing score times out (response lost)!
    const partial = {
      status: 'partial_pending' as const,
      playId: 'play-recovered-1',
      scoreIds: ['score-existing-1'],
      missingScores: [{ playerId: 'player-2', score: 8, isWinner: false, firstPlay: false }],
    };
    vi.mocked(notionService.reconcilePlaySessionByClientRecordId).mockResolvedValueOnce(partial);
    vi.mocked(notionService.createPlayerScore).mockRejectedValueOnce(
      new Error('Request timed out after write'),
    );

    const res3a = await POST(
      new NextRequest('http://localhost/api/plays', {
        method: 'POST',
        headers: { 'X-Boardgame-Admin': 'test-password' },
        body: JSON.stringify(payload),
      }),
    );
    expect(res3a.status).toBe(409);
    expect(await res3a.json()).toMatchObject({
      code: 'PLAY_SYNC_UNCERTAIN',
      status: 'pending_confirmation',
    });
    expect(notionService.createPlayerScore).toHaveBeenCalledTimes(1);

    // Step 4: Simulate process restart and retry while Notion STILL reports `partial_pending` ->
    // Because the missing score intent was already dispatched and is still unconfirmed, it MUST NOT call createPlayerScore a second time!
    closePlaySyncSqliteForTest();
    vi.mocked(notionService.reconcilePlaySessionByClientRecordId).mockResolvedValueOnce(partial);
    const res3b = await POST(
      new NextRequest('http://localhost/api/plays', {
        method: 'POST',
        headers: { 'X-Boardgame-Admin': 'test-password' },
        body: JSON.stringify(payload),
      }),
    );
    expect(res3b.status).toBe(409);
    expect(await res3b.json()).toMatchObject({
      code: 'PLAY_SYNC_UNCERTAIN',
      status: 'pending_confirmation',
    });
    expect(notionService.createPlayerScore).toHaveBeenCalledTimes(1);

    // Step 5: Once the in-flight score becomes visible in Notion (`complete_pending`), retry finalizes without creating any duplicate score!
    vi.mocked(notionService.reconcilePlaySessionByClientRecordId).mockResolvedValueOnce({
      status: 'complete_pending',
      playId: 'play-recovered-1',
      scoreIds: ['score-existing-1', 'score-missing-2'],
      missingScores: [],
    });
    vi.mocked(notionService.finalizePlaySessionClientRecordId).mockResolvedValueOnce();

    const res4 = await POST(
      new NextRequest('http://localhost/api/plays', {
        method: 'POST',
        headers: { 'X-Boardgame-Admin': 'test-password' },
        body: JSON.stringify(payload),
      }),
    );
    expect(res4.status).toBe(200);
    expect(await res4.json()).toEqual({
      id: 'play-recovered-1',
      clientRecordId: id,
      status: 'committed',
      deduplicated: true,
    });
    // Still only 1 createPlaySession call and 1 createPlayerScore call across the entire recovery lifecycle!
    expect(notionService.createPlaySession).toHaveBeenCalledTimes(1);
    expect(notionService.createPlayerScore).toHaveBeenCalledTimes(1);
    expect(notionService.finalizePlaySessionClientRecordId).toHaveBeenCalledWith(
      'play-recovered-1',
      id,
      expect.objectContaining({ ownerId: expect.any(String) }),
    );
    expect(readPlaySyncTransactionRecord(id)?.state).toBe('committed');
  });

  it('matrix 6: treats archived remote play session as a terminal state (409 PLAY_SYNC_ARCHIVED) and never resurrects or recreates it on retry', async () => {
    const sharedDir = mkdtempSync(resolve('tmp/wp2-archived-'));
    vi.stubEnv('BOARDGAME_PLAY_LEASE_DIR', sharedDir);
    closePlaySyncSqliteForTest();

    const id = 'play_archived_terminal_1';
    const payload = {
      clientRecordId: id,
      gameId: 'game-123',
      date: '2026-06-07',
      location: 'Home',
      playerScores: [{ playerId: 'player-1', score: 10, isWinner: true, firstPlay: false }],
    };

    (notionService as any).findPlaySessionByClientRecordId = undefined;
    vi.mocked(notionService.reconcilePlaySessionByClientRecordId).mockResolvedValue({
      status: 'archived_only',
      archivedPlayId: 'play-archived-99',
      scoreIds: [],
      missingScores: payload.playerScores,
    });

    const res1 = await POST(
      new NextRequest('http://localhost/api/plays', {
        method: 'POST',
        headers: { 'X-Boardgame-Admin': 'test-password' },
        body: JSON.stringify(payload),
      }),
    );
    expect(res1.status).toBe(409);
    expect(await res1.json()).toMatchObject({
      code: 'PLAY_SYNC_ARCHIVED',
      status: 'archived',
    });
    expect(notionService.createPlaySession).not.toHaveBeenCalled();
    expect(readPlaySyncTransactionRecord(id)?.state).toBe('archived');

    // Subsequent retry immediately sees terminal `archived` state in SQLite without calling createPlaySession
    const res2 = await POST(
      new NextRequest('http://localhost/api/plays', {
        method: 'POST',
        headers: { 'X-Boardgame-Admin': 'test-password' },
        body: JSON.stringify(payload),
      }),
    );
    expect(res2.status).toBe(409);
    expect(await res2.json()).toMatchObject({
      code: 'PLAY_SYNC_ARCHIVED',
      status: 'archived',
    });
    expect(notionService.createPlaySession).not.toHaveBeenCalled();
  });

  it('supplemental contract: player batch creation records SQLite write-ahead intent and enters pending_confirmation on timeout instead of duplicating players on retry', async () => {
    const sharedDir = mkdtempSync(resolve('tmp/wp2-players-batch-'));
    vi.stubEnv('BOARDGAME_PLAY_LEASE_DIR', sharedDir);
    closePlaySyncSqliteForTest();

    vi.mocked(notionService.getPlayers).mockResolvedValue([]);
    vi.mocked(notionService.createPlayer).mockRejectedValueOnce(
      new Error('Request timed out while creating player'),
    );

    const makeBatchReq = () =>
      new NextRequest('http://localhost/api/players/batch', {
        method: 'POST',
        headers: { 'X-Boardgame-Admin': 'test-password' },
        body: JSON.stringify({ names: ['小陳'] }),
      });

    // 1. First batch request times out during createPlayer -> returns 409 PLAYER_BATCH_UNCERTAIN
    const res1 = await batchPlayersPOST(makeBatchReq());
    expect(res1.status).toBe(409);
    expect(await res1.json()).toMatchObject({
      code: 'PLAYER_BATCH_UNCERTAIN',
      status: 'pending_confirmation',
      pendingConfirmationNames: ['小陳'],
    });
    expect(notionService.createPlayer).toHaveBeenCalledTimes(1);

    // 2. Retry while getPlayers still returns empty -> reconciles first, sees player is still unconfirmed, does NOT call createPlayer a second time!
    const res2 = await batchPlayersPOST(makeBatchReq());
    expect(res2.status).toBe(409);
    expect(notionService.createPlayer).toHaveBeenCalledTimes(1);

    // 3. Once Notion query returns the created player, retry reconciles and succeeds with 200 without calling createPlayer again!
    vi.mocked(notionService.getPlayers).mockResolvedValue([{ id: 'player-chen-1', name: '小陳' }]);
    const res3 = await batchPlayersPOST(makeBatchReq());
    expect(res3.status).toBe(200);
    expect(await res3.json()).toEqual({
      created: [],
      total: 1,
    });
    expect(notionService.createPlayer).toHaveBeenCalledTimes(1);
  });

  it.each([new Error('Request timed out after write'), new TypeError('fetch failed')])('lost first score response enters pending confirmation (409 PLAY_SYNC_UNCERTAIN) without rolling back or re-dispatching the unconfirmed score on retry (%s)', async (error) => {
    const dir = mkdtempSync(resolve('tmp/wp2-r2-initial-score-'));
    vi.stubEnv('BOARDGAME_PLAY_LEASE_DIR', dir);
    vi.stubEnv('ADMIN_PASSWORD', 'test-password');
    closePlaySyncSqliteForTest();

    (notionService as any).findPlaySessionByClientRecordId = undefined;
    vi.mocked(notionService.reconcilePlaySessionByClientRecordId).mockResolvedValueOnce({
      status: 'not_found',
      scoreIds: [],
      missingScores: [],
    });
    vi.mocked(notionService.createPlaySession).mockResolvedValue({ id: 'p' } as any);
    vi.mocked(notionService.createPlayerScore).mockRejectedValue(error);
    vi.mocked(notionService.deletePlaySession).mockResolvedValue();

    const makeReq = () =>
      new NextRequest('http://localhost/api/plays', {
        method: 'POST',
        headers: { 'X-Boardgame-Admin': 'test-password' },
        body: JSON.stringify({
          clientRecordId: 'audit-score',
          gameId: 'g',
          date: '2026-06-07',
          location: 'Home',
          playerScores: [{ playerId: 'p1', score: 5, isWinner: true, firstPlay: false }],
        }),
      });

    const response = await POST(makeReq());
    expect({
      code: response.status,
      archivals: vi.mocked(notionService.deletePlaySession).mock.calls.length,
    }).toEqual({ code: 409, archivals: 0 });
    expect(await response.json()).toMatchObject({
      code: 'PLAY_SYNC_UNCERTAIN',
      status: 'pending_confirmation',
      playId: 'p',
    });

    // If a retry arrives after SQLite reconnect while Notion still reports partial_pending (score still in flight),
    // it MUST NOT call createPlayerScore a second time!
    closePlaySyncSqliteForTest();
    vi.mocked(notionService.reconcilePlaySessionByClientRecordId).mockResolvedValueOnce({
      status: 'partial_pending',
      playId: 'p',
      scoreIds: [],
      missingScores: [{ playerId: 'p1', score: 5, isWinner: true, firstPlay: false }],
    });
    const retryResponse = await POST(makeReq());
    expect(retryResponse.status).toBe(409);
    expect(notionService.createPlayerScore).toHaveBeenCalledTimes(1);
    expect(notionService.deletePlaySession).not.toHaveBeenCalled();
  });
});
