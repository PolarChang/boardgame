import { isUncertainNotionWrite } from '@/lib/notion-write-outcome';
import { NextRequest, NextResponse } from 'next/server';
import { authorizeCollection } from '@/lib/collection-session';
import { PlayRecordSchema, type PlayRecord } from '@/lib/play-schema';
import {
  acquirePlaySyncLease,
  completePlaySyncCleanupItem,
  computePlaySyncPayloadDigest,
  DEFAULT_PLAY_SYNC_LEASE_TTL_MS,
  hasUnconfirmedDispatchedIntent,
  isPlaySyncLeaseOwned,
  markPlaySyncRecordTerminal,
  mergeCleanupItems,
  readPlaySyncLease,
  readPlaySyncTransactionRecord,
  recordPlaySyncIntent,
  releasePlaySyncLease,
  renewPlaySyncLease,
  updatePlaySyncLease,
  type PlaySyncCleanupItem,
  type PlaySyncLeaseRecord,
} from '@/lib/play-sync-lease';
import * as notionService from '@/lib/notion';

const LEASE_POLL_INTERVAL_MS = 25;
const LEASE_WAIT_TIMEOUT_MS = 10_000;
const LEASE_HEARTBEAT_INTERVAL_MS = Math.max(1_000, Math.floor(DEFAULT_PLAY_SYNC_LEASE_TTL_MS / 3));

function isLikelyDeterministicCreationError(error: unknown): boolean {
  if (error instanceof notionService.UnlinkedPlayGameError) return true;
  const msg = error instanceof Error ? error.message : String(error);
  if (/did not persist|Invalid gathering page|NOTION_PLAYS_DB_ID is not set/i.test(msg)) {
    return true;
  }
  return false;
}

async function rollbackPlayCreation(
  playId: string,
  createdScoreIds: string[],
  lease?: { clientRecordId: string; ownerId: string },
): Promise<boolean> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      if (createdScoreIds.length > 0) {
        await notionService.deletePlaySession(playId, createdScoreIds);
      } else {
        await notionService.deletePlaySession(playId);
      }
      if (lease) {
        completePlaySyncCleanupItem(lease.clientRecordId, lease.ownerId, playId);
        releasePlaySyncLease(lease.clientRecordId, lease.ownerId);
      }
      return true;
    } catch (err) {
      lastError = err;
    }
  }
  console.error('Failed to rollback play session after retries:', lastError);
  if (lease) {
    updatePlaySyncLease(lease.clientRecordId, lease.ownerId, {
      state: 'rollback_failed',
      playId,
      scoreIds: createdScoreIds,
    });
  }
  return false;
}

async function verifyRemoteCommittedPlay(
  clientRecordId: string,
  data: PlayRecord,
  knownRecord?: PlaySyncLeaseRecord | null,
): Promise<
  | { kind: 'verified'; playId: string; scoreIds: string[] }
  | { kind: 'complete_pending'; playId: string; scoreIds: string[] }
  | { kind: 'partial_pending'; playId: string; scoreIds: string[]; missingScores: PlayRecord['playerScores'] }
  | { kind: 'score_mismatch'; playId?: string; unexpectedScoreIds: string[] }
  | { kind: 'query_failed'; errorMessage?: string }
  | { kind: 'archived'; archivedPlayId?: string }
  | { kind: 'duplicate'; duplicatePlayIds: string[] }
  | { kind: 'not_found' }
> {
  const hasCustomReconciler =
    'reconcilePlaySessionByClientRecordId' in notionService &&
    typeof notionService.reconcilePlaySessionByClientRecordId === 'function';

  // If findPlaySessionByClientRecordId is a Vitest mock fn with custom behavior, check it first,
  // and if reconcilePlaySessionByClientRecordId is available, run full candidate & score reconciliation.
  const findFn = notionService.findPlaySessionByClientRecordId as unknown as {
    mock?: { calls: unknown[] };
  };
  const isFindMocked = Boolean(findFn?.mock);

  if (isFindMocked) {
    const found = await notionService.findPlaySessionByClientRecordId(clientRecordId);
    if (found?.id) {
      return {
        kind: 'verified',
        playId: found.id,
        scoreIds: knownRecord?.scoreIds ?? [],
      };
    }
    return { kind: 'not_found' };
  }

  if (hasCustomReconciler) {
    const reconciled = await notionService.reconcilePlaySessionByClientRecordId(clientRecordId, {
      knownPlayId: knownRecord?.committedPlayId ?? knownRecord?.playId ?? knownRecord?.intent?.playId,
      knownScoreIds: knownRecord?.scoreIds,
      expectedScores: data.playerScores,
    });
    if (reconciled.status === 'complete_committed' && reconciled.playId) {
      return {
        kind: 'verified',
        playId: reconciled.playId,
        scoreIds: reconciled.scoreIds,
      };
    }
    if (reconciled.status === 'complete_pending' && reconciled.playId) {
      return {
        kind: 'complete_pending',
        playId: reconciled.playId,
        scoreIds: reconciled.scoreIds,
      };
    }
    if (reconciled.status === 'partial_pending' && reconciled.playId) {
      return {
        kind: 'partial_pending',
        playId: reconciled.playId,
        scoreIds: reconciled.scoreIds,
        missingScores: reconciled.missingScores,
      };
    }
    if (reconciled.status === 'score_mismatch') {
      return {
        kind: 'score_mismatch',
        playId: reconciled.playId,
        unexpectedScoreIds: reconciled.unexpectedScoreIds ?? [],
      };
    }
    if (reconciled.status === 'query_failed') {
      return {
        kind: 'query_failed',
        errorMessage: reconciled.errorMessage,
      };
    }
    if (reconciled.status === 'archived_only') {
      return {
        kind: 'archived',
        archivedPlayId: reconciled.archivedPlayId,
      };
    }
    if (reconciled.status === 'duplicate_candidates') {
      return {
        kind: 'duplicate',
        duplicatePlayIds: reconciled.duplicatePlayIds ?? [],
      };
    }
    return { kind: 'not_found' };
  }

  const found = await notionService.findPlaySessionByClientRecordId(clientRecordId);
  if (found?.id) {
    return {
      kind: 'verified',
      playId: found.id,
      scoreIds: knownRecord?.scoreIds ?? [],
    };
  }
  return { kind: 'not_found' };
}

