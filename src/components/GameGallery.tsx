"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { SlidersHorizontal, Shuffle, LockKeyhole } from "lucide-react";
import type { CollectionSortBy, NotionGame, SmartFilterTag } from "@/lib/types";
import FilterBar from "./FilterBar";
import GameComparison from "./GameComparison";
import { aliases, occasions } from "@/lib/catalogue-notes";
import GameRulesEntry from "./GameRulesEntry";
import GameCard from "./GameCard";
import { createSmartFilterTags } from "./SmartFilterTags";
import SearchBar from "./SearchBar";
import ViewToggle from "./ViewToggle";
import ResumeReading from "./ResumeReading";
import CollectionMeetings from "./CollectionMeetings";
import CollectionSpotlight from "./CollectionSpotlight";
import CollectionSpotlightEditor from "./CollectionSpotlightEditor";
import SpotifyMusicRecommendation from "./SpotifyMusicRecommendation";
import { collectionThemes, defaultSpotlightItems, type CollectionTheme, type SpotlightFilterTarget, type SpotlightItem } from "@/lib/collection-spotlight";
import type { ViewMode } from "./ViewToggle";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { getCollectionAdmin, lockCollectionAdmin, verifyCollectionAdmin } from "@/lib/collection-admin";
import { parseDesigners } from "@/lib/designer";
import { decodeHtmlEntities, formatBestPlayers, formatComplexity, parseValidBestPlayers } from "@/lib/game-display";
import {
  clampWeightRange,
  compareCollectionGames,
  matchesBestPlayers,
  matchesComplexityRange,
  parseSortBy,
} from "@/lib/collection-filters";

interface GameGalleryProps {
  initialGames: NotionGame[];
  initialSpotlightItems?: SpotlightItem[];
}

function getMaxPlayTimeLimit() {
  return 180; // 3 hours
}


const VIEW_MODE_KEY = "boardgame_view_mode";

function getGridClass(mode: ViewMode): string {
  switch (mode) {
    case "card":
      return "grid-cols-1";
    case "grid":
      return "grid-cols-2 md:grid-cols-3 lg:grid-cols-4";
    case "list":
      return "grid-cols-1"; // list mode uses flex layout instead
  }
}

function getContainerClass(mode: ViewMode): string {
  if (mode === "list") {
    return "flex flex-col gap-2";
  }
  return `grid gap-6 p-6 sm:p-8 ${getGridClass(mode)}`;
}

