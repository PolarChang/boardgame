"use client";

import { getCollectionAdmin, lockCollectionAdmin, verifyCollectionAdmin } from "@/lib/collection-admin";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import type { PlayLogPlayer, PlayerScoreEntry } from "@/lib/types";
import { savePlayLog, getPlayLogs } from "@/lib/playlog-storage";
import { getScoreFieldsFromGamesList, getVictoryConditionsFromGamesList } from "@/lib/game-score-config";
import { ensurePlayersExist } from "@/lib/player-storage";

interface GameApiItem {
  pageId: string;
  name: string;
  chineseName?: string;
  scoreFields?: string[];
  victoryConditions?: string[];
}

export interface PlayLogPrefill {
  gameName?: string;
  date?: string;
  location?: string;
  players?: string[];
}

interface AddPlayLogModalProps {
  onClose: () => void;
  onSaved: () => void;
  initialPrefill?: PlayLogPrefill;
}

interface PlayerFormEntry {
  name: string;
  /** Single score – used when game has no multi-score config */
  score: number;
  /** Multi-score values – used when game has scoreFields config */
  scores: PlayerScoreEntry[];
  factionOrColor: string;
  isWinner: boolean;
  victoryCondition: string;
}

function emptyPlayer(): PlayerFormEntry {
  return { name: "", score: 0, scores: [], factionOrColor: "", isWinner: false, victoryCondition: "" };
}

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function AddPlayLogModal({
  onClose,
  onSaved,
  initialPrefill,
}: AddPlayLogModalProps) {
  const [gameName, setGameName] = useState(initialPrefill?.gameName || "");
  const [date, setDate] = useState(initialPrefill?.date && /^\d{4}-\d{2}-\d{2}$/.test(initialPrefill.date) ? initialPrefill.date : todayISO);
  const [location, setLocation] = useState(initialPrefill?.location || "");
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [notes, setNotes] = useState("");
  const [nextSessionReminder, setNextSessionReminder] = useState("");
  const [players, setPlayers] = useState<PlayerFormEntry[]>(() => {
    const names = (initialPrefill?.players || []).map(n => n.trim()).filter(Boolean);
    if (names.length >= 2) {
      return names.map(name => ({ ...emptyPlayer(), name }));
    }
    if (names.length === 1) {
      return [{ ...emptyPlayer(), name: names[0] }, emptyPlayer()];
    }
    return [emptyPlayer(), emptyPlayer()];
  });
  const [endgamePhotoBase64, setEndgamePhotoBase64] = useState<string | null>(
    null
  );
  const [selectedGameId, setSelectedGameId] = useState("");
  const [gameSuggestion, setGameSuggestion] = useState<GameApiItem[]>([]);
  const [allGames, setAllGames] = useState<GameApiItem[]>([]);
  const [gamesLoading, setGamesLoading] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState(false), [saveError, setSaveError] = useState("");
  const savingRef = useRef(false);
  const initialDate = useRef(date);
  const dirty = Boolean(gameName || location || notes || nextSessionReminder || date !== initialDate.current || durationMinutes !== 60 || endgamePhotoBase64 || players.some(player => player.name || player.score || player.factionOrColor || player.isWinner || player.victoryCondition || player.scores.some(score => score.value)));
  function closeModal() {
    if (saving || (dirty && !window.confirm("尚未儲存的遊玩紀錄會被放棄，確定關閉？"))) return;
    onClose();
  }
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    modalRef.current?.querySelector<HTMLInputElement>("input")?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; previous?.focus(); };
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const [adminPassword, setAdminPassword] = useState("");
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [syncPlayers, setSyncPlayers] = useState(false);
  useEffect(() => {
    let active = true;
    void getCollectionAdmin().then(value => { if (active) setAdminUnlocked(value); }).catch(() => {});
    return () => { active = false; };
  }, []);
  const [adminSectionOpen, setAdminSectionOpen] = useState(false);

  // Player library for autocomplete
  const [playerLibrary, setPlayerLibrary] = useState<string[]>([]);
  const [activePlayerFocusIdx, setActivePlayerFocusIdx] = useState<number | null>(null);
  const [playersLoading, setPlayersLoading] = useState(true);

  // Fetch games from API (same source as game wall) on mount
  useEffect(() => {
    async function fetchGames() {
      try {
        const res = await fetch("/api/games");
        if (res.ok) {
          const data = (await res.json()) as GameApiItem[];
          setAllGames(data);
        }
      } catch (err) {
        console.error("Failed to fetch games:", err);
      } finally {
        setGamesLoading(false);
      }
    }
    fetchGames();
  }, []);

  // Load players from Notion API on mount
  useEffect(() => {
    async function fetchPlayers() {
      try {
        const res = await fetch("/api/players");
        if (res.ok) {
          const data = (await res.json()) as { id: string; name: string }[];
          setPlayerLibrary(data.map((p) => p.name));
        }
      } catch (err) {
        console.error("Failed to fetch players:", err);
      } finally {
        setPlayersLoading(false);
      }
    }
    fetchPlayers();
  }, []);

  // Determine score fields based on selected game (from Notion "Score Fields" property)
  const scoreFields = useMemo(() => {
    if (!gameName.trim() || allGames.length === 0) return null;
    return getScoreFieldsFromGamesList(allGames, gameName.trim());
  }, [gameName, allGames]);

  // Determine victory conditions based on selected game
  const victoryConditions = useMemo(() => {
    if (!gameName.trim() || allGames.length === 0) return null;
    return getVictoryConditionsFromGamesList(allGames, gameName.trim());
  }, [gameName, allGames]);

  // When game changes, re-init players' scores to match the new scoreFields
  useEffect(() => {
    setPlayers((prev) =>
      prev.map((p) => ({
        ...p,
        scores: scoreFields
          ? scoreFields.map((label) => ({ label, value: 0 }))
          : [],
      }))
    );
  }, [scoreFields]);

  // When game changes, reset victoryCondition
  useEffect(() => {
    setPlayers((prev) =>
      prev.map((p) => ({ ...p, victoryCondition: "" }))
    );
  }, [victoryConditions]);

  // Game name autocomplete from Notion game list
  const handleGameNameChange = (value: string) => {
    setGameName(value);
    setSelectedGameId("");
    if (value.length > 0) {
      const lower = value.toLowerCase();
      const filtered = allGames.filter(
        (g) =>
          g.name.toLowerCase().includes(lower) ||
          (g.chineseName ?? "").toLowerCase().includes(lower)
      );
      setGameSuggestion(filtered);
    } else {
      setGameSuggestion([]);
    }
  };

  const selectGame = (item: GameApiItem) => {
    setGameName(item.name);
    setSelectedGameId(item.pageId);
    setGameSuggestion([]);
  };

  // Player name autocomplete helpers
  const playerSuggestions = useMemo(() => {
    if (activePlayerFocusIdx === null) return [];
    const currentName = players[activePlayerFocusIdx]?.name || "";
    if (currentName.length === 0) return playerLibrary.slice(0, 20);
    return playerLibrary.filter(
      (p) =>
        p.toLowerCase().includes(currentName.toLowerCase()) &&
        p.toLowerCase() !== currentName.toLowerCase()
    );
  }, [players, activePlayerFocusIdx, playerLibrary]);

  const selectPlayerName = (name: string) => {
    if (activePlayerFocusIdx !== null) {
      setPlayers((prev) =>
        prev.map((p, i) =>
          i === activePlayerFocusIdx ? { ...p, name } : p
        )
      );
      setActivePlayerFocusIdx(null);
    }
  };

  // Players handlers
  const addPlayer = () => {
    setPlayers((prev) => [...prev, emptyPlayer()]);
  };

  const removePlayer = (idx: number) => {
    if (players.length <= 1) return;
    setPlayers((prev) => prev.filter((_, i) => i !== idx));
  };

  const updatePlayer = (idx: number, updates: Partial<PlayerFormEntry>) => {
    setPlayers((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, ...updates } : p))
    );
  };

  const updatePlayerScore = (playerIdx: number, scoreIdx: number, value: number) => {
    setPlayers((prev) =>
      prev.map((p, i) => {
        if (i !== playerIdx || !p.scores) return p;
        const updatedScores = p.scores.map((s, si) =>
          si === scoreIdx ? { ...s, value } : s
        );
        return { ...p, scores: updatedScores };
      })
    );
  };

  // Image upload handler (base64 via FileReader)
  const handleImageUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        window.alert("圖片檔案過大，請選擇小於 5MB 的圖片。");
        return;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        setEndgamePhotoBase64(result);
      };
      reader.readAsDataURL(file);
    },
    []
  );

  const removePhoto = () => {
    setEndgamePhotoBase64(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleUnlock = async () => {
    if (!adminPassword) return;
    try {
      if (!(await verifyCollectionAdmin(adminPassword))) {
        window.alert("管理員密碼錯誤");
        return;
      }
      setAdminPassword("");
      setAdminUnlocked(true);
      setSyncPlayers(true);
      setAdminSectionOpen(false);
    } catch {
      window.alert("無法驗證密碼，請檢查網路連線");
    }
  };

  const handleLock = async () => {
    try {
      await lockCollectionAdmin();
      setAdminPassword("");
      setAdminUnlocked(false);
      setSyncPlayers(false);
    } catch {
      window.alert("無法登出管理登入，請稍後重試。");
    }
  };

  // Submit handler
  const handleSubmit = async () => {
    if (savingRef.current) return;
    setSaveError("");
    if (!gameName.trim()) {
      setSaveError("請輸入遊戲名稱。");
      return;
    }
    const validPlayers = players.filter((p) => p.name.trim().length > 0);
    if (!date) { setSaveError("請選擇遊玩日期。"); return; }
    if (validPlayers.length === 0) {
      setSaveError("請至少輸入一位玩家名稱。");
      return;
    }

    const playLogPlayers: PlayLogPlayer[] = validPlayers.map((p) => ({
      name: p.name.trim(),
      score: scoreFields ? 0 : p.score,
      scores: scoreFields && p.scores ? p.scores : undefined,
      factionOrColor: p.factionOrColor.trim() || undefined,
      isWinner: p.isWinner,
      victoryCondition: p.victoryCondition || undefined,
    }));

    savingRef.current = true; setSaving(true);
    try {
      const normalizedGameName = gameName.trim().toLowerCase();
      const exactMatches = allGames.filter(
        (g) =>
          g.name.trim().toLowerCase() === normalizedGameName ||
          (g.chineseName ?? "").trim().toLowerCase() === normalizedGameName
      );
      const resolvedGameId =
        selectedGameId ||
        (exactMatches.length === 1 ? exactMatches[0].pageId : gameName.trim().toLowerCase().replace(/\s+/g, "_"));
      const newLog = savePlayLog({
        gameId: resolvedGameId,
        gameName: gameName.trim(),
        date,
        location: location.trim() || undefined,
        durationMinutes,
        players: playLogPlayers,
        victoryCondition: players.find((p) => p.isWinner)?.victoryCondition || undefined,
        endgamePhotoUrl: endgamePhotoBase64 || undefined,
        notes: notes.trim() || undefined,
        nextSessionReminder: nextSessionReminder.trim() || undefined,
      });

      if (newLog) {
        // Sync player names to localStorage player library for autocomplete
        const playerNames = validPlayers.map((p) => p.name.trim());
        try { ensurePlayersExist(playerNames); } catch { /* The play log is saved; player suggestions are optional. */ }

        // If admin unlocked, also sync to Notion Players DB
        if (adminUnlocked && syncPlayers) {
          fetch("/api/players/batch", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ names: playerNames }),
          }).catch(() => {
            // Silently ignore – Notion sync failure is non-critical
          });
        }

        onSaved();
      }
    } catch {
      setSaveError("儲存失敗，請確認瀏覽器有足夠儲存空間、既有紀錄可讀後重試。輸入內容仍保留在表單。");
    } finally { savingRef.current = false; setSaving(false); }
  };

  return (
    <div ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="add-play-title" className="fixed inset-0 z-[110] flex items-center justify-center bg-ink/50 p-4" onKeyDown={event => {
      if (event.key === "Escape") { event.preventDefault(); closeModal(); }
      if (event.key === "Tab") {
        const controls = [...(modalRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]') || [])].filter(element => element.getClientRects().length > 0);
        const first = controls[0], last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    }}>
      <div className="absolute inset-0" onClick={closeModal} />

      <div className="relative max-w-2xl w-[95vw] max-h-[90vh] flex flex-col bg-parchment-light shadow-euro-lg overflow-hidden brass-border-thin">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-grid-line px-6 py-4 shrink-0 bg-parchment">
          <h2 id="add-play-title" className="font-heading text-lg font-bold tracking-wider text-ink">
            新增遊玩紀錄
          </h2>
          <button
            type="button"
            onClick={closeModal}
            className="rounded-full p-1.5 text-ink-muted hover:bg-parchment-dark hover:text-ink transition-colors"
            aria-label="關閉"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5"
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

        {/* Scrollable Form Body */}
        <div className="overflow-auto flex-grow p-6">
          <p className="mb-4 text-sm leading-7 text-ink-light">紀錄儲存在目前瀏覽器，不會自動同步到 Notion；清除網站資料會移除本機紀錄。</p>
          <div className="space-y-6">
            {/* Game Name with Autocomplete from Notion */}
            <div className="relative">
              <label className="mb-1.5 block font-heading text-xs font-semibold uppercase tracking-wider text-ink-light">
                遊戲名稱 <span className="text-wax-red">*</span>
              </label>
              <input
                type="text"
                aria-label="遊戲名稱"
                value={gameName}
                onChange={(e) => handleGameNameChange(e.target.value)}
                placeholder={gamesLoading ? "載入遊戲清單中..." : "輸入或從下拉選單選擇..."}
                className="input-euro w-full rounded-lg"
              />
              {gameSuggestion.length > 0 && (
                <ul className="absolute z-10 mt-1 w-full bg-parchment border border-grid-line rounded-lg shadow-euro max-h-40 overflow-y-auto">
                  {gameSuggestion.map((item) => (
                    <li
                      key={item.pageId}
                      onClick={() => selectGame(item)}
                      className="px-3 py-2 text-sm text-ink hover:bg-brass/10 cursor-pointer transition-colors"
                    >
                      {item.chineseName ? `${item.chineseName} (${item.name})` : item.name}
                    </li>
                  ))}
                </ul>
              )}
              {scoreFields && (
                <p className="mt-1 text-xs text-euro-blue">
                  此遊戲使用多項分數欄位：{scoreFields.join("、")}
                </p>
              )}
            </div>

            {/* Date & Location Row */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block font-heading text-xs font-semibold uppercase tracking-wider text-ink-light">
                  日期
                </label>
                <input
                  type="date"
                  aria-label="遊玩日期"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="input-euro w-full rounded-lg"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-heading text-xs font-semibold uppercase tracking-wider text-ink-light">
                  地點
                </label>
                <input
                  type="text"
                  value={location}
                  aria-label="遊玩地點"
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="桌遊店、家裡..."
                  className="input-euro w-full rounded-lg"
                />
              </div>
            </div>

            {/* Duration */}
            <div>
              <label className="mb-1.5 block font-heading text-xs font-semibold uppercase tracking-wider text-ink-light">
                遊戲時長（分鐘）
              </label>
              <input
                type="number"
                min={1}
                value={durationMinutes}
                aria-label="遊戲時長（分鐘）"
                onChange={(e) =>
                  setDurationMinutes(Math.max(1, parseInt(e.target.value) || 60))
                }
                className="input-euro w-full rounded-lg"
              />
            </div>

            {/* Players Section */}
            <div className="space-y-3">
              <label className="mb-1.5 block font-heading text-xs font-semibold uppercase tracking-wider text-ink-light">
                參與玩家 <span className="text-wax-red">*</span>
              </label>
              <p className="text-xs text-ink-muted -mt-2">
                輸入名稱時會自動從玩家庫建議，新名稱會自動加入玩家庫
              </p>
              {players.map((player, idx) => (
                <div
                  key={idx}
                  className="flex flex-wrap items-start gap-2 bg-parchment border border-grid-line rounded-lg p-3 relative"
                >
                  {/* Player name with autocomplete */}
                  <div className="relative flex-1 min-w-[120px]">
                    <input
                      type="text"
                      value={player.name}
                      aria-label={`玩家 ${idx + 1} 名稱`}
                      onChange={(e) =>
                        updatePlayer(idx, { name: e.target.value })
                      }
                      onFocus={() => setActivePlayerFocusIdx(idx)}
                      onBlur={() =>
                        // Delay hiding so click on suggestion works
                        setTimeout(() => setActivePlayerFocusIdx(null), 150)
                      }
                      placeholder="玩家名稱"
                      className="input-euro rounded w-full text-sm"
                    />
                    {activePlayerFocusIdx === idx &&
                      playerSuggestions.length > 0 && (
                        <ul className="absolute z-20 mt-0 w-full bg-parchment border border-grid-line rounded-b-lg shadow-euro max-h-32 overflow-y-auto">
                          {playerSuggestions.map((name) => (
                            <li
                              key={name}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                selectPlayerName(name);
                              }}
                              className="px-3 py-1.5 text-sm text-ink hover:bg-brass/10 cursor-pointer transition-colors"
                            >
                              {name}
                            </li>
                          ))}
                        </ul>
                      )}
                  </div>

                  {/* Score(s) */}
                  {scoreFields && player.scores ? (
                    <div className="flex flex-wrap gap-2 items-center">
                      {player.scores.map((s, si) => (
                        <div key={si} className="flex flex-col items-start">
                          <span className="text-[10px] text-ink-muted leading-tight mb-0.5">
                            {s.label}
                          </span>
                          <input
                            type="number"
                            value={s.value}
                            aria-label={`玩家 ${idx + 1} ${s.label}`}
                            onChange={(e) =>
                              updatePlayerScore(idx, si, parseInt(e.target.value) || 0)
                            }
                            className="input-euro rounded w-16 text-sm"
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <input
                      type="number"
                      value={player.score}
                      aria-label={`玩家 ${idx + 1} 分數`}
                      onChange={(e) =>
                        updatePlayer(idx, {
                          score: parseInt(e.target.value) || 0,
                        })
                      }
                      placeholder="分數"
                      className="input-euro rounded w-20 text-sm"
                    />
                  )}

                  <input
                    type="text"
                    value={player.factionOrColor}
                    aria-label={`玩家 ${idx + 1} 陣營或顏色`}
                    onChange={(e) =>
                      updatePlayer(idx, {
                        factionOrColor: e.target.value,
                      })
                    }
                    placeholder="陣營/顏色"
                    className="input-euro rounded w-24 text-sm"
                  />
                  {victoryConditions && (
                    <select
                      value={player.victoryCondition}
                      onChange={(e) =>
                        updatePlayer(idx, { victoryCondition: e.target.value })
                      }
                      className="input-euro rounded text-sm"
                    >
                      <option value="">勝利方式</option>
                      {victoryConditions.map((vc) => (
                        <option key={vc} value={vc}>
                          {vc}
                        </option>
                      ))}
                    </select>
                  )}
                  <label className="flex items-center gap-1 text-xs text-ink-light cursor-pointer shrink-0 pt-1">
                    <input
                      type="checkbox"
                      checked={player.isWinner}
                      onChange={(e) =>
                        updatePlayer(idx, { isWinner: e.target.checked })
                      }
                      className="accent-euro-blue h-4 w-4"
                    />
                    嬴家
                  </label>
                  {players.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removePlayer(idx)}
                      className="text-ink-muted hover:text-wax-red transition-colors p-1 shrink-0"
                      aria-label="移除玩家"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="h-4 w-4"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                      >
                        <path
                          fillRule="evenodd"
                          d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </button>
                  )}
                </div>
              ))}
              <button
                type="button"
                onClick={addPlayer}
                className="flex items-center justify-center gap-1.5 w-full border border-dashed border-grid-line rounded-lg px-3 py-2 text-sm text-ink-muted hover:text-ink hover:border-brass transition-colors"
              >
                + 新增玩家
              </button>
            </div>

            {/* Image Upload */}
            <div>
              <label className="mb-1.5 block font-heading text-xs font-semibold uppercase tracking-wider text-ink-light">
                終局盤面照
              </label>
              <div className="flex items-center gap-4 flex-wrap">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="btn-euro rounded-lg text-sm"
                >
                  📷 選擇圖片
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
                {endgamePhotoBase64 && (
                  <button
                    type="button"
                    onClick={removePhoto}
                    className="text-xs text-wax-red hover:text-wax-red-dark transition-colors"
                  >
                    移除照片
                  </button>
                )}
              </div>
              {endgamePhotoBase64 && (
                <div className="mt-3 vintage-frame inline-block">
                  <div className="relative w-48 h-36">
                    <Image
                      src={endgamePhotoBase64}
                      alt="終局盤面預覽"
                      fill
                      className="object-contain"
                      sizes="200px"
                    />
                  </div>
                </div>
              )}
              {!endgamePhotoBase64 && (
                <p className="mt-1 text-xs text-ink-muted">
                  支援 JPG / PNG，最多 5MB。圖片將以 Base64 儲存於本機。
                </p>
              )}
            </div>

            {/* Notes */}
            <div>
              <label className="mb-1.5 block font-heading text-xs font-semibold uppercase tracking-wider text-ink-light">
                戰局短評
              </label>
              <textarea
                value={notes}
                aria-label="戰局短評"
                onChange={(e) => setNotes(e.target.value)}
                placeholder="例如：小剛靠著黑市內線交易翻盤..."
                rows={3}
                className="input-euro w-full rounded-lg resize-none"
              />
            </div>

            <div>
              <label htmlFor="next-session-reminder" className="mb-1.5 block font-medium">下次開桌要提醒什麼？（選填）</label>
              <textarea
                id="next-session-reminder"
                value={nextSessionReminder}
                onChange={(event) => setNextSessionReminder(event.target.value)}
                maxLength={500}
                rows={2}
                className="input-euro w-full rounded-lg"
              />
            </div>

            {/* Optional Notion player synchronization */}
            <div className="border-t border-grid-line pt-4">
              {adminUnlocked ? (
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs text-euro-green font-semibold">
                    <input type="checkbox" checked={syncPlayers} onChange={event => setSyncPlayers(event.target.checked)} />
                    同步新玩家到 Notion
                  </label>
                  <button
                    type="button"
                    onClick={handleLock}
                    className="text-xs text-ink-muted hover:text-wax-red transition-colors"
                  >
                    鎖定
                  </button>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setAdminSectionOpen(!adminSectionOpen)}
                    className="flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink transition-colors"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className={`h-3.5 w-3.5 transition-transform ${adminSectionOpen ? "rotate-90" : ""}`}
                      viewBox="0 0 20 20"
                      fill="currentColor"
                    >
                      <path
                        fillRule="evenodd"
                        d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
                        clipRule="evenodd"
                      />
                    </svg>
                    管理員選項（同步玩家到 Notion）
                  </button>
                  {adminSectionOpen && (
                    <div className="mt-3 flex gap-2 items-end">
                      <div className="flex-1">
                        <label className="mb-1.5 block font-heading text-xs font-semibold uppercase tracking-wider text-ink-light">
                          管理員密碼
                        </label>
                        <input
                          type="password"
                          value={adminPassword}
                          onChange={(e) => setAdminPassword(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') handleUnlock(); }}
                          placeholder="輸入管理員密碼"
                          className="input-euro w-full rounded-lg"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleUnlock}
                        className="btn-euro rounded-lg text-sm whitespace-nowrap mb-px"
                      >
                        解鎖
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-grid-line px-6 py-4 shrink-0 bg-parchment">
          {saveError && <p role="alert" className="w-full text-sm text-wax-red">{saveError}</p>}
          <button
            type="button"
            onClick={closeModal}
            className="btn-euro rounded-lg text-sm"
          >
            取消
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="btn-wax-seal rounded-lg text-sm"
          >
            {saving ? "儲存中…" : "儲存紀錄"}
          </button>
        </div>
      </div>
    </div>
  );
}