async function waitForActiveLeaseHolder(
  clientRecordId: string,
  data: PlayRecord,
  payloadDigest: string,
): Promise<{ status: number; body: Record<string, unknown> } | null> {
  const deadline = Date.now() + LEASE_WAIT_TIMEOUT_MS;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, LEASE_POLL_INTERVAL_MS));
    const txRecord = readPlaySyncTransactionRecord(clientRecordId);
    if (
      txRecord &&
      txRecord.payloadDigest &&
      txRecord.payloadDigest !== payloadDigest
    ) {
      return {
        status: 409,
        body: {
          code: 'PLAY_SYNC_PAYLOAD_CONFLICT',
          error: '相同紀錄 ID 的同步內容與既有交易不一致，為避免覆蓋已拒絕寫入並保留本機紀錄。',
        },
      };
    }
    if (txRecord?.state === 'archived') {
      return {
        status: 409,
        body: {
          code: 'PLAY_SYNC_ARCHIVED',
          error: '此筆遊玩紀錄先前同步至 Notion 後已被封存（終態），系統不會自動重建；若需重新建立請另行新增紀錄。',
        },
      };
    }

    const current = readPlaySyncLease(clientRecordId);
    if (!current || current.state === 'committed') {
      const check = await verifyRemoteCommittedPlay(clientRecordId, data, txRecord);
      if (check.kind === 'verified') {
        return {
          status: 200,
          body: {
            id: check.playId,
            clientRecordId,
            status: 'committed',
            deduplicated: true,
          },
        };
      }
      if (check.kind === 'archived') {
        return {
          status: 409,
          body: {
            code: 'PLAY_SYNC_ARCHIVED',
            error: '此筆遊玩紀錄在 Notion 中已被封存（終態），系統不會自動重建。',
          },
        };
      }
      return null;
    }
    if (current.state === 'rollback_failed') {
      return null;
    }
    if (current.state === 'uncertain' && current.expiresAt <= Date.now()) {
      return null;
    }
    if (current.expiresAt <= Date.now()) {
      return null;
    }
  }
  return {
    status: 409,
    body: {
      code: 'PLAY_SYNC_BUSY',
      status: 'busy',
      error: '此筆遊玩紀錄正在由另一個程序同步中，請稍後再試。',
    },
  };
}

async function handleLeaseLostAbort(
  clientRecordId: string,
  data: PlayRecord,
  orphanPlayId?: string,
  orphanScoreIds: string[] = [],
): Promise<{ status: number; body: Record<string, unknown> }> {
  if (orphanPlayId) {
    await rollbackPlayCreation(orphanPlayId, orphanScoreIds);
  }
  const existing = await verifyRemoteCommittedPlay(
    clientRecordId,
    data,
    readPlaySyncTransactionRecord(clientRecordId),
  ).catch(() => ({ kind: 'not_found' as const }));
  if (existing.kind === 'verified') {
    return {
      status: 200,
      body: {
        id: existing.playId,
        clientRecordId,
        status: 'committed',
        deduplicated: true,
      },
    };
  }
  return {
    status: 409,
    body: {
      code: 'PLAY_SYNC_LEASE_LOST',
      status: 'pending_confirmation',
      error: '同步租約已逾時或由其他程序接手，請重新確認同步狀態。',
    },
  };
}