export default function GameGallery({ initialGames, initialSpotlightItems = defaultSpotlightItems }: GameGalleryProps) {
  const [candidates,setCandidates] = useState<NotionGame[]>([]);
  const [comparing,setComparing] = useState(false);
  const [candidatesReady,setCandidatesReady] = useState(false);
  useEffect(() => {
    try {
      const ids:unknown = JSON.parse(sessionStorage.getItem("collection-candidates.v1") || "[]");
      if (Array.isArray(ids)) setCandidates([...new Set(ids)].slice(0,3).flatMap(id => initialGames.find(game=>game.pageId===id) ?? []));
    } catch { /* Comparison remains available without tab storage. */ }
    setCandidatesReady(true);
  }, [initialGames]);
  useEffect(() => {
    if (!candidatesReady) return;
    try { sessionStorage.setItem("collection-candidates.v1",JSON.stringify(candidates.map(game=>game.pageId))); } catch {}
  },[candidates,candidatesReady]);
  const [spotlightItems, setSpotlightItems] = useState(initialSpotlightItems);
  const [playerCount, setPlayerCount] = useState<number | null>(null);
  const [maxPlayTime, setMaxPlayTime] = useState(() =>
    9999
  );
  const [minWeight, setMinWeight] = useState(1);
  const [maxWeight, setMaxWeight] = useState(5);
  const [sortBy, setSortBy] = useState<CollectionSortBy>("rating_desc");
  const [isAdmin, setIsAdmin] = useState(false);
  const [lockError, setLockError] = useState("");
  const [adminChecking, setAdminChecking] = useState(false);
  const adminAuthRequest = useRef(0);
  const adminDialog = useRef<HTMLDialogElement>(null);
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const restoredFromStorage = useRef(false);

  // Search & View Mode
  const [searchTerm, setSearchTerm] = useState("");
  const [viewMode, setViewMode] = useLocalStorage<ViewMode>(VIEW_MODE_KEY, "grid");

  useEffect(() => {
    try { const notice = sessionStorage.getItem("collection-add-notice"); if (notice) { setAddGameNotice(notice); sessionStorage.removeItem("collection-add-notice"); } } catch {}
    if (restoredFromStorage.current) return;
    restoredFromStorage.current = true;
    const version = ++adminAuthRequest.current;
    void getCollectionAdmin().then(active => {
      if (version === adminAuthRequest.current) setIsAdmin(active);
    }).catch(() => {});
  }, []);
  const [newBggId, setNewBggId] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [addGameNotice, setAddGameNotice] = useState("");
  const [addGameError, setAddGameError] = useState("");
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [pickedGame, setPickedGame] = useState<NotionGame | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerVisible, setPickerVisible] = useState(false);

  // Filters
  const [showExpansions, setShowExpansions] = useState(false);
  const [ownershipFilter, setOwnershipFilter] = useState<'Owned' | 'All'>('Owned');
  const [isFilterExpanded, setIsFilterExpanded] = useState(false);
  const [bestPlayerCountOnly, setBestPlayerCountOnly] = useState(false);
  const [spotlightTheme, setSpotlightTheme] = useState<CollectionTheme | null>(null);
  const resultsHeading = useRef<HTMLHeadingElement>(null);

  // Smart Filter Tags
  const [activeSmartFilterId, setActiveSmartFilterId] = useState<string | null>(null);

  const smartFilterTags = useMemo(
    () => createSmartFilterTags(setMinWeight, setMaxPlayTime),
    []
  );

  const maxPlayTimeLimit = useMemo(() => {
    return getMaxPlayTimeLimit();
  }, []);

  useEffect(() => {
    setMaxPlayTime((prev) => {
      if (prev >= 9999) return prev; // keep "3小時以上" selection
      return Math.min(prev, maxPlayTimeLimit);
    });
  }, [maxPlayTimeLimit]);

  useEffect(() => {
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 300);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleSmartFilterClick = useCallback(
    (tag: SmartFilterTag | null) => {
      setSpotlightTheme(current => current?.id === "quick" ? null : current);
      if (tag === null) {
        setActiveSmartFilterId(null);
        setMinWeight(1);
        setMaxWeight(5);
        setMaxPlayTime(9999);
        return;
      }
      setActiveSmartFilterId(tag.id);
      const filters = tag.applyFilters();
      setMinWeight(filters.minWeight);
      setMaxWeight(filters.maxWeight ?? 5);
      setMaxPlayTime(filters.maxPlayTime);
    },
    []
  );

  const searchedGames = useMemo(() => {
    if (!searchTerm.trim()) return initialGames;
    const searchLower = searchTerm.trim().toLowerCase();
    return initialGames.filter((game) => {
      return (
        aliases[game.bggId]?.includes(searchLower) ||
        decodeHtmlEntities(game.chineseName).toLowerCase().includes(searchLower) ||
        decodeHtmlEntities(game.name).toLowerCase().includes(searchLower) ||
        decodeHtmlEntities(game.designer).toLowerCase().includes(searchLower)
      );
    });
  }, [initialGames, searchTerm]);

  const [mechanic, setMechanic] = useState("");
  const [feel, setFeel] = useState("");
  const [designer, setDesigner] = useState("");
  const controls = useMemo(() => ({playerCount, maxPlayTime, minWeight, maxWeight, sortBy, showExpansions, ownershipFilter, activeSmartFilterId, bestPlayerCountOnly, spotlightTheme, mechanic, feel, designer}), [playerCount, maxPlayTime, minWeight, maxWeight, sortBy, showExpansions, ownershipFilter, activeSmartFilterId, bestPlayerCountOnly, spotlightTheme, mechanic, feel, designer]);
  const [applied, setApplied] = useState<typeof controls | null>(null);
  useEffect(() => {
    const desktop = window.matchMedia?.("(min-width: 768px)");
    const resize = () => {
      if (desktop?.matches) {
        setApplied(null);
        setIsFilterExpanded(false);
      }
    };
    desktop?.addEventListener("change", resize);
    return () => desktop?.removeEventListener("change", resize);
  }, []);
  const effective = applied ?? controls;
  const [locationReady, setLocationReady] = useState(false);
  useEffect(() => {
    function restore() {
      const query = new URLSearchParams(window.location.search);
      const count = Number(query.get("players"));
      const parsedCount = Number.isInteger(count) && count >= 1 && count <= 5 ? count : null;
      const time = Number(query.get("minutes"));
      const rawMinWeight = query.get("weight");
      const rawMaxWeight = query.get("maxWeight");
      const clampedWeights = clampWeightRange(
        rawMinWeight !== null ? Number(rawMinWeight) : 1,
        rawMaxWeight !== null ? Number(rawMaxWeight) : 5
      );
      const sort = query.get("sort");
      const bestParam = query.get("best");
      setSearchTerm(query.get("q") || "");
      setPlayerCount(parsedCount);
      setMaxPlayTime(time >= 15 && time <= 180 && time % 15 === 0 ? time : 9999);
      setMinWeight(clampedWeights.minWeight);
      setMaxWeight(clampedWeights.maxWeight);
      setSortBy(parseSortBy(sort));
      setShowExpansions(query.get("expansions") === "1");
      setOwnershipFilter(query.get("ownership") === "all" ? "All" : "Owned");
      setBestPlayerCountOnly(bestParam === "1");
      setMechanic(query.get("mechanic") || "");
      setFeel(query.get("feel") || "");
      setDesigner(query.get("designer") || "");
      setActiveSmartFilterId(smartFilterTags.find(tag => tag.id === query.get("preset"))?.id ?? null);
      setSpotlightTheme(collectionThemes.find(theme => theme.id === query.get("theme")) ?? null);
      setApplied(null);
      setIsFilterExpanded(false);
      setLocationReady(true);
    }
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [smartFilterTags]);
  const collectionQuery = new URLSearchParams();
  const parameters = {
    q: searchTerm, players: effective.playerCount, minutes: effective.maxPlayTime < 9999 && effective.maxPlayTime,
    weight: effective.minWeight > 1 && effective.minWeight,
    maxWeight: effective.maxWeight < 5 && effective.maxWeight,
    sort: effective.sortBy !== "rating_desc" && effective.sortBy,
    expansions: effective.showExpansions && "1", ownership: effective.ownershipFilter === "All" && "all",
    best: effective.bestPlayerCountOnly && "1",
    mechanic: effective.mechanic, feel: effective.feel, designer: effective.designer,
    preset: effective.activeSmartFilterId, theme: effective.spotlightTheme?.id,
  };
  for (const [key,value] of Object.entries(parameters)) if (value) collectionQuery.set(key,String(value));
  const collectionSearch = collectionQuery.toString();
  const pickRange = [
    effective.playerCount ? `${effective.playerCount}${effective.playerCount === 5 ? "+" : ""} 人` : "",
    effective.maxWeight === 2.5 && effective.minWeight === 1 ? "新手場（難度 ≤ 2.5）" : "",
    effective.maxPlayTime < 9999 ? `${effective.maxPlayTime} 分鐘內` : "",
    effective.playerCount && effective.bestPlayerCountOnly ? "最佳人數篩選" : "",
    searchTerm.trim() ? `搜尋「${searchTerm.trim()}」` : "",
    ["weight", "maxWeight", "mechanic", "feel", "designer", "preset", "theme", "expansions", "ownership"].some(key => collectionQuery.has(key) && !(key === "maxWeight" && effective.maxWeight === 2.5 && effective.minWeight === 1)) ? "其他目前篩選條件" : "",
  ].filter(Boolean);
  useEffect(() => {
    if (!locationReady) return;
    const url = new URL(window.location.href);
    for (const key of ["q","players","minutes","weight","maxWeight","sort","expansions","ownership","best","mechanic","feel","designer","preset","theme"]) url.searchParams.delete(key);
    new URLSearchParams(collectionSearch).forEach((value,key) => url.searchParams.set(key,value));
    if (url.href !== window.location.href) window.history.replaceState(window.history.state,"",url);
  }, [collectionSearch, locationReady]);

  function closeFilters(cancel: boolean) {
    if (cancel && applied) {
      setPlayerCount(applied.playerCount); setMaxPlayTime(applied.maxPlayTime); setMinWeight(applied.minWeight); setMaxWeight(applied.maxWeight);
      setSortBy(applied.sortBy); setShowExpansions(applied.showExpansions); setOwnershipFilter(applied.ownershipFilter);
      setActiveSmartFilterId(applied.activeSmartFilterId); setBestPlayerCountOnly(applied.bestPlayerCountOnly);
      setSpotlightTheme(applied.spotlightTheme); setMechanic(applied.mechanic); setFeel(applied.feel); setDesigner(applied.designer);
    }
    setApplied(null);
    setIsFilterExpanded(false);
  }
  const filteredGames = useMemo(() => {
    const {playerCount, maxPlayTime, minWeight, maxWeight, sortBy, showExpansions, ownershipFilter, activeSmartFilterId, bestPlayerCountOnly, spotlightTheme, mechanic, feel, designer} = effective;
    let games = searchedGames.filter((game) => {
      if (!showExpansions && game.type === 'Expansion') return false;
      if (ownershipFilter === 'Owned' && game.ownership !== 'Owned') return false;
      if (spotlightTheme && !spotlightTheme.matches(game)) return false;

      if (mechanic && game.mechanics?.length && !game.mechanics.includes(mechanic)) return false;
      if (feel && game.playFeel?.length && !game.playFeel.includes(feel)) return false;
      if (designer) {
        const gameDesigners = parseDesigners(game.designer);
        if (gameDesigners.length && !gameDesigners.includes(designer)) return false;
      }
      if (playerCount !== null) {
        if (game.minPlayers > playerCount || (game.maxPlayers > 0 && game.maxPlayers < playerCount)) {
          return false;
        }
      }

      if (game.playTime !== 0 && game.playTime > maxPlayTime) {
        return false;
      }

      if (!matchesComplexityRange(game.complexity, minWeight, maxWeight)) {
        return false;
      }

      // Best player count toggle: only show games where playerCount is in bestPlayers
      if (bestPlayerCountOnly && playerCount !== null) {
        const best = parseValidBestPlayers(game.bestPlayers, game.minPlayers, game.maxPlayers);
        if (best && !matchesBestPlayers(game.bestPlayers, playerCount, game.minPlayers, game.maxPlayers)) return false;
      }

      return true;
    }).sort((a, b) => compareCollectionGames(a, b, sortBy));

    // Additional smart filter logic after basic filters
    if (activeSmartFilterId) {
      const activeTag = smartFilterTags.find((t) => t.id === activeSmartFilterId);
      if (activeTag) {
        games = games.filter(activeTag.filterFn);
      }
    }

    return games;
  }, [searchedGames, effective, smartFilterTags]);

  const closePicker = useCallback(() => {
    setPickerVisible(false);
    window.setTimeout(() => {
      setPickerOpen(false);
      setPickedGame(null);
    }, 200);
  }, []);

  const complete = filteredGames.filter(game => !missing(game));
  // Keep the existing playable-only fallback when no best-count data is available.
  const eligible = complete.length ? complete : filteredGames.filter(game => missing(game) === "最佳人數");
  const playableOnly = !complete.length && eligible.length > 0;
  const pickOne = () => {
    if (eligible.length === 0) {
      window.alert("目前條件下沒有符合的遊戲");
      return;
    }

    const picked =
      eligible[Math.floor(Math.random() * eligible.length)];
    setPickedGame(picked);
    setPickerOpen(true);
  };

  const repick = () => {
    if (eligible.length === 0) {
      window.alert("目前條件下沒有符合的遊戲");
      closePicker();
      return;
    }
    const picked =
      eligible[Math.floor(Math.random() * eligible.length)];
    setPickedGame(picked);
    setPickerVisible(false);
    window.setTimeout(() => setPickerVisible(true), 10);
  };

  useEffect(() => {
    if (!pickerOpen) return;
    setPickerVisible(false);
    const t = window.setTimeout(() => setPickerVisible(true), 10);
    return () => window.clearTimeout(t);
  }, [pickerOpen, pickedGame]);

  useEffect(() => {
    if (!pickerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closePicker();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pickerOpen, closePicker]);

  const showEmptySearch = searchTerm.trim().length > 0 && filteredGames.length === 0;

  function missing(game: NotionGame) {
    return [
      effective.playerCount && (!game.minPlayers || !game.maxPlayers) && "人數",
      effective.playerCount && effective.bestPlayerCountOnly && !formatBestPlayers(game.bestPlayers, game.minPlayers, game.maxPlayers) && "最佳人數",
      effective.maxPlayTime < 9999 && !game.playTime && "時間",
      (effective.minWeight > 1 || effective.maxWeight < 5) && !game.complexity && "難度",
      effective.mechanic && !game.mechanics?.length && "遊戲機制",
      effective.feel && !game.playFeel?.length && "遊玩感受",
      effective.designer && !parseDesigners(game.designer).length && "作者",
    ].filter(Boolean).join("、");
  }
  const resetFilters = () => {
    closeFilters(false); setMechanic(""); setFeel(""); setDesigner("");
    setSearchTerm("");
    setPlayerCount(null);
    setMaxPlayTime(9999);
    setMinWeight(1);
    setMaxWeight(5);
    setShowExpansions(false);
    setOwnershipFilter('Owned');
    setBestPlayerCountOnly(false);
    setActiveSmartFilterId(null);
    setSpotlightTheme(null);
  };

  const applySpotlight = (target: SpotlightFilterTarget) => {
    resetFilters();
    if (target.kind === "theme") {
      setSpotlightTheme(target.theme);
      if (target.theme.id === "four") {
        setPlayerCount(4);
        setMaxPlayTime(9999);
      } else if (target.theme.id === "quick") {
        setMaxPlayTime(30);
      } else if (target.theme.id === "heavy") {
        setMinWeight(3.5);
        setSortBy("weight_desc");
      } else if (target.theme.id === "light") {
        setMaxWeight(2.2);
        setSortBy("weight_asc");
      } else if (target.theme.id === "top_rated") {
        setSortBy("rating_desc");
      }
    } else if (target.kind === "mechanic") {
      setMechanic(target.value);
    } else if (target.kind === "feel") {
      setFeel(target.value);
    } else if (target.kind === "designer") {
      setDesigner(target.value);
    }
    resultsHeading.current?.focus({ preventScroll: true });
    resultsHeading.current?.scrollIntoView?.({ block: "start" });
  };

  const [menuOpen, setMenuOpen] = useState(false);
  const adminMenu = useRef<HTMLDivElement>(null);
  const menuToggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    function dismissOutside(event: Event) {
      if (event.target instanceof Node && !adminMenu.current?.contains(event.target)) setMenuOpen(false);
    }
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
    };
  }, [menuOpen]);

  async function handleAdminEntry() {
    if (isAdmin) {
      ++adminAuthRequest.current;
      setLockError("");
      setAdminChecking(true);
      try {
        await lockCollectionAdmin();
        setIsAdmin(false);
        setAddGameError("");
      } catch {
        setLockError("無法登出管理登入，請稍後重試。");
      } finally { setAdminChecking(false); }
      return;
    }
    setLoginError("");
    adminDialog.current?.showModal();
  }

  return (
    <main className="collection-workspace min-h-screen parchment-bg">
      {/* Header */}
      <header className="collection-intro border-b border-grid-line bg-parchment-light px-6 py-4">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-heading text-xl font-bold tracking-wider text-ink">
              找遊戲
            </h1>
            <p className="text-xs text-ink-muted font-body" role="status">
              {filteredGames.length} / {initialGames.length} 款
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <a href="/meet/index.html" className="inline-flex min-h-11 items-center rounded-lg border border-brass/40 px-3 py-2 text-sm font-semibold text-ink hover:bg-brass/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brass">
              策略桌遊聚會
            </a>
            <a href="/analyzer" className="inline-flex min-h-11 items-center rounded-lg border border-brass/40 px-3 py-2 text-sm font-semibold text-ink hover:bg-brass/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brass">館藏分析</a>
            {isAdmin && <a href="/meet/index.html?manage=1" className="inline-flex min-h-11 items-center px-3 text-sm font-semibold">團務後台</a>}
            <div ref={adminMenu} className="relative md:hidden" onKeyDown={event => {
              if (event.key === "Escape") {
                setMenuOpen(false);
                menuToggle.current?.focus();
              }
            }}>
              <button ref={menuToggle} type="button" className="min-h-11 min-w-11 text-sm font-semibold"
                aria-controls="collection-more" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
                更多 <span aria-hidden="true">▾</span>
              </button>
              <div id="collection-more" hidden={!menuOpen}
                className="absolute right-0 z-40 mt-1 rounded-lg border border-grid-line bg-parchment-light p-1 shadow-lg">
                <button type="button" disabled={adminChecking} className="flex min-h-11 items-center gap-2 whitespace-nowrap px-3 text-sm"
                  onClick={() => {
                    setMenuOpen(false);
                    menuToggle.current?.focus();
                    void handleAdminEntry();
                  }}>
                  <LockKeyhole size={15} aria-hidden="true" />{isAdmin ? "鎖定" : "管理員登入"}
                </button>
              </div>
            </div>
          </div>
        </div>
        {isAdmin && (
          <div className="mx-auto mt-3 flex max-w-7xl items-center gap-2">
            <CollectionSpotlightEditor games={initialGames} onSave={setSpotlightItems} />
            <a className="btn-euro min-h-11 rounded-lg px-3" href="/knowledge/admin">規則庫管理</a>
          </div>
        )}
        {isAdmin && (
          <form className="mx-auto mt-4 flex max-w-7xl flex-wrap items-center gap-2" onSubmit={async event => {
            event.preventDefault();
            if (isAdding) return;
            setAddGameError("");
            setIsAdding(true);
            try {
              const response = await fetch("/api/games", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ bggId: newBggId.trim() }),
              });
              if (!response.ok) {
                const result = await response.json().catch(() => null);
                setAddGameError(typeof result?.error === "string" ? result.error : "無法新增桌遊，請稍後重試。");
                return;
              }
              const result = await response.json();
              if (result.type === null) { try { sessionStorage.setItem("collection-add-notice", "已新增遊戲，BGG 未提供可判定的類型，請至 Notion 確認主遊戲或擴充。"); } catch {} }
              window.location.reload();
            } catch {
              setAddGameError("無法新增桌遊，請檢查連線後重試。");
            } finally {
              setIsAdding(false);
            }
          }}>
            <input 
              aria-label="BGG ID"
              placeholder="BGG ID" 
              inputMode="numeric"
              required
              value={newBggId} 
              onChange={e => { setNewBggId(e.target.value); setAddGameError(""); }}
              className="input-euro rounded-lg px-3 py-2 text-sm w-32"
            />
            <button 
              type="submit"
              disabled={isAdding}
              className="btn-euro-primary rounded-lg px-4 py-2 text-sm"
            >
              {isAdding ? '處理中...' : '➕ 新增桌遊'}
            </button>
            {addGameNotice && <p role="status" className="w-full text-sm">{addGameNotice}</p>}
            {addGameError && <p role="alert" className="w-full text-sm text-wax-red">{addGameError}</p>}
          </form>
        )}
      </header>

      {/* Sticky Control Bar: Search + View Toggle */}
      <div className="collection-controls sticky top-0 z-30 border-b border-grid-line bg-parchment-light/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-6 py-3">
          <div className="flex-1">
            <SearchBar
              disabled={!locationReady}
              searchTerm={searchTerm}
              onChange={setSearchTerm}
              onClear={() => setSearchTerm("")}
            />
          </div>
          {comparing && candidates.length > 0 && <a className="min-h-11 content-center underline" href="#game-comparison">比較候選（{candidates.length}）</a>}
          <ViewToggle viewMode={viewMode} onChange={setViewMode} />
          <button type="button" disabled={!locationReady} aria-expanded={isFilterExpanded} aria-controls="collection-filters" onClick={() => { if (isFilterExpanded) closeFilters(true); else { setApplied(controls); setIsFilterExpanded(true); } }} className="collection-filter-toggle md:hidden"><SlidersHorizontal size={18} aria-hidden="true" />篩選條件</button>
        </div>
      </div>



      <button type="button" className="mx-5 min-h-11 text-sm font-semibold underline md:hidden"
        onClick={() => { resultsHeading.current?.focus(); resultsHeading.current?.scrollIntoView(); }}>跳到桌遊清單 ↓</button>
      <CollectionSpotlight
        key={JSON.stringify(spotlightItems)}
        games={initialGames}
        items={spotlightItems}
        collectionSearch={collectionSearch}
        onApply={applySpotlight}
      />

      <ResumeReading />
      <CollectionMeetings key={String(isAdmin)} admin={isAdmin} />
      {/* Filter Bar */}
      <fieldset id="collection-filters" disabled={!locationReady} className={`${isFilterExpanded ? 'block' : 'hidden'} min-w-0 w-full md:block`}>
        <FilterBar
          playerCount={playerCount}
          maxPlayTime={maxPlayTime}
          maxPlayTimeLimit={maxPlayTimeLimit}
          minWeight={minWeight}
          maxWeight={maxWeight}
          sortBy={sortBy}
          showExpansions={showExpansions}
          ownershipFilter={ownershipFilter}
          bestPlayerCountOnly={bestPlayerCountOnly}
          smartFilterTags={smartFilterTags}
          activeSmartFilterId={activeSmartFilterId}
          onSmartFilterClick={handleSmartFilterClick}
          onPlayerCountChange={value => {
            setSpotlightTheme(current => current?.id === "four" ? null : current);
            if (value === null) {
              setBestPlayerCountOnly(false);
            } else if (playerCount === null) {
              setBestPlayerCountOnly(true);
            }
            setPlayerCount(value);
          }}
          onMaxPlayTimeChange={value => {
            setSpotlightTheme(current => current?.id === "quick" ? null : current);
            setMaxPlayTime(value);
          }}
          onMinWeightChange={value => {
            setSpotlightTheme(current => current?.id === "heavy" || current?.id === "light" ? null : current);
            setMinWeight(Math.min(value, maxWeight));
          }}
          onMaxWeightChange={value => {
            setSpotlightTheme(current => current?.id === "heavy" || current?.id === "light" ? null : current);
            setMaxWeight(Math.max(value, minWeight));
          }}
          onSortByChange={setSortBy}
          onShowExpansionsChange={setShowExpansions}
          onOwnershipFilterChange={setOwnershipFilter}
          onBestPlayerCountOnlyChange={setBestPlayerCountOnly}
        />
        <div className="mx-auto flex max-w-7xl flex-wrap gap-5 px-6 py-4">
          {([
            { label: "遊戲機制", key: "mechanics", value: mechanic, set: setMechanic, emptyLabel: "尚無已整理標籤", options: Array.from(new Set(initialGames.flatMap(game => game.mechanics || []))).sort() },
            { label: "遊玩感受", key: "playFeel", value: feel, set: setFeel, emptyLabel: "尚無已整理標籤", options: Array.from(new Set(initialGames.flatMap(game => game.playFeel || []))).sort() },
            { label: "作者", key: "designer", value: designer, set: setDesigner, emptyLabel: "尚無已整理作者", options: Array.from(new Set(initialGames.flatMap(game => parseDesigners(game.designer)))).sort((a, b) => a.localeCompare(b, "zh-TW")) },
          ] as const).map(({ label, key, value, set, emptyLabel, options }) => (
            <label key={key}>{label} <select aria-label={label} className="input-euro rounded-lg p-2" value={value} disabled={!locationReady || !options.length} onChange={event => set(event.target.value)}>
              <option value="">{options.length ? "不限" : emptyLabel}</option>{options.map(option => <option key={option}>{option}</option>)}
            </select></label>
          ))}
          <button className="btn-euro-primary rounded px-4 md:hidden" onClick={() => { closeFilters(false); resultsHeading.current?.focus(); }}>顯示結果</button>
        </div>
      </fieldset>

      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3 sm:px-8">
        <h2 ref={resultsHeading} tabIndex={-1} className="scroll-mt-28 font-semibold text-ink">
          {spotlightTheme?.title ?? "桌遊清單"} <span className="text-sm font-normal text-ink-muted">・{filteredGames.length} 款</span>
        </h2>
        <div className="collection-shortcut-actions flex-wrap">
          {(spotlightTheme || effective.mechanic || effective.feel || effective.designer) && filteredGames.length > 0 && <button type="button" onClick={resetFilters} className="collection-reset">重設所有條件</button>}
          <fieldset disabled={!locationReady || isFilterExpanded} className="flex flex-wrap items-center gap-2 text-sm">
            <legend className="sr-only">快速選桌</legend>
            <select aria-label="開桌人數" className="min-h-11 rounded border border-grid-line bg-parchment px-2" value={playerCount ?? ""} onChange={e => { setPlayerCount(Number(e.target.value) || null); setBestPlayerCountOnly(Boolean(e.target.value) && (playerCount === null || bestPlayerCountOnly)); setSpotlightTheme(null); }}>
              <option value="">不限人數</option>
              {[1,2,3,4,5].map(n => <option key={n} value={n}>{n}{n === 5 ? "+" : ""} 人</option>)}
            </select>
            <select aria-label="遊玩時間上限" className="min-h-11 rounded border border-grid-line bg-parchment px-2" value={maxPlayTime} onChange={e => { setMaxPlayTime(Number(e.target.value)); setActiveSmartFilterId(null); setSpotlightTheme(null); }}>
              <option value={9999}>不限時間</option>
              {Array.from({length:12}, (_,i) => 15*(i+1)).map(n => <option key={n} value={n}>{n} 分內</option>)}
            </select>
            <button type="button" className="min-h-11 rounded border border-grid-line px-2 aria-pressed:bg-ink aria-pressed:text-parchment" aria-pressed={minWeight === 1 && maxWeight === 2.5}
              onClick={() => { setActiveSmartFilterId(null); setSpotlightTheme(null); setMinWeight(1); setMaxWeight(minWeight === 1 && maxWeight === 2.5 ? 5 : 2.5); }}>新手場 ≤ 2.5</button>
          </fieldset>
          {playableOnly && <span role="status" className="text-sm">最佳人數未確認，僅依可玩人數及其他條件抽選</span>}
          {!eligible.length && <span role="status" className="text-sm">沒有符合且資料完整的遊戲可抽選</span>}
          <button type="button" onClick={pickOne} disabled={!locationReady || !eligible.length} className="collection-primary"><Shuffle size={18} aria-hidden="true" />幫我選一款</button>
        </div>
      </div>

      <details className="mx-auto max-w-7xl px-5 pb-3 text-sm sm:px-8" open={comparing} onToggle={event => setComparing(event.currentTarget.open)}>
        <summary className="min-h-11 cursor-pointer content-center underline">比較遊戲</summary>
        <p>選擇最多三款遊戲進行比較。</p>
        <Link className="inline-flex min-h-11 items-center underline" href="/knowledge/records#comparison-records">已保存的比較決定</Link>
      </details>
      {comparing && candidates.length > 0 && <GameComparison games={candidates} remove={id=>setCandidates(current=>current.filter(game=>game.pageId!==id))} />}
      {/* Game Grid */}
      {showEmptySearch ? (
        <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 p-8">
          <p className="text-sm text-ink-muted">找不到符合「{searchTerm}」的桌遊，換個關鍵字試試？</p>
          <button
            type="button"
            onClick={() => setSearchTerm("")}
            className="btn-euro rounded-lg px-4 py-2 text-xs"
          >
            清除搜尋
          </button>
          <button type="button" onClick={resetFilters} className="collection-reset">重設所有條件</button>
        </div>
      ) : filteredGames.length === 0 ? (
        <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 p-8">
          <p className="text-sm text-ink-muted">沒有符合篩選條件的遊戲。</p>
          <button type="button" onClick={resetFilters} className="collection-reset">重設所有條件</button>
        </div>
      ) : (
        <div className="mx-auto max-w-7xl">{[false,true].map(uncertain => {
          const group = filteredGames.filter(game => Boolean(missing(game)) === uncertain);
          if (!group.length) return null;
          return <section key={String(uncertain)}><h3 className="px-6 font-semibold">{uncertain ? "資料不足，可能符合" : "符合條件"}</h3>
            <div data-testid={uncertain ? "possible-game-grid" : "game-grid-section"} className={getContainerClass(viewMode)}>
              {group.map(game => <div key={game.pageId}>{uncertain && <p className="text-sm">缺少{missing(game)}</p>}<GameCard game={game} collectionSearch={collectionSearch} mode={viewMode} />
                {comparing && <button aria-label={`${candidates.some(item=>item.pageId===game.pageId) ? "已加入比較" : "加入比較"}${game.chineseName || game.name}`} className="min-h-11 text-sm underline" disabled={candidates.length>=3 || candidates.some(item=>item.pageId===game.pageId)} onClick={()=>setCandidates(current=>current.length<3 && !current.some(item=>item.pageId===game.pageId) ? [...current,game] : current)}>
                  {candidates.some(item=>item.pageId===game.pageId) ? "已加入比較" : "加入比較"}
                </button>}</div>)}
            </div></section>;
        })}</div>
      )}

      {/* Low-profile footer admin entry */}
      <footer className="border-t border-grid-line bg-parchment-light/60 px-6 py-4">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 text-xs text-ink-muted">
          <span>桌遊拾間 · 私人館藏與聚會索引</span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={adminChecking}
              onClick={handleAdminEntry}
              className="collection-admin inline-flex min-h-11 items-center gap-1.5 px-2 text-xs text-ink-muted hover:text-ink transition-colors"
            >
              <LockKeyhole size={14} aria-hidden="true" />
              {isAdmin ? "鎖定" : "管理員登入"}
            </button>
            {lockError && <p role="alert" className="text-xs text-wax-red">{lockError}</p>}
          </div>
        </div>
        <dialog
          ref={adminDialog}
          aria-labelledby="collection-login-title"
          className="card-euro m-auto w-[min(90vw,24rem)] rounded-lg p-5 backdrop:bg-black/40"
          onCancel={event => { if (adminChecking) event.preventDefault(); }}
          onClose={() => {
            ++adminAuthRequest.current;
            setAdminChecking(false);
            setLoginPassword("");
            setLoginError("");
          }}
        >
          <form onSubmit={async event => {
            event.preventDefault();
            if (!loginPassword || adminChecking) return;
            const version = ++adminAuthRequest.current;
            setAdminChecking(true);
            setLoginError("");
            try {
              const valid = await verifyCollectionAdmin(loginPassword);
              if (version !== adminAuthRequest.current) return;
              if (!valid) {
                setLoginError("管理密碼不正確，請重新輸入。");
                return;
              }
              setIsAdmin(true);
              adminDialog.current?.close();
            } catch {
              if (version === adminAuthRequest.current) setLoginError("無法完成管理登入，請稍後重試。");
            } finally {
              if (version === adminAuthRequest.current) setAdminChecking(false);
            }
          }}>
            <h2 id="collection-login-title" className="text-xl font-semibold">管理員登入</h2>
            <p className="mt-2 text-sm text-ink-muted">登入後可管理桌遊、戰績、團務與規則庫。此瀏覽器會保留登入 30 天。</p>
            <label className="mt-4 block text-sm">
              管理員密碼
              <input
                className="input-euro mt-2 min-h-11 w-full rounded-lg px-3"
                type="password"
                autoComplete="current-password"
                required
                value={loginPassword}
                onChange={event => setLoginPassword(event.target.value)}
              />
            </label>
            {loginError && <p className="mt-3 text-sm text-wax-red" role="alert">{loginError}</p>}
            <div className="mt-4 flex justify-end gap-3">
              <button type="button" className="btn-euro min-h-11 rounded-lg px-3" disabled={adminChecking} onClick={() => adminDialog.current?.close()}>取消</button>
              <button type="submit" className="btn-euro-primary min-h-11 rounded-lg px-3" disabled={adminChecking}>
                {adminChecking ? "驗證中…" : "登入"}
              </button>
            </div>
          </form>
        </dialog>
      </footer>

      {/* Scroll to top */}
      {showScrollTop ? (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="返回頂端"
          className="collection-scroll-top fixed bottom-4 right-4 h-11 w-11 rounded-full bg-parchment text-ink shadow-euro border border-grid-line hover:border-brass transition-colors"
        >
          ↑
        </button>
      ) : null}
      
      {/* Picker Modal */}
      {pickerOpen && pickedGame && (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center bg-[#090c10]/75 backdrop-blur-[2px] p-4 transition-opacity duration-200 ${
            pickerVisible ? "opacity-100" : "opacity-0"
          }`}
          onClick={closePicker}
        >
          <div
            className={`max-h-[85vh] w-full max-w-md transform overflow-y-auto bg-parchment-light p-6 shadow-euro-lg transition-all duration-200 brass-border ${
              pickerVisible ? "scale-100" : "scale-95"
            }`}
            onClick={(e) => e.stopPropagation()}
            role="dialog" aria-modal="true" aria-labelledby="picked-game-title"
          >
            {pickedGame.image && (
              <div className="relative mb-4 aspect-[3/2] w-full overflow-hidden vintage-frame">
                <Image
                  src={pickedGame.image}
                  alt={pickedGame.name}
                  fill
                  className="object-contain"
                  sizes="(max-width: 768px) 100vw, 400px"
                />
              </div>
            )}
            <h2 id="picked-game-title" className="font-heading text-xl font-bold text-ink">{decodeHtmlEntities(pickedGame.chineseName) || decodeHtmlEntities(pickedGame.name)}</h2>
            {pickedGame.chineseName && (
              <p className="mt-1 text-sm text-ink-muted">{decodeHtmlEntities(pickedGame.name)}</p>
            )}
            <div className="mt-4 flex flex-wrap gap-3 text-sm text-ink-light">
              {pickedGame.minPlayers > 0 && pickedGame.maxPlayers > 0 && (
                <span className="rounded-full border border-grid-line bg-parchment px-2.5 py-1">
                  👥 {pickedGame.minPlayers}-{pickedGame.maxPlayers}人
                </span>
              )}
              {pickedGame.playTime ? (
                <span className="rounded-full border border-grid-line bg-parchment px-2.5 py-1">⏱ {pickedGame.playTime}分</span>
              ) : null}
              {formatComplexity(pickedGame.complexity, "") ? (
                <span className="rounded-full border border-grid-line bg-parchment px-2.5 py-1">⚖ {formatComplexity(pickedGame.complexity, "")}</span>
              ) : null}
              {pickedGame.rating ? (
                <span className="rounded-full border border-grid-line bg-parchment px-2.5 py-1">⭐ {pickedGame.rating.toFixed(1)}</span>
              ) : null}
            </div>
            <p className="mt-4 text-sm text-ink-muted">{pickRange.length ? `抽選範圍：${pickRange.join("・")}` : "全收藏隨機"}</p>
            {playableOnly && <p className="mt-2 text-sm">最佳人數未確認 · 僅符合可玩人數及其他條件</p>}
            <p className="mt-2 text-sm">{occasions[pickedGame.bggId] && ("適合 · " + occasions[pickedGame.bggId] + " ／ ")}遊玩 {pickedGame.playTime ? pickedGame.playTime + " 分" : "時間未知"} · 含教學時間未確認</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href={`/games/${encodeURIComponent(pickedGame.pageId)}${collectionSearch ? `?${collectionSearch}` : ""}`}
                onClick={closePicker} className="btn-euro-primary flex-1 whitespace-nowrap rounded-lg px-4 py-2.5 text-center text-sm">
                看這款
              </Link>
              <button
                type="button"
                onClick={repick}
                className="btn-euro-primary flex-1 whitespace-nowrap rounded-lg px-2 py-2.5 text-sm"
              >
                🎲 換一個
              </button>
              <button
                type="button"
                onClick={closePicker}
                className="btn-euro flex-1 rounded-lg px-4 py-2.5 text-sm"
              >
                關閉
              </button>
            </div>
            <GameRulesEntry exactOnly names={[pickedGame.name]} bggId={pickedGame.bggId} />
            <SpotifyMusicRecommendation game={pickedGame} />
          </div>
        </div>
      )}
    </main>
  );
}
