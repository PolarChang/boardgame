"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PlayLogDetails, { WaxSeal } from "@/components/PlayLogDetails";
import PlayerPlayHistory from "@/components/PlayerPlayHistory";
import { buildPlayerHistory } from "@/lib/player-play-history";
import type { PlayLog, PlayLogPlayer } from "@/lib/types";
import { getCollectionAdmin } from "@/lib/collection-admin";
import AddPlayLogModal, { type PlayLogPrefill } from "@/components/AddPlayLogModal";
import AdminLoginDialog from "@/components/AdminLoginDialog";
import { deletePlayLog, parsePlayLogs, readPlayLogs } from "@/lib/playlog-storage";
import {
  clearPendingMarker,
  persistPendingMarker,
  readSyncMarkers,
  withCrossTabSyncLock,
  type ExpectedSyncScore,
  type SyncMarkerMap,
} from "@/lib/play-sync-state";

// Helper to get winner name(s) from a play log
function getWinners(log: PlayLog): PlayLogPlayer[] {
  return log.players.filter((p) => p.isWinner);
}

/** Format a player's score for display – respects multi-score fields */
function formatPlayerScore(player: PlayLogPlayer): string {
  if (player.scores && player.scores.length > 0) {
    return player.scores.map((s) => `${s.label}:${s.value}`).join(" / ");
  }
  return String(player.score);
}

// Player stats aggregation
interface PlayerStats {
  name: string;
  totalPlays: number;
  totalWins: number;
  totalScore: number;
}


export interface DashboardClientProps {
  initialLogs?: PlayLog[] | null;
}