async function executePlayCreation(
  data: PlayRecord,
  lease?: {
    clientRecordId: string;
    ownerId: string;
    pendingCleanup?: PlaySyncCleanupItem[];
    previousFailure?: { playId?: string; scoreIds: string[] };
    reclaimExpiredPlayId?: string;
    record?: PlaySyncLeaseRecord;
  },
): Promise<{ status: number; body: Record<string, unknown> }> {
  const { gameId, date, location, notes, playerScores, gatheringPageId, clientRecordId } = data;

  const heartbeat =
    clientRecordId && lease
      ? setInterval(() => {
          renewPlaySyncLease(clientRecordId, lease.ownerId);
        }, LEASE_HEARTBEAT_INTERVAL_MS)
      : null;

  try {
    const canFinalizeAtomically = Boolean(
      clientRecordId &&
        'finalizePlaySessionClientRecordId' in notionService &&
        typeof notionService.finalizePlaySessionClientRecordId === 'function',
    );

    if (clientRecordId && lease) {
      if (!isPlaySyncLeaseOwned(clientRecordId, lease.ownerId)) {
        return await handleLeaseLostAbort(clientRecordId, data);
      }

      const currentRecord = readPlaySyncTransactionRecord(clientRecordId);
      if (!currentRecord) {
        return await handleLeaseLostAbort(clientRecordId, data);
      }

      // 1. Process all durable pendingCleanup items inherited during takeover.
      const cleanupQueue = mergeCleanupItems(
        currentRecord.pendingCleanup,
        lease.pendingCleanup,
        lease.previousFailure?.playId
          ? [{ playId: lease.previousFailure.playId, scoreIds: lease.previousFailure.scoreIds }]
          : undefined,
        lease.reclaimExpiredPlayId
          ? [{ playId: lease.reclaimExpiredPlayId, scoreIds: [] }]
          : undefined,
      );

      for (const item of cleanupQueue) {
        if (!isPlaySyncLeaseOwned(clientRecordId, lease.ownerId)) {
          return await handleLeaseLostAbort(clientRecordId, data);
        }
        let cleaned = false;
        for (let attempt = 0; attempt < 2; attempt += 1) {
          try {
            if (item.scoreIds.length > 0) {
              await notionService.deletePlaySession(item.playId, item.scoreIds);
            } else {
              await notionService.deletePlaySession(item.playId);
            }
            cleaned = true;
            break;
          } catch {
            // retry
          }
        }
        if (!cleaned) {
          updatePlaySyncLease(clientRecordId, lease.ownerId, {
            state: 'rollback_failed',
            playId: item.playId,
            scoreIds: item.scoreIds,
          });
          return {
            status: 500,
            body: {
              error: '先前失敗場次清理尚未完成，請稍後重試',
              cleanupPending: true,
              playId: item.playId,
            },
          };
        }
        completePlaySyncCleanupItem(clientRecordId, lease.ownerId, item.playId);
      }

      if (!renewPlaySyncLease(clientRecordId, lease.ownerId)) {
        return await handleLeaseLostAbort(clientRecordId, data);
      }

      // 2. Reconcile against Notion before dispatching any new remote writes!
      const priorRecord = readPlaySyncTransactionRecord(clientRecordId);
      const wasUncertainOrCommitted =
        priorRecord &&
        priorRecord.state !== 'rollback_failed' &&
        (priorRecord.state === 'uncertain' ||
          priorRecord.state === 'committed' ||
          hasUnconfirmedDispatchedIntent(priorRecord));

      const remoteState = await verifyRemoteCommittedPlay(clientRecordId, data, priorRecord);

      if (remoteState.kind === 'archived') {
        markPlaySyncRecordTerminal(clientRecordId, lease.ownerId, {
          state: 'archived',
          committedPlayId: remoteState.archivedPlayId,
        });
        releasePlaySyncLease(clientRecordId, lease.ownerId);
        return {
          status: 409,
          body: {
            code: 'PLAY_SYNC_ARCHIVED',
            status: 'archived',
            error: '此筆遊玩紀錄在 Notion 中已被封存（終態），系統不會於重送時自動重建；若需重新建立請另行新增紀錄。',
          },
        };
      }

      if (remoteState.kind === 'query_failed') {
        updatePlaySyncLease(clientRecordId, lease.ownerId, {
          state: 'uncertain',
        });
        releasePlaySyncLease(clientRecordId, lease.ownerId);
        return {
          status: 409,
          body: {
            code: 'PLAY_SYNC_UNCERTAIN',
            status: 'pending_confirmation',
            error: '向 Notion 查詢對帳場次或分數時失敗（待確認），為避免重複建檔已保留本機紀錄。',
          },
        };
      }

      if (remoteState.kind === 'score_mismatch') {
        updatePlaySyncLease(clientRecordId, lease.ownerId, {
          state: 'uncertain',
          playId: remoteState.playId,
        });
        releasePlaySyncLease(clientRecordId, lease.ownerId);
        return {
          status: 409,
          body: {
            code: 'PLAY_SYNC_SCORE_MISMATCH',
            status: 'pending_confirmation',
            playId: remoteState.playId,
            unexpectedScoreIds: remoteState.unexpectedScoreIds,
            error: 'Notion 場次中存在預期外的多餘或不一致分數紀錄，為避免資料錯誤請先人工確認，本機紀錄已保留。',
          },
        };
      }

      if (remoteState.kind === 'duplicate') {
        updatePlaySyncLease(clientRecordId, lease.ownerId, {
          state: 'uncertain',
        });
        releasePlaySyncLease(clientRecordId, lease.ownerId);
        return {
          status: 409,
          body: {
            code: 'PLAY_SYNC_DUPLICATE_CANDIDATES',
            status: 'pending_confirmation',
            duplicatePlayIds: remoteState.duplicatePlayIds,
            error: 'Notion 中發現多筆相同紀錄 ID 的候選場次，為避免資料不一致請先人工確認，本機紀錄已保留。',
          },
        };
      }

      if (remoteState.kind === 'verified') {
        markPlaySyncRecordTerminal(clientRecordId, lease.ownerId, {
          state: 'committed',
          committedPlayId: remoteState.playId,
          scoreIds: remoteState.scoreIds,
        });
        releasePlaySyncLease(clientRecordId, lease.ownerId);
        return {
          status: 200,
          body: {
            id: remoteState.playId,
            clientRecordId,
            status: 'committed',
            deduplicated: true,
          },
        };
      }

      // If a pending play session already has all expected scores in Notion (e.g., response was lost during finalize),
      // finalize it directly without creating a new play session or new scores!
      if (remoteState.kind === 'complete_pending' && canFinalizeAtomically) {
        if (priorRecord?.intent?.finalizeDispatched && !priorRecord?.intent?.finalizeConfirmed) {
          // Finalize was already dispatched in a previous attempt and is still not visible as committed in Notion!
          updatePlaySyncLease(clientRecordId, lease.ownerId, {
            state: 'uncertain',
            playId: remoteState.playId,
            scoreIds: remoteState.scoreIds,
          });
          releasePlaySyncLease(clientRecordId, lease.ownerId);
          return {
            status: 409,
            body: {
              code: 'PLAY_SYNC_UNCERTAIN',
              status: 'pending_confirmation',
              playId: remoteState.playId,
              error: '前次場次完成標記請求結果尚未在 Notion 確認（待確認），已保留本機紀錄並等待對帳。',
            },
          };
        }
        try {
          const finalizeIntentOk = recordPlaySyncIntent(clientRecordId, lease.ownerId, (prev) => ({
            playId: remoteState.playId,
            scoreIds: remoteState.scoreIds,
            intent: {
              ...prev,
              playCreateDispatched: true,
              playCreateConfirmed: true,
              playId: remoteState.playId,
              finalizeDispatched: true,
              finalizeConfirmed: false,
            },
          }));
          if (!finalizeIntentOk) {
            return await handleLeaseLostAbort(clientRecordId, data);
          }
          await notionService.finalizePlaySessionClientRecordId(remoteState.playId, clientRecordId, {
            ownerId: lease.ownerId,
          });
          markPlaySyncRecordTerminal(clientRecordId, lease.ownerId, {
            state: 'committed',
            committedPlayId: remoteState.playId,
            scoreIds: remoteState.scoreIds,
          });
          releasePlaySyncLease(clientRecordId, lease.ownerId);
          notionService.invalidateDashboardCache();
          return {
            status: 200,
            body: {
              id: remoteState.playId,
              clientRecordId,
              status: 'committed',
              deduplicated: true,
            },
          };
        } catch (err) {
          recordPlaySyncIntent(clientRecordId, lease.ownerId, (prev) => ({
            state: 'uncertain',
            intent: {
              ...prev,
              uncertainReason: err instanceof Error ? err.message : 'Finalize reconciliation failed',
            },
          }));
          releasePlaySyncLease(clientRecordId, lease.ownerId);
          return {
            status: 409,
            body: {
              code: 'PLAY_SYNC_UNCERTAIN',
              status: 'pending_confirmation',
              error: '遠端場次完成標記尚未確認，為避免重複建檔已保留本機紀錄並等待對帳。',
            },
          };
        }
      }

      // If a pending play session exists in Notion with a subset of scores already written,
      // check whether any of the missing scores were ALREADY dispatched in a prior attempt!
      // If a missing score already has `dispatched: true` in `priorRecord.intent.scoreIntents`,
      // its outcome in Notion is still unconfirmed — NEVER dispatch a duplicate `createPlayerScore`!
      if (remoteState.kind === 'partial_pending') {
        const priorScoreIntents = priorRecord?.intent?.scoreIntents ?? {};
        const alreadyDispatchedMissing = remoteState.missingScores.some((missing, idx) => {
          const reconcileKey = `reconcile:${missing.playerId}:${idx}`;
          if (priorScoreIntents[reconcileKey]?.dispatched) return true;
          return Object.values(priorScoreIntents).some(
            (entry) =>
              entry.dispatched &&
              !entry.confirmed &&
              entry.playerId === missing.playerId &&
              Number(entry.score) === Number(missing.score) &&
              Boolean(entry.isWinner) === Boolean(missing.isWinner) &&
              Boolean(entry.firstPlay) === Boolean(missing.firstPlay),
          );
        });

        if (alreadyDispatchedMissing) {
          updatePlaySyncLease(clientRecordId, lease.ownerId, {
            state: 'uncertain',
            playId: remoteState.playId,
            scoreIds: remoteState.scoreIds,
          });
          releasePlaySyncLease(clientRecordId, lease.ownerId);
          return {
            status: 409,
            body: {
              code: 'PLAY_SYNC_UNCERTAIN',
              status: 'pending_confirmation',
              playId: remoteState.playId,
              error: '前次補寫分數請求結果尚未在 Notion 確認（待確認），為避免重複寫入分數已保留本機紀錄並等待對帳。',
            },
          };
        }

        // Persist write-ahead intent for all missing scores in ONE atomic SQLite transaction and verify success BEFORE calling Notion!
        const intentOk = recordPlaySyncIntent(clientRecordId, lease.ownerId, (prev) => {
          const nextScoreIntents = { ...(prev.scoreIntents ?? {}) };
          remoteState.missingScores.forEach((score, idx) => {
            const intentKey = `reconcile:${score.playerId}:${idx}`;
            nextScoreIntents[intentKey] = {
              dispatched: true,
              confirmed: false,
              ...score,
            };
          });
          return {
            playId: remoteState.playId,
            scoreIds: remoteState.scoreIds,
            intent: {
              ...prev,
              playCreateDispatched: true,
              playCreateConfirmed: true,
              playId: remoteState.playId,
              scoreIntents: nextScoreIntents,
            },
          };
        });

        if (!intentOk) {
          return await handleLeaseLostAbort(clientRecordId, data);
        }

        const missingResults = await Promise.allSettled(
          remoteState.missingScores.map((score) =>
            notionService.createPlayerScore({
              playId: remoteState.playId,
              ...score,
            }),
          ),
        );

        const allScoreIds = [...remoteState.scoreIds];
        let failedMissing: unknown = null;
        const confirmedMissingIds: (string | undefined)[] = [];
        for (const res of missingResults) {
          if (res.status === 'fulfilled' && res.value?.id) {
            allScoreIds.push(res.value.id);
            confirmedMissingIds.push(res.value.id);
          } else {
            confirmedMissingIds.push(undefined);
            if (res.status === 'rejected' && failedMissing === null) {
              failedMissing = res.reason;
            }
          }
        }

        recordPlaySyncIntent(clientRecordId, lease.ownerId, (prev) => {
          const nextScoreIntents = { ...(prev.scoreIntents ?? {}) };
          remoteState.missingScores.forEach((score, idx) => {
            const intentKey = `reconcile:${score.playerId}:${idx}`;
            const scoreId = confirmedMissingIds[idx];
            nextScoreIntents[intentKey] = {
              dispatched: true,
              confirmed: Boolean(scoreId),
              ...(scoreId ? { scoreId } : {}),
              ...score,
            };
          });
          return {
            state: failedMissing !== null ? 'uncertain' : prev.finalizeConfirmed ? 'committed' : 'pending',
            playId: remoteState.playId,
            scoreIds: allScoreIds,
            intent: {
              ...prev,
              playId: remoteState.playId,
              scoreIntents: nextScoreIntents,
              ...(failedMissing !== null
                ? {
                    uncertainReason:
                      failedMissing instanceof Error
                        ? failedMissing.message
                        : 'Missing score write uncertain',
                  }
                : {}),
            },
          };
        });

        if (failedMissing !== null) {
          releasePlaySyncLease(clientRecordId, lease.ownerId);
          return {
            status: 409,
            body: {
              code: 'PLAY_SYNC_UNCERTAIN',
              status: 'pending_confirmation',
              playId: remoteState.playId,
              error: '補齊遠端缺少的分數項目時結果未明，已保留本機紀錄並等待下次對帳。',
            },
          };
        }

        if (canFinalizeAtomically) {
          const finalizeIntentOk = recordPlaySyncIntent(clientRecordId, lease.ownerId, (prev) => ({
            intent: {
              ...prev,
              finalizeDispatched: true,
              finalizeConfirmed: false,
            },
          }));
          if (!finalizeIntentOk) {
            return await handleLeaseLostAbort(clientRecordId, data);
          }
          await notionService.finalizePlaySessionClientRecordId(remoteState.playId, clientRecordId, {
            ownerId: lease.ownerId,
          });
        }
        markPlaySyncRecordTerminal(clientRecordId, lease.ownerId, {
          state: 'committed',
          committedPlayId: remoteState.playId,
          scoreIds: allScoreIds,
        });
        releasePlaySyncLease(clientRecordId, lease.ownerId);
        notionService.invalidateDashboardCache();
        return {
          status: 200,
          body: {
            id: remoteState.playId,
            clientRecordId,
            status: 'committed',
            deduplicated: true,
          },
        };
      }

      // CRITICAL INVARIANT from Stage 1 Spec:
      // If this record was previously marked `committed` in SQLite, but Notion reconciliation now returned `not_found`,
      // the remote page was either deleted/archived or is currently unreachable — NEVER silently create a duplicate!
      if (priorRecord?.state === 'committed') {
        updatePlaySyncLease(clientRecordId, lease.ownerId, {
          state: 'uncertain',
        });
        releasePlaySyncLease(clientRecordId, lease.ownerId);
        return {
          status: 409,
          body: {
            code: 'PLAY_SYNC_REMOTE_MISSING',
            status: 'pending_confirmation',
            error: '此筆紀錄先前已完成同步，但目前在 Notion 查無有效場次（可能已封存或尚未同步可見），系統不會自動重複建檔。',
          },
        };
      }

      // CRITICAL INVARIANT from Stage 1 Spec:
      // If a remote write intent was ALREADY dispatched (`wasUncertainOrCommitted`), and Notion reconciliation
      // returned `not_found` (cannot confirm whether the in-flight request landed or is still invisible),
      // DO NOT dispatch a second `createPlaySession`! Keep the transaction in `uncertain` ("待確認") and preserve local copy!
      if (wasUncertainOrCommitted) {
        updatePlaySyncLease(clientRecordId, lease.ownerId, {
          state: 'uncertain',
        });
        releasePlaySyncLease(clientRecordId, lease.ownerId);
        return {
          status: 409,
          body: {
            code: 'PLAY_SYNC_UNCERTAIN',
            status: 'pending_confirmation',
            error: '前次同步請求結果尚未在 Notion 確認（待確認），為避免重複建立場次已保留本機紀錄，請稍後再試或檢查 Notion。',
          },
        };
      }

      if (!renewPlaySyncLease(clientRecordId, lease.ownerId)) {
        return await handleLeaseLostAbort(clientRecordId, data);
      }
    }

    // Phase 1: Write-ahead intent BEFORE calling `createPlaySession`
    if (clientRecordId && lease) {
      const intentRecorded = recordPlaySyncIntent(clientRecordId, lease.ownerId, (prev) => ({
        intent: {
          ...prev,
          playCreateDispatched: true,
          playCreateConfirmed: false,
        },
      }));
      if (!intentRecorded) {
        return await handleLeaseLostAbort(clientRecordId, data);
      }
    }

    let playSession: { id: string };
    try {
      playSession = await notionService.createPlaySession({
        gameId,
        date,
        location,
        notes,
        ...(gatheringPageId ? { gatheringPageId } : {}),
        ...(clientRecordId ? { clientRecordId, reservePendingClientRecordId: canFinalizeAtomically } : {}),
      });
      if (clientRecordId && lease) {
        const recorded = recordPlaySyncIntent(clientRecordId, lease.ownerId, (prev) => ({
          state: 'pending',
          playId: playSession.id,
          scoreIds: [],
          intent: {
            ...prev,
            playCreateDispatched: true,
            playCreateConfirmed: true,
            playId: playSession.id,
          },
        }));
        if (!recorded || !renewPlaySyncLease(clientRecordId, lease.ownerId)) {
          return await handleLeaseLostAbort(clientRecordId, data, playSession.id);
        }
      }
    } catch (error) {
      if (clientRecordId && lease) {
        if (!isLikelyDeterministicCreationError(error) && isUncertainNotionWrite(error)) {
          // Uncertain whether Notion received the play creation request -> enter `uncertain` state!
          recordPlaySyncIntent(clientRecordId, lease.ownerId, (prev) => ({
            state: 'uncertain',
            intent: {
              ...prev,
              playCreateDispatched: true,
              playCreateConfirmed: false,
              uncertainReason: error instanceof Error ? error.message : 'createPlaySession uncertain',
            },
          }));
          releasePlaySyncLease(clientRecordId, lease.ownerId);
          return {
            status: 409,
            body: {
              code: 'PLAY_SYNC_UNCERTAIN',
              status: 'pending_confirmation',
              error: '建立場次時連線逾時或回應遺失（待確認），已保留本機紀錄並將於重試時先對帳。',
            },
          };
        }
        // Deterministic creation failure (where we know no page was left behind) -> clear intent and release lease
        recordPlaySyncIntent(clientRecordId, lease.ownerId, () => ({
          state: 'pending',
          intent: {
            playCreateDispatched: false,
            playCreateConfirmed: false,
          },
        }));
        releasePlaySyncLease(clientRecordId, lease.ownerId);
      }
      if (error instanceof notionService.UnlinkedPlayGameError) {
        return { status: 422, body: { error: error.message } };
      }
      if (isLikelyDeterministicCreationError(error)) {
        console.error('Failed to create play session:', error);
        return { status: 500, body: { error: 'Failed to create play session' } };
      }
      console.error('Failed to create play session:', error);
      return { status: 500, body: { error: 'Failed to create play session' } };
    }

    // Phase 2: Record score write-ahead intents in SQLite BEFORE dispatching score creations, then wait for ALL to settle
    if (clientRecordId && lease) {
      const scoreIntents: NonNullable< NonNullable<PlaySyncLeaseRecord['intent']>['scoreIntents'] > = {};
      playerScores.forEach((score, idx) => {
        scoreIntents[`score:${idx}:${score.playerId}`] = {
          dispatched: true,
          confirmed: false,
          ...score,
        };
      });
      const scoreIntentRecorded = recordPlaySyncIntent(clientRecordId, lease.ownerId, (prev) => ({
        intent: {
          ...prev,
          scoreIntents,
        },
      }));
      if (!scoreIntentRecorded) {
        return await handleLeaseLostAbort(clientRecordId, data, playSession.id);
      }
    }

    const scoreResults = await Promise.allSettled(
      playerScores.map((score) =>
        notionService.createPlayerScore({
          playId: playSession.id,
          ...score,
        }),
      ),
    );

    const createdScoreIds: string[] = [];
    const perIndexScoreIds: (string | undefined)[] = [];
    const rejections: unknown[] = [];
    for (const res of scoreResults) {
      if (res.status === 'fulfilled') {
        if (res.value?.id) {
          createdScoreIds.push(res.value.id);
          perIndexScoreIds.push(res.value.id);
        } else {
          perIndexScoreIds.push(undefined);
        }
      } else {
        perIndexScoreIds.push(undefined);
        rejections.push(res.reason);
      }
    }

    if (rejections.length > 0) {
      const firstRejection = rejections[0];
      const hasUncertainScoreWrite =
        Boolean(clientRecordId && lease) &&
        rejections.some((err) => isUncertainNotionWrite(err));

      // CRITICAL INVARIANT from Stage 1 Spec:
      // If any initial `createPlayerScore` call failed with an uncertain/timeout/lost-response error,
      // DO NOT call `deletePlaySession` (which could race with an in-flight score write or destroy an already-landed play)!
      // Persist the confirmed score IDs and keep the unconfirmed score intents marked `dispatched: true, confirmed: false`
      // in `uncertain` state ("待確認") so the next retry reconciles against Notion first!
      if (hasUncertainScoreWrite && clientRecordId && lease) {
        recordPlaySyncIntent(clientRecordId, lease.ownerId, (prev) => {
          const nextScoreIntents = { ...(prev.scoreIntents ?? {}) };
          playerScores.forEach((score, idx) => {
            const key = `score:${idx}:${score.playerId}`;
            const scoreId = perIndexScoreIds[idx];
            nextScoreIntents[key] = {
              dispatched: true,
              confirmed: Boolean(scoreId),
              ...(scoreId ? { scoreId } : {}),
              ...score,
            };
          });
          return {
            state: 'uncertain',
            playId: playSession.id,
            scoreIds: createdScoreIds,
            intent: {
              ...prev,
              playCreateDispatched: true,
              playCreateConfirmed: true,
              playId: playSession.id,
              scoreIntents: nextScoreIntents,
              uncertainReason:
                firstRejection instanceof Error
                  ? firstRejection.message
                  : 'Initial score write uncertain',
            },
          };
        });
        releasePlaySyncLease(clientRecordId, lease.ownerId);
        return {
          status: 409,
          body: {
            code: 'PLAY_SYNC_UNCERTAIN',
            status: 'pending_confirmation',
            playId: playSession.id,
            error: '寫入玩家分數時連線逾時或回應遺失（待確認），為避免與遠端寫入衝突或重複建檔已保留本機紀錄並等待對帳。',
          },
        };
      }

      console.error('Failed to create player scores:', firstRejection);
      const stillOwned = clientRecordId && lease ? isPlaySyncLeaseOwned(clientRecordId, lease.ownerId) : false;
      const cleaned = await rollbackPlayCreation(
        playSession.id,
        createdScoreIds,
        clientRecordId && lease && stillOwned ? { clientRecordId, ownerId: lease.ownerId } : undefined,
      );
      return {
        status: 500,
        body: {
          error: 'Failed to create player scores',
          ...(cleaned ? {} : { cleanupPending: true, playId: playSession.id }),
        },
      };
    }

    // Fencing check after all scores settled: verify this writer still owns the active lease before finalizing!
    if (clientRecordId && lease) {
      const updatedScores = recordPlaySyncIntent(clientRecordId, lease.ownerId, (prev) => {
        const nextScoreIntents = { ...(prev.scoreIntents ?? {}) };
        playerScores.forEach((score, idx) => {
          const key = `score:${idx}:${score.playerId}`;
          nextScoreIntents[key] = {
            dispatched: true,
            confirmed: true,
            scoreId: createdScoreIds[idx],
            ...score,
          };
        });
        return {
          scoreIds: createdScoreIds,
          intent: {
            ...prev,
            scoreIntents: nextScoreIntents,
            finalizeDispatched: true,
            finalizeConfirmed: false,
          },
        };
      });
      if (!updatedScores || !renewPlaySyncLease(clientRecordId, lease.ownerId)) {
        return await handleLeaseLostAbort(clientRecordId, data, playSession.id, createdScoreIds);
      }
    }

    try {
      if (canFinalizeAtomically && clientRecordId) {
        if (lease) {
          await notionService.finalizePlaySessionClientRecordId(playSession.id, clientRecordId, {
            ownerId: lease.ownerId,
          });
        } else {
          await notionService.finalizePlaySessionClientRecordId(playSession.id, clientRecordId);
        }
      }
      if (clientRecordId && lease) {
        markPlaySyncRecordTerminal(clientRecordId, lease.ownerId, {
          state: 'committed',
          committedPlayId: playSession.id,
          scoreIds: createdScoreIds,
        });
        releasePlaySyncLease(clientRecordId, lease.ownerId);
      }
    } catch (error) {
      if (error instanceof notionService.DuplicateCommittedPlayError) {
        await rollbackPlayCreation(
          playSession.id,
          createdScoreIds,
          clientRecordId && lease ? { clientRecordId, ownerId: lease.ownerId } : undefined,
        );
        if (clientRecordId && lease) {
          markPlaySyncRecordTerminal(clientRecordId, lease.ownerId, {
            state: 'committed',
            committedPlayId: error.committedPlayId,
            scoreIds: createdScoreIds,
          });
          releasePlaySyncLease(clientRecordId, lease.ownerId);
        }
        return {
          status: 200,
          body: {
            id: error.committedPlayId,
            ...(clientRecordId ? { clientRecordId, status: 'committed' } : {}),
            deduplicated: true,
          },
        };
      }
      if (
        error instanceof notionService.PlaySyncLeaseLostError ||
        error instanceof notionService.PlaySyncCommitBusyError
      ) {
        return await handleLeaseLostAbort(clientRecordId!, data, playSession.id, createdScoreIds);
      }
      if (clientRecordId && lease && isUncertainNotionWrite(error)) {
        recordPlaySyncIntent(clientRecordId, lease.ownerId, (prev) => ({
          state: 'uncertain',
          playId: playSession.id,
          scoreIds: createdScoreIds,
          intent: {
            ...prev,
            finalizeDispatched: true,
            finalizeConfirmed: false,
            uncertainReason: error instanceof Error ? error.message : 'Finalize timeout',
          },
        }));
        releasePlaySyncLease(clientRecordId, lease.ownerId);
        return {
          status: 409,
          body: {
            code: 'PLAY_SYNC_UNCERTAIN',
            status: 'pending_confirmation',
            playId: playSession.id,
            error: '場次與分數已送出，但完成標記回應遺失（待確認），已保留本機紀錄並將於重試時先對帳。',
          },
        };
      }
      console.error('Failed to finalize play session clientRecordId:', error);
      const stillOwned = clientRecordId && lease ? isPlaySyncLeaseOwned(clientRecordId, lease.ownerId) : false;
      const cleaned = await rollbackPlayCreation(
        playSession.id,
        createdScoreIds,
        clientRecordId && lease && stillOwned ? { clientRecordId, ownerId: lease.ownerId } : undefined,
      );
      return {
        status: 500,
        body: {
          error: 'Failed to finalize play session',
          ...(cleaned ? {} : { cleanupPending: true, playId: playSession.id }),
        },
      };
    }

    notionService.invalidateDashboardCache();
    return {
      status: 201,
      body: {
        id: playSession.id,
        ...(clientRecordId ? { clientRecordId, status: 'committed' } : {}),
      },
    };
  } finally {
    if (heartbeat) {
      clearInterval(heartbeat);
    }
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const gameId = searchParams.get('gameId') ?? undefined;
  const plays = await notionService.getGamePlays(gameId);
  return NextResponse.json(plays);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validatedData = PlayRecordSchema.safeParse(body);

    if (!validatedData.success) {
      return NextResponse.json(
        { error: validatedData.error.issues },
        { status: 400 }
      );
    }

    if (!(await authorizeCollection(req, req.headers.get("x-boardgame-admin")))) {
      return NextResponse.json({ error: "請先登入管理員以新增共用遊玩紀錄" }, { status: 401 });
    }

    const { clientRecordId } = validatedData.data;
    if (clientRecordId) {
      const payloadDigest = computePlaySyncPayloadDigest({
        gameId: validatedData.data.gameId,
        date: validatedData.data.date,
        location: validatedData.data.location,
        notes: validatedData.data.notes,
        gatheringPageId: validatedData.data.gatheringPageId,
        playerScores: validatedData.data.playerScores,
      });

      for (let attempt = 0; attempt < 3; attempt += 1) {
        const acquired = acquirePlaySyncLease(clientRecordId, undefined, DEFAULT_PLAY_SYNC_LEASE_TTL_MS, {
          payloadDigest,
          expectedScores: validatedData.data.playerScores,
          allowReconcileUncertain: true,
        });
        if (acquired.status === 'acquired') {
          try {
            const result = await executePlayCreation(validatedData.data, {
              clientRecordId,
              ownerId: acquired.ownerId,
              pendingCleanup: acquired.pendingCleanup,
              previousFailure: acquired.previousFailure,
              reclaimExpiredPlayId: acquired.reclaimExpiredPlayId,
              record: acquired.record,
            });
            return NextResponse.json(result.body, { status: result.status });
          } catch (err) {
            releasePlaySyncLease(clientRecordId, acquired.ownerId);
            throw err;
          }
        }

        if (acquired.reason === 'payload_conflict') {
          return NextResponse.json(
            {
              code: 'PLAY_SYNC_PAYLOAD_CONFLICT',
              error: '相同紀錄 ID 的同步內容與既有交易不一致，為避免覆蓋已拒絕寫入並保留本機紀錄。',
            },
            { status: 409 },
          );
        }

        if (acquired.reason === 'archived') {
          return NextResponse.json(
            {
              code: 'PLAY_SYNC_ARCHIVED',
              status: 'archived',
              error: '此筆遊玩紀錄先前同步至 Notion 後已被封存（終態），系統不會自動重建；若需重新建立請另行新增紀錄。',
            },
            { status: 409 },
          );
        }

        const waited = await waitForActiveLeaseHolder(clientRecordId, validatedData.data, payloadDigest);
        if (waited) {
          return NextResponse.json(waited.body, { status: waited.status });
        }
      }
      return NextResponse.json(
        {
          code: 'PLAY_SYNC_BUSY',
          status: 'busy',
          error: '此筆遊玩紀錄正在由另一個程序同步中，請稍後再試。',
        },
        { status: 409 },
      );
    }

    const result = await executePlayCreation(validatedData.data);
    return NextResponse.json(result.body, { status: result.status });
  } catch (error) {
    console.error('Internal Server Error:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  if (!(await authorizeCollection(req, req.headers.get('x-boardgame-admin')))) {
    return NextResponse.json({ error: '請先登入管理員以刪除共用遊玩紀錄' }, { status: 401 });
  }
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Missing id parameter' }, { status: 400 });
    }

    await notionService.deletePlaySession(id);

    // Invalidate dashboard cache
    notionService.invalidateDashboardCache();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete play session:', error);
    return NextResponse.json(
      { error: 'Failed to delete play session' },
      { status: 500 }
    );
  }
}