export default function DashboardClient({ initialLogs = null }: DashboardClientProps) {
  const [remoteLogs, setRemoteLogs] = useState<PlayLog[]>(initialLogs ?? []);
  const [localLogs, setLocalLogs] = useState<PlayLog[]>([]);
  const [localError, setLocalError] = useState("");
  const [historyMode, setHistoryMode] = useState<"plays" | "players">("plays");
  const [selectedPlayer, setSelectedPlayer] = useState("");
  const [query, setQuery] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [playLogPrefill, setPlayLogPrefill] = useState<PlayLogPrefill | undefined>(undefined);
  const [dataReady, setDataReady] = useState(initialLogs !== null);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState("");
  const { playLogs, localIds } = useMemo(() => {
    const remoteIds = new Set(remoteLogs.flatMap(log => log.clientRecordId ? [log.id, log.clientRecordId] : [log.id]));
    const unsynced = localLogs.filter(log => !remoteIds.has(log.id));
    return {
      playLogs: [...remoteLogs, ...unsynced].sort((a, b) => b.date.localeCompare(a.date)),
      localIds: new Set(unsynced.map(log => log.id)),
    };
  }, [remoteLogs, localLogs]);
  const playerHistory = useMemo(() => buildPlayerHistory(playLogs), [playLogs]);
  function openPlayer(log: PlayLog, index: number) {
    setSelectedPlayer(playerHistory.keysByLog.get(log.id)?.[index] ?? "");
    setHistoryMode("players");
    setExpandedLogId(null);
  }

  const term = query.trim().toLocaleLowerCase();
  const visibleLogs = playLogs.filter(log => [log.gameName, log.location || "", ...log.players.map(player => player.name)].some(value => value.toLocaleLowerCase().includes(term)));
  const loadLocal = useCallback(() => {
    try { setLocalLogs(readPlayLogs()); setLocalError(""); }
    catch { setLocalError("無法讀取本機紀錄，原資料已保留。請確認瀏覽器儲存設定，或先備份後檢查資料。"); }
    try { setSyncMarkers(readSyncMarkers()); }
    catch { /* Strict reads inside sync handler will block writes if storage is corrupted. */ }
  }, []);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("prefillPlay") === "1") {
      const players = (params.get("players") || "").split(",").map(s => s.trim()).filter(Boolean);
      setPlayLogPrefill({
        gameName: params.get("game") || "",
        date: params.get("date") || "",
        location: params.get("location") || "",
        players,
      });
      setShowAddModal(true);
      const url = new URL(window.location.href);
      for (const key of ["prefillPlay", "game", "date", "location", "players"]) url.searchParams.delete(key);
      window.history.replaceState(window.history.state, "", url);
    }
    const restore = () => setQuery(new URLSearchParams(window.location.search).get("q") || "");
    restore(); loadLocal();
    window.addEventListener("popstate", restore); window.addEventListener("storage", loadLocal);
    return () => { window.removeEventListener("popstate", restore); window.removeEventListener("storage", loadLocal); };
  }, [loadLocal]);
  function search(value: string) {
    setQuery(value); setExpandedLogId(null);
    const url = new URL(window.location.href);
    if (value) url.searchParams.set("q", value); else url.searchParams.delete("q");
    window.history.replaceState(window.history.state, "", url);
  }

  const [isAdmin, setIsAdmin] = useState(false);
  const [showAdminDialog, setShowAdminDialog] = useState(false);
  const [syncingLogId, setSyncingLogId] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<{ id: string; message: string } | null>(null);
  const [syncMarkers, setSyncMarkers] = useState<SyncMarkerMap>({});
  const syncInFlightRef = useRef(false);
  const adminWaiter = useRef<((authenticated: boolean) => void) | null>(null);
  useEffect(() => {
    let version = 0;
    function syncAdmin() {
      const current = ++version;
      void getCollectionAdmin()
        .then(value => { if (current === version) setIsAdmin(value); })
        .catch(() => { if (current === version) setIsAdmin(false); });
    }
    function onVisibility() {
      if (document.visibilityState === "visible") syncAdmin();
    }
    syncAdmin();
    window.addEventListener("focus", syncAdmin);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      version++;
      window.removeEventListener("focus", syncAdmin);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  // Player management state
  const [showPlayerManager, setShowPlayerManager] = useState(false);
  const [playerList, setPlayerList] = useState<string[]>([]);
  const [newPlayerName, setNewPlayerName] = useState("");
  const [playerActionError, setPlayerActionError] = useState("");

  // Refresh player list from Notion API
  const refreshPlayerList = useCallback(async () => {
    try {
      const res = await fetch("/api/players");
      if (res.ok) {
        const data = await res.json() as { id: string; name: string }[];
        setPlayerList(data.map((p) => p.name));
      }
    } catch (err) {
      console.error("Failed to fetch players:", err);
    }
  }, []);

  // Load players on mount
  useEffect(() => {
    refreshPlayerList();
  }, [refreshPlayerList]);

  const ensureAdmin = useCallback(async () => {
    if (isAdmin) return true;
    return new Promise<boolean>((resolve) => {
      adminWaiter.current = resolve;
      setShowAdminDialog(true);
    });
  }, [isAdmin]);

  // Add a new player to Notion via API
  const handleAddPlayer = async () => {
    const name = newPlayerName.trim();
    if (!name) {
      setPlayerActionError("請輸入玩家名稱。");
      return;
    }
    setPlayerActionError("");
    if (!(await ensureAdmin())) return;

    try {
      const res = await fetch("/api/players", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (res.ok) {
        setNewPlayerName("");
        await refreshPlayerList();
      } else {
        setPlayerActionError("新增玩家失敗，請確認管理員權限。");
      }
    } catch {
      setPlayerActionError("新增玩家失敗，請檢查網路連線。");
    }
  };

  // Delete a player from Notion via API
  const handleDeletePlayer = async (name: string) => {
    if (!window.confirm(`確定從玩家庫移除「${name}」？`)) return;
    setPlayerActionError("");
    if (!(await ensureAdmin())) return;

    try {
      // First get the player ID
      const listRes = await fetch("/api/players");
      if (!listRes.ok) return;
      const players = await listRes.json() as { id: string; name: string }[];
      const target = players.find((p) => p.name === name);
      if (!target) return;

      const res = await fetch("/api/players", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerId: target.id }),
      });
      if (res.ok) {
        await refreshPlayerList();
      } else {
        setPlayerActionError("移除玩家失敗，請確認管理員權限。");
      }
    } catch {
      setPlayerActionError("移除玩家失敗，請檢查網路連線。");
    }
  };

  // Fetch play logs from Notion API
  useEffect(() => {
    if (loadAttempt === 0 && initialLogs !== null) return;
    const controller = new AbortController();
    setError(null); setDataReady(false);
    async function fetchLogs() {
      try {
        const res = await fetch('/api/dashboard/plays', { signal: controller.signal });
        if (!res.ok) throw new Error('API responded with ' + res.status);
        const data = await res.json();
        if (!controller.signal.aborted) setRemoteLogs(parsePlayLogs(data));
      } catch (err) {
        if (!controller.signal.aborted) setError('無法載入 Notion 遊玩紀錄。請檢查連線後重試；本機紀錄仍可查看。');
      } finally {
        if (!controller.signal.aborted) setDataReady(true);
      }
    }
    fetchLogs();
    return () => controller.abort();
  }, [initialLogs, loadAttempt]);

  const refreshLogs = async () => {
    loadLocal();
    try {
      const res = await fetch('/api/dashboard/plays');
      if (res.ok) {
        const data = await res.json();
        setRemoteLogs(parsePlayLogs(data)); setError(null);
      } else {
        setError("紀錄已保留，但無法重新讀取 Notion。請稍後重試。");
      }
    } catch {
      setError("紀錄已保留，但無法重新讀取 Notion。請稍後重試。");
    }
  };

  // Aggregate player statistics
  const playerStats = useMemo(() => {
    const statsMap = new Map<string, PlayerStats>();
    for (const log of playLogs) {
      for (const player of log.players) {
        const existing = statsMap.get(player.name) || {
          name: player.name,
          totalPlays: 0,
          totalWins: 0,
          totalScore: 0,
        };
        existing.totalPlays += 1;
        existing.totalScore += player.score;
        if (player.isWinner) existing.totalWins += 1;
        statsMap.set(player.name, existing);
      }
    }
    return Array.from(statsMap.values()).sort(
      (a, b) => b.totalWins - a.totalWins || b.totalScore - a.totalScore
    );
  }, [playLogs]);

  // Overall stats
  const totalPlays = playLogs.length;
  const totalPlayers = playerStats.length;
  const avgScore =
    totalPlays > 0
      ? Math.round(
          playLogs.reduce(
            (sum, log) => {
              if (log.players.length === 0) return sum;
              return sum + log.players.reduce((s, p) => s + p.score, 0) / log.players.length;
            },
            0
          ) / totalPlays
        )
      : 0;

  // Most played game
  const gamePlayCount = useMemo(() => {
    const map = new Map<string, { name: string; count: number }>();
    for (const log of playLogs) {
      const existing = map.get(log.gameName) || {
        name: log.gameName,
        count: 0,
      };
      existing.count += 1;
      map.set(log.gameName, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [playLogs]);

  const handleSessionExpired = useCallback((logId: string) => {
    setIsAdmin(false);
    setSyncError({
      id: logId,
      message: "管理登入已失效，請重新登入後再手動點擊「同步至 Notion」重試；本機紀錄已保留，不會自動重送。",
    });
    // Prompt re-login without attaching a waiter so login never auto-retries the write.
    adminWaiter.current = null;
    setShowAdminDialog(true);
  }, []);

  const resolveExpectedScoresReadOnly = async (
    log: PlayLog
  ): Promise<{ gameId: string; expectedScores: ExpectedSyncScore[] } | { handled: true }> => {
    const gamesRes = await fetch("/api/games", { cache: "no-store" });
    if (gamesRes.status === 401) {
      handleSessionExpired(log.id);
      return { handled: true };
    }
    if (!gamesRes.ok) throw new Error("無法讀取 Notion 遊戲清單，本機紀錄已保留。");
    const games = (await gamesRes.json()) as { pageId: string; name: string; chineseName?: string }[];
    const targetKey = log.gameName.trim().toLowerCase();
    let matchedGame = games.find((g) => g.pageId === log.gameId);
    if (!matchedGame) {
      const nameMatches = games.filter(
        (g) =>
          g.name.trim().toLowerCase() === targetKey ||
          (g.chineseName ?? "").trim().toLowerCase() === targetKey
      );
      if (nameMatches.length > 1) {
        throw new Error(`Notion 遊戲庫中有多款同名遊戲「${log.gameName}」，無法自動對應唯一項目，本機紀錄已保留。`);
      }
      matchedGame = nameMatches[0];
    }
    if (!matchedGame) {
      throw new Error(`在 Notion 遊戲庫找不到「${log.gameName}」，本機紀錄已保留。`);
    }

    const playersRes = await fetch("/api/players", { cache: "no-store" });
    if (playersRes.status === 401) {
      handleSessionExpired(log.id);
      return { handled: true };
    }
    if (!playersRes.ok) throw new Error("無法讀取 Notion 玩家清單，本機紀錄已保留。");
    const notionPlayers = (await playersRes.json()) as { id: string; name: string }[];
    const playerMap = new Map(notionPlayers.map((p) => [p.name.trim().toLowerCase(), p.id]));

    const expectedScores = log.players.map((p) => {
      const playerId = playerMap.get(p.name.trim().toLowerCase());
      if (!playerId) {
        throw new Error(`無法對應玩家「${p.name}」的 Notion ID，缺少完整預期欄位，已保留本機紀錄。`);
      }
      const totalScore = p.scores && p.scores.length > 0
        ? p.scores.reduce((sum, s) => sum + s.value, 0)
        : p.score;
      return {
        playerId,
        score: totalScore,
        isWinner: p.isWinner,
        firstPlay: false,
      };
    });

    if (expectedScores.length === 0) {
      throw new Error("此筆本機紀錄缺少完整玩家與分數資料，已保留本機紀錄。");
    }

    return { gameId: matchedGame.pageId, expectedScores };
  };

  const verifyPlayByReadback = async (
    log: PlayLog,
    expectedGameId: string,
    expectedScores: ExpectedSyncScore[],
    successPrefix: string
  ) => {
    if (!expectedGameId || expectedScores.length === 0) {
      throw new Error("缺少完整的預期核對資料（遊戲或玩家分數），已保留本機紀錄。");
    }

    const res = await fetch("/api/plays/reconcile", {
      method: "POST",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientRecordId: log.id,
        gameId: expectedGameId,
        date: log.date,
        expectedScores,
      }),
    });
    if (res.status === 401) {
      handleSessionExpired(log.id);
      return;
    }
    const data = (await res.json().catch(() => null)) as
      | { status?: string; id?: string | null; clientRecordId?: string; error?: string }
      | null;

    if (
      res.ok &&
      data?.status === "complete_committed" &&
      data.clientRecordId === log.id &&
      typeof data.id === "string" &&
      data.id.trim()
    ) {
      deletePlayLog(log.id);
      setSyncMarkers(clearPendingMarker(log.id));
      loadLocal();
      setSavedNotice(`${successPrefix}「${log.gameName}」在 Notion 的唯一完整紀錄，並移除本機暫存。`);
      await refreshLogs();
      return;
    }

    if (data?.status === "not_found") {
      throw new Error("Notion 目前尚未查到對應場次（可能延遲可見或未寫入），為避免重複建立已保留本機紀錄並維持待確認；請稍後再純查詢核對。");
    }
    if (data?.status === "partial_pending") {
      throw new Error("Notion 已有此場次但分數尚未齊全（待確認），已保留本機紀錄且不會重複建立。");
    }
    if (data?.status === "score_mismatch") {
      throw new Error("Notion 已有此場次但分數內容不一致（待確認），已保留本機紀錄且不會覆寫。");
    }
    if (data?.status === "field_mismatch") {
      throw new Error(data.error || "Notion 場次的遊戲或日期與本機紀錄不一致（待確認），已保留本機紀錄。");
    }
    if (data?.status === "duplicate_candidates" || data?.status === "duplicate") {
      throw new Error("Notion 查到多筆相同同步識別（待確認），已保留本機紀錄並停止自動動作。");
    }
    if (data?.status === "archived_only" || data?.status === "archived") {
      throw new Error("Notion 對應場次已封存（待確認），已保留本機紀錄。");
    }
    if (data?.status === "missing_expected_data") {
      throw new Error(data.error || "缺少必要的核對欄位，已保留本機紀錄。");
    }
    throw new Error(
      typeof data?.error === "string"
        ? data.error
        : "無法完成 Notion 純查詢核對（待確認），已保留本機紀錄且不會重複送出。"
    );
  };

  const reconcilePendingLog = async (log: PlayLog, marker?: { gameId: string; expectedScores?: ExpectedSyncScore[] }) => {
    let expectedGameId = marker?.gameId || "";
    let expectedScores = marker?.expectedScores;

    if (!expectedGameId || !expectedScores || expectedScores.length === 0) {
      const resolved = await resolveExpectedScoresReadOnly(log);
      if ("handled" in resolved) return;
      expectedGameId = expectedGameId || resolved.gameId;
      expectedScores = expectedScores?.length ? expectedScores : resolved.expectedScores;
    }

    await verifyPlayByReadback(log, expectedGameId, expectedScores, "已核對");
  };

  const handleReadOnlyQuery = async (log: PlayLog) => {
    if (syncInFlightRef.current || syncingLogId) return;
    setSyncError(null);
    setLocalError("");
    setSavedNotice("");
    if (!(await ensureAdmin())) return;
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    setSyncingLogId(log.id);
    try {
      const marker = readSyncMarkers()[log.id];
      await reconcilePendingLog(log, marker);
    } catch (err) {
      setSyncError({ id: log.id, message: err instanceof Error ? err.message : "純查詢失敗，本機紀錄已保留。" });
    } finally {
      syncInFlightRef.current = false;
      setSyncingLogId(null);
    }
  };

  const handleSyncLocalLog = async (log: PlayLog) => {
    if (syncInFlightRef.current || syncingLogId) return;
    setSyncError(null);
    setLocalError("");
    setSavedNotice("");
    if (!(await ensureAdmin())) return;
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    setSyncingLogId(log.id);
    try {
      const lockOutcome = await withCrossTabSyncLock(log.id, async () => {
        let freshMarkers: SyncMarkerMap;
        try {
          freshMarkers = readSyncMarkers();
        } catch {
          throw new Error("無法讀取本機待確認標記，為避免重複寫入已停止，原紀錄已保留。");
        }
        setSyncMarkers(freshMarkers);

        // If a prior attempt may have written, ONLY perform pure read-only reconciliation.
        if (freshMarkers[log.id]?.state === "pending_confirmation") {
          await reconcilePendingLog(log, freshMarkers[log.id]);
          return;
        }

        if (log.endgamePhotoUrl) {
          throw new Error("此筆本機紀錄包含終局盤面照片，Notion 尚未支援儲存本機照片，為避免遺失已保留本機紀錄。");
        }

        const gamesRes = await fetch("/api/games");
        if (gamesRes.status === 401) {
          handleSessionExpired(log.id);
          return;
        }
        if (!gamesRes.ok) throw new Error("無法讀取 Notion 遊戲清單，本機紀錄已保留。");
        const games = (await gamesRes.json()) as { pageId: string; name: string; chineseName?: string }[];
        const targetKey = log.gameName.trim().toLowerCase();
        let matchedGame = games.find((g) => g.pageId === log.gameId);
        if (!matchedGame) {
          const nameMatches = games.filter(
            (g) =>
              g.name.trim().toLowerCase() === targetKey ||
              (g.chineseName ?? "").trim().toLowerCase() === targetKey
          );
          if (nameMatches.length > 1) {
            throw new Error(`Notion 遊戲庫中有多款同名遊戲「${log.gameName}」，無法自動對應唯一項目，本機紀錄已保留。`);
          }
          matchedGame = nameMatches[0];
        }
        if (!matchedGame) {
          throw new Error(`在 Notion 遊戲庫找不到「${log.gameName}」，本機紀錄已保留。`);
        }

        const playerNames = log.players.map((p) => p.name.trim()).filter(Boolean);
        if (playerNames.length === 0) {
          throw new Error("此筆本機紀錄沒有有效玩家名稱，本機紀錄已保留。");
        }

        // Persist durable pending marker BEFORE the first potentially-writing request.
        // If persisting or read-back fails, abort immediately without sending any POST.
        try {
          setSyncMarkers(
            persistPendingMarker({
              clientRecordId: log.id,
              state: "pending_confirmation",
              gameId: matchedGame.pageId,
              date: log.date,
              updatedAt: new Date().toISOString(),
              reason: "awaiting_write_confirmation",
            })
          );
        } catch {
          throw new Error("無法在本機持久寫入「待確認」標記，為避免重複寫入已中止送出；原紀錄已保留。");
        }

        const batchRes = await fetch("/api/players/batch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ names: playerNames }),
        });
        if (batchRes.status === 401) {
          setSyncMarkers(clearPendingMarker(log.id));
          handleSessionExpired(log.id);
          return;
        }
        if (!batchRes.ok) {
          const batchData = await batchRes.json().catch(() => null);
          const batchMsg =
            typeof batchData?.error === "string"
              ? batchData.error
              : "建立或確認 Notion 玩家時結果未明（待確認），本機紀錄已保留；下次點擊僅會純查詢核對。";
          throw new Error(batchMsg);
        }

        const playersRes = await fetch("/api/players");
        if (playersRes.status === 401) {
          handleSessionExpired(log.id);
          return;
        }
        if (!playersRes.ok) throw new Error("無法讀取 Notion 玩家清單，已維持待確認並保留本機紀錄。");
        const notionPlayers = (await playersRes.json()) as { id: string; name: string }[];
        const playerMap = new Map(notionPlayers.map((p) => [p.name.trim().toLowerCase(), p.id]));

        const playerScores = log.players.map((p) => {
          const playerId = playerMap.get(p.name.trim().toLowerCase());
          if (!playerId) {
            throw new Error(`無法對應玩家「${p.name}」的 Notion ID，已維持待確認並保留本機紀錄。`);
          }
          const totalScore = p.scores && p.scores.length > 0
            ? p.scores.reduce((sum, s) => sum + s.value, 0)
            : p.score;
          return {
            playerId,
            score: totalScore,
            isWinner: p.isWinner,
            firstPlay: false,
          };
        });

        const extraNoteLines: string[] = [];
        if (log.durationMinutes > 0) {
          extraNoteLines.push(`遊玩時長：${log.durationMinutes} 分鐘`);
        }
        if (log.victoryCondition) {
          extraNoteLines.push(`勝利方式：${log.victoryCondition}`);
        }
        for (const p of log.players) {
          const playerDetails: string[] = [];
          if (p.factionOrColor) playerDetails.push(`陣營/顏色：${p.factionOrColor}`);
          if (p.victoryCondition) playerDetails.push(`勝利條件：${p.victoryCondition}`);
          if (p.scores && p.scores.length > 0) {
            playerDetails.push(`計分明細：${p.scores.map((s) => `${s.label}:${s.value}`).join(" / ")}`);
          }
          if (playerDetails.length > 0) {
            extraNoteLines.push(`${p.name}（${playerDetails.join("；")}）`);
          }
        }
        if (log.nextSessionReminder) {
          extraNoteLines.push(`下次開桌提醒：${log.nextSessionReminder}`);
        }
        const combinedNotes = [log.notes?.trim(), ...extraNoteLines].filter(Boolean).join("\n") || undefined;

        // Snapshot expectedScores into the durable marker BEFORE POST /api/plays so
        // reloads or other tabs can reconcile purely read-only without re-writing.
        try {
          setSyncMarkers(
            persistPendingMarker({
              clientRecordId: log.id,
              state: "pending_confirmation",
              gameId: matchedGame.pageId,
              date: log.date,
              expectedScores: playerScores,
              updatedAt: new Date().toISOString(),
              reason: "awaiting_play_write_confirmation",
            })
          );
        } catch {
          throw new Error("無法在本機持久更新「待確認」預期欄位，已中止送出；原紀錄已保留。");
        }

        const playRes = await fetch("/api/plays", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientRecordId: log.id,
            gameId: matchedGame.pageId,
            date: log.date,
            location: log.location?.trim() || "本機同步",
            notes: combinedNotes,
            playerScores,
          }),
        });

        const playData = await playRes.json().catch(() => null);
        if (playRes.status === 401) {
          setSyncMarkers(clearPendingMarker(log.id));
          handleSessionExpired(log.id);
          return;
        }
        if (!playRes.ok) {
          const message =
            typeof playData?.error === "string"
              ? playData.error
              : "同步至 Notion 結果未確認（待確認），已保留本機紀錄；下次點擊只會進行純查詢核對。";
          throw new Error(message);
        }

        if (
          !playData ||
          typeof playData.id !== "string" ||
          !playData.id.trim() ||
          playData.clientRecordId !== log.id ||
          playData.status !== "committed"
        ) {
          const message =
            typeof playData?.error === "string"
              ? playData.error
              : "遠端同步狀態尚未確認完成（待確認），為避免遺失已保留本機紀錄；下次點擊只會進行純查詢核對。";
          throw new Error(message);
        }

        // Normal 2xx receipts must pass the SAME full read-back verification before clearing local storage.
        await verifyPlayByReadback(log, matchedGame.pageId, playerScores, "已同步並核對");
      });

      if (!lockOutcome.acquired) {
        setSyncError({
          id: log.id,
          message:
            lockOutcome.reason === "busy"
              ? "另一個分頁正在處理此筆紀錄，請勿重複送出。"
              : "此瀏覽器不支援跨分頁原子同步鎖，為避免重複寫入已停止；本機紀錄已保留。",
        });
      }
    } catch (err) {
      setSyncError({ id: log.id, message: err instanceof Error ? err.message : "同步至 Notion 失敗，本機紀錄已保留。" });
    } finally {
      syncInFlightRef.current = false;
      setSyncingLogId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("確定刪除此筆遊玩紀錄？")) return;
    if (localIds.has(id)) {
      try { deletePlayLog(id); loadLocal(); setExpandedLogId(null); }
      catch { setLocalError("無法移除本機紀錄，原紀錄仍保留，請稍後重試。"); }
      return;
    }
    try {
      const res = await fetch(`/api/plays?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        refreshLogs();
      } else {
        window.alert('刪除失敗，請檢查權限。');
      }
    } catch {
      window.alert('刪除失敗，請檢查網路連線。');
    }
  };

  return (
    <main className="play-history mx-auto w-full max-w-7xl px-4 py-8 sm:px-8 parchment-bg min-h-screen">
      {/* Page Header */}
      <header className="mb-8 flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-wider text-ink">
            遊玩紀錄
          </h1>
          <p className="mt-3 text-sm leading-7 text-ink-light">找回一起玩過的遊戲、分數與當時的筆記。本機新增紀錄不會自動同步到 Notion。</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPlayerManager(!showPlayerManager)}
            className={`btn-euro rounded-lg px-4 py-2.5 text-sm ${
              showPlayerManager ? "bg-brass/20 border-brass" : ""
            }`}
          >
            管理玩家
          </button>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="btn-wax-seal rounded-lg px-5 py-2.5 text-sm"
          >
            新增遊玩紀錄
          </button>
        </div>
      </header>
      {!dataReady && <p role="status" className="my-4">正在載入 Notion 紀錄…</p>}
      {error && <div className="my-4 rounded-lg border border-wax-red/30 p-4"><p role="alert">{error}</p><button className="btn-euro mt-3 min-h-11 rounded-lg px-4" onClick={() => setLoadAttempt(value => value + 1)}>重新載入 Notion 紀錄</button></div>}
      {localError && <p role="alert" className="my-4">{localError}</p>}
      {savedNotice && <p role="status" className="my-4">{savedNotice}</p>}
      <div role="group" aria-label="紀錄檢視" className="mb-5 flex gap-2">
        <button type="button" className="btn-euro min-h-11 rounded-lg px-4 aria-pressed:border-brass aria-pressed:bg-brass/20" aria-pressed={historyMode === "plays"} onClick={() => setHistoryMode("plays")}>依場次</button>
        <button type="button" className="btn-euro min-h-11 rounded-lg px-4 aria-pressed:border-brass aria-pressed:bg-brass/20" aria-pressed={historyMode === "players"} onClick={() => setHistoryMode("players")}>依玩家</button>
      </div>
      {historyMode === "plays" && <section aria-label="查找遊玩紀錄" className="mb-6">
        <label htmlFor="play-search" className="block font-semibold">搜尋遊玩紀錄</label>
        <div className="mt-2 flex items-center gap-3"><input id="play-search" type="search" name="q" autoComplete="off" value={query} onChange={event => search(event.target.value)} placeholder="遊戲、玩家或地點…" className="input-euro min-h-11 min-w-0 flex-1 rounded-lg text-base" />{query && <button className="min-h-11 shrink-0 px-2 text-brass underline" onClick={() => search("")}>清除搜尋</button>}</div>
        <p role="status" className="mt-2 text-sm text-ink-light">{query ? `找到 ${visibleLogs.length} 筆紀錄` : `共 ${playLogs.length} 筆紀錄`}；統計總覽使用全部已載入紀錄</p>
      </section>}

      {/* Summary Cards */}
      <details className="mb-3 rounded-lg border border-grid-line px-4">
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">統計總覽 · {totalPlays} 局</summary>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card-euro rounded-lg p-5">
          <p className="font-heading text-xs font-semibold uppercase tracking-widest text-ink-light">
            總遊玩局數
          </p>
          <p className="mt-2 font-heading text-3xl font-bold text-ink">
            {totalPlays}
          </p>
        </div>
        <div className="card-euro rounded-lg p-5">
          <p className="font-heading text-xs font-semibold uppercase tracking-widest text-ink-light">
            記錄玩家數
          </p>
          <p className="mt-2 font-heading text-3xl font-bold text-ink">
            {totalPlayers}
          </p>
        </div>
        <div className="card-euro rounded-lg p-5">
          <p className="font-heading text-xs font-semibold uppercase tracking-widest text-ink-light">
            平均單局分數
          </p>
          <p className="mt-2 font-heading text-3xl font-bold text-ink">
            {avgScore}
          </p>
        </div>
        <div className="card-euro rounded-lg p-5">
          <p className="font-heading text-xs font-semibold uppercase tracking-widest text-ink-light">
            最常開的遊戲
          </p>
          <p className="mt-2 font-heading text-lg font-bold text-ink truncate">
            {gamePlayCount[0]?.name ?? "尚無資料"}
          </p>
          <p className="text-xs text-ink-muted">
            {gamePlayCount[0]?.count ?? 0} 局
          </p>
        </div>
      </div>
      </details>

      {/* Player Management Panel (collapsible) */}
      {showPlayerManager && (
        <section className="card-euro rounded-lg p-5 mb-8">
          <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-ink mb-4">
            👤 玩家庫管理
          </h2>

          {/* Add new player */}
          <div className="flex items-center gap-2 mb-4">
            <input
              type="text"
              value={newPlayerName}
              onChange={(e) => setNewPlayerName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAddPlayer();
              }}
              placeholder="輸入新玩家名稱..."
              className="input-euro rounded-lg flex-1 text-sm"
            />
            <button
              type="button"
              onClick={handleAddPlayer}
              className="btn-euro rounded-lg px-4 py-2 text-sm"
            >
              ➕ 新增
            </button>
          </div>

          {/* Player list */}
          <div className="flex flex-wrap gap-2">
            {playerList.length === 0 ? (
              <p className="text-xs text-ink-muted">尚無玩家資料，請先新增玩家。</p>
            ) : (
              playerList.map((name) => (
                <div
                  key={name}
                  className="flex items-center gap-2 bg-parchment border border-grid-line rounded-lg px-3 py-1.5"
                >
                  <span className="text-sm text-ink">{name}</span>
                  <button
                    type="button"
                    onClick={() => handleDeletePlayer(name)}
                    className="text-ink-muted hover:text-wax-red transition-colors"
                    aria-label={`移除 ${name}`}
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-3.5 w-3.5"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                    >
                      <path
                        fillRule="evenodd"
                        d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </button>
                </div>
              ))
            )}
          </div>
          <p className="mt-3 text-xs text-ink-muted">
            新增或移除玩家需管理密碼。
          </p>
          {playerActionError && (
            <p role="alert" className="mt-2 text-xs text-wax-red">
              {playerActionError}
            </p>
          )}
        </section>
      )}

      <details className="mb-4 rounded-lg border border-grid-line px-4">
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">排行榜與開局頻率</summary>
      {/* Two column layout: Leaderboard + Game Frequency */}
      <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Player Leaderboard */}
        <section className="card-euro rounded-lg p-5">
          <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-ink">
            🏆 玩家勝率排行榜
          </h2>
          <div className="mt-4 space-y-2">
            {playerStats.length === 0 ? (
              <p className="text-sm text-ink-muted">尚無資料</p>
            ) : (
              playerStats.slice(0, 10).map((stat, idx) => (
                <div
                  key={stat.name}
                  className="flex items-center justify-between gap-3 border-b border-grid-line py-2 last:border-0"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-heading text-xs font-bold text-ink-muted w-5 text-right">
                      {idx + 1}.
                    </span>
                    {stat.totalWins > 0 && idx < 3 && <WaxSeal />}
                    <span className="truncate text-sm font-medium text-ink">
                      {stat.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-ink-light shrink-0">
                    <span>🏅 {stat.totalWins}勝</span>
                    <span>{stat.totalPlays}局</span>
                    <span className="font-semibold text-ink">
                      {stat.totalPlays > 0
                        ? Math.round((stat.totalWins / stat.totalPlays) * 100)
                        : 0}
                      %
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Game Frequency */}
        <section className="card-euro rounded-lg p-5">
          <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-ink">
            📊 遊戲開局頻率
          </h2>
          <div className="mt-4 space-y-2">
            {gamePlayCount.length === 0 ? (
              <p className="text-sm text-ink-muted">尚無資料</p>
            ) : (
              gamePlayCount.slice(0, 8).map((game, idx) => {
                const maxCount = gamePlayCount[0]?.count || 1;
                const barWidth = (game.count / maxCount) * 100;
                return (
                  <div key={game.name} className="flex items-center gap-3">
                    <span className="font-heading text-xs font-bold text-ink-muted w-5 text-right shrink-0">
                      {idx + 1}.
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm text-ink truncate">{game.name}</span>
                        <span className="text-xs text-ink-muted shrink-0 ml-2">{game.count}局</span>
                      </div>
                      <div className="h-2 w-full bg-parchment-dark rounded-full overflow-hidden">
                        <div
                          className="h-full bg-brass rounded-full transition-all duration-500"
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      </details>

      {/* The Ledger Table — full history */}
      {historyMode === "players" ? (
        <PlayerPlayHistory
          history={playerHistory}
          selectedKey={selectedPlayer}
          onSelect={setSelectedPlayer}
          ready={dataReady}
        />
      ) : <section className="card-euro rounded-lg overflow-hidden" aria-label="遊玩紀錄明細">
        <div className="border-b border-grid-line px-5 py-4">
          <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-ink">
            紀錄明細
          </h2>
        </div>
        {dataReady && !visibleLogs.length && (!error || playLogs.length > 0) && <div className="px-5 py-8 text-center"><h3 className="font-semibold">{playLogs.length ? "找不到符合的遊玩紀錄" : "還沒有遊玩紀錄"}</h3><p className="mt-2 text-sm leading-7">{playLogs.length ? "試試其他遊戲、玩家或地點，或清除搜尋。" : "新增第一場遊玩，保存在目前瀏覽器，之後可在這裡找回。"}</p>{playLogs.length ? <button className="mt-3 min-h-11 px-3 text-brass underline" onClick={() => search("")}>查看所有紀錄</button> : <button className="btn-euro mt-3 min-h-11 rounded-lg px-4" onClick={() => setShowAddModal(true)}>記錄第一場遊玩</button>}</div>}
        <ul className="divide-y divide-grid-line md:hidden">{visibleLogs.map(log => <li key={log.id} className="p-5">
          <p className="text-xs text-ink-light">{log.date} · {localIds.has(log.id) ? (syncMarkers[log.id] ? "本機紀錄（待確認）" : "本機紀錄") : "Notion"}</p>
          <h3 className="mt-2 break-words font-semibold">{log.gameName}</h3>
          <p className="mt-2 break-words text-sm leading-7">{log.players.map(player => `${player.name} ${formatPlayerScore(player)}${player.isWinner ? "（獲勝）" : ""}`).join("；") || "未記錄玩家"}</p>
          {log.location && <p className="mt-2 break-words text-sm text-ink-light">{log.location}</p>}
          <button className="mt-2 min-h-11 text-brass underline" aria-label={`查看 ${log.gameName} ${log.date} 詳情`} aria-expanded={expandedLogId === log.id} aria-controls={`play-detail-${encodeURIComponent(log.id)}`} onClick={() => setExpandedLogId(expandedLogId === log.id ? null : log.id)}>{expandedLogId === log.id ? "收合詳情" : "查看詳情"}</button>
          {localIds.has(log.id) && (
            <button
              type="button"
              disabled={syncingLogId === log.id}
              className="ml-4 min-h-11 text-brass font-semibold underline disabled:opacity-50"
              aria-label={`同步 ${log.gameName} ${log.date} 至 Notion`}
              onClick={() => void handleSyncLocalLog(log)}
            >
              {syncingLogId === log.id ? "同步中…" : syncMarkers[log.id] ? "核對 Notion" : "同步至 Notion"}
            </button>
          )}
          {localIds.has(log.id) && !syncMarkers[log.id] && (
            <button
              type="button"
              disabled={syncingLogId === log.id}
              className="ml-3 min-h-11 text-xs text-ink-light underline disabled:opacity-50"
              aria-label={`唯讀查詢 ${log.gameName} ${log.date}`}
              onClick={() => void handleReadOnlyQuery(log)}
            >
              僅查詢
            </button>
          )}
          {localIds.has(log.id) && syncError?.id === log.id && <p role="alert" className="mt-2 text-sm text-wax-red">{syncError.message}</p>}
          {expandedLogId === log.id && (localIds.has(log.id) || isAdmin) && (
            <button
              type="button"
              className="ml-4 min-h-11 text-wax-red underline"
              aria-label={`刪除 ${log.gameName} ${log.date} 紀錄`}
              onClick={() => void handleDelete(log.id)}
            >
              刪除紀錄
            </button>
          )}
        </li>)}</ul>
        <div className="hidden overflow-x-auto md:block">
          <table className="ledger-table min-w-[700px]">
            <thead>
              <tr>
                <th>日期</th>
                <th>遊戲</th>
                <th>玩家</th>
                <th>分數</th>
                <th>獲勝者</th>
                <th>地點</th>
                <th>局照</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {visibleLogs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center text-ink-muted py-8">
                    尚無遊玩紀錄，點擊「新增遊玩紀錄」開始記錄吧！
                  </td>
                </tr>
              ) : (
                visibleLogs.map((log) => {
                  const winners = getWinners(log);
                  const isExpanded = expandedLogId === log.id;
                  return (
                    <tr key={log.id}>
                      <td className="font-mono text-xs whitespace-nowrap">{log.date}</td>
                      <td className="font-semibold whitespace-nowrap">{log.gameName}{localIds.has(log.id) && <span className="mt-1 block text-xs font-normal text-ink-light">本機紀錄</span>}</td>
                      <td>
                        <div className="flex flex-wrap gap-1">
                          {log.players.map((p, i) => (
                            <span
                              key={i}
                              className={`text-xs ${
                                p.isWinner ? "font-bold text-ink" : "text-ink-light"
                              }`}
                            >
                              {p.name}
                              {p.factionOrColor && (
                                <span className="text-ink-muted"> ({p.factionOrColor})</span>
                              )}
                              {i < log.players.length - 1 ? "，" : ""}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="flex flex-col gap-0.5">
                          {log.players.map((p, i) => (
                            <span
                              key={i}
                              className={`text-xs tabular-nums ${
                                p.isWinner ? "font-bold text-ink" : "text-ink-light"
                              }`}
                            >
                              {formatPlayerScore(p)}
                              {p.isWinner && <span className="ml-0.5 text-wax-red">👑</span>}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td>
                        {winners.length > 0 ? (
                          <div className="flex items-center gap-1">
                            <WaxSeal size="xs" />
                            <span className="text-sm font-bold text-wax-red">
                              {winners.map((w) => w.name).join(", ")}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-ink-muted">—</span>
                        )}
                      </td>
                      <td className="text-xs text-ink-muted">{log.location || "—"}</td>
                      <td>
                        {log.endgamePhotoUrl ? (
                          <button
                            type="button"
                            onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                            className="text-brass hover:text-brass-dark transition-colors text-xs font-semibold"
                          >
                            📷 檢視
                          </button>
                        ) : (
                          <span className="text-xs text-ink-muted">—</span>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                          aria-label={`查看 ${log.gameName} ${log.date} 詳情（表格）`}
                          aria-expanded={isExpanded}
                          aria-controls={`play-detail-${encodeURIComponent(log.id)}`}
                          className="text-xs text-ink-muted hover:text-ink transition-colors mr-2"
                        >
                          {isExpanded ? "▲ 收起" : "▼ 詳情"}
                        </button>
                        {localIds.has(log.id) && (
                          <button
                            type="button"
                            disabled={syncingLogId === log.id}
                            onClick={() => void handleSyncLocalLog(log)}
                            aria-label={`同步 ${log.gameName} ${log.date} 至 Notion（表格）`}
                            className="text-xs text-brass hover:text-brass-dark font-semibold transition-colors mr-2 disabled:opacity-50"
                          >
                            {syncingLogId === log.id ? "同步中…" : syncMarkers[log.id] ? "核對" : "☁ 同步"}
                          </button>
                        )}
                        {localIds.has(log.id) && syncError?.id === log.id && <p role="alert" className="mt-2 text-sm text-wax-red">{syncError.message}</p>}
                        {(localIds.has(log.id) || isAdmin) && <button
                          type="button"
                          onClick={() => handleDelete(log.id)}
                          aria-label={`刪除 ${log.gameName} ${log.date} 紀錄`}
                          className="text-xs text-ink-muted hover:text-wax-red transition-colors"
                        >
                          ✕
                        </button>}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Expanded detail panels (Accordion) */}
        {visibleLogs.map((log) => {
          if (expandedLogId !== log.id) return null;
          return (
            <div
              key={`detail-${log.id}`}
              id={`play-detail-${encodeURIComponent(log.id)}`}
              className="border-t border-grid-line bg-parchment-dark/30 px-5 py-6"
            >
              <PlayLogDetails log={log} onPlayer={index => openPlayer(log, index)} />
            </div>
          );
        })}
      </section>}

      {/* Add Play Log Modal */}
      {showAddModal && (
        <AddPlayLogModal
          initialPrefill={playLogPrefill}
          onClose={() => { setShowAddModal(false); setPlayLogPrefill(undefined); }}
          onSaved={() => {
            setShowAddModal(false);
            setPlayLogPrefill(undefined);
            search("");
            setSavedNotice("已儲存至目前瀏覽器，新增紀錄已加入下方列表。");
            refreshLogs();
          }}
        />
      )}
      <AdminLoginDialog
        open={showAdminDialog}
        onClose={() => {
          setShowAdminDialog(false);
          const waiter = adminWaiter.current;
          adminWaiter.current = null;
          waiter?.(false);
        }}
        onSuccess={() => {
          setIsAdmin(true);
          setShowAdminDialog(false);
          const waiter = adminWaiter.current;
          adminWaiter.current = null;
          waiter?.(true);
        }}
      />
    </main>
  );
}
