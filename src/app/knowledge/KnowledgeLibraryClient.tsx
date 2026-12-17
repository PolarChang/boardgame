"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BookOpen, Bookmark, Plus } from "lucide-react";
import type { KnowledgeGameSummary } from "@/lib/rules-knowledge";
import "./knowledge.css";

type CollectionMeta = {
  pageId: string;
  name: string;
  chineseName?: string;
  designer?: string;
  image?: string;
  minPlayers?: number;
  maxPlayers?: number;
  playTime?: number;
  complexity?: number;
};

const OPTIMIZED_HOSTS = new Set(["cf.geekdo-images.com", "boardgamegeek.com"]);

function isOptimizable(url?: string): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && OPTIMIZED_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

function normalizeName(name: string) {
  return name.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
}

export interface KnowledgeLibraryClientProps {
  initialGames?: KnowledgeGameSummary[] | null;
  initialCollection?: CollectionMeta[];
}

export default function KnowledgeLibraryClient({
  initialGames = null,
  initialCollection = [],
}: KnowledgeLibraryClientProps) {
  const [games, setGames] = useState<KnowledgeGameSummary[] | null>(initialGames);
  const [collection, setCollection] = useState<CollectionMeta[]>(initialCollection);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const restore = () =>
      setQuery(new URLSearchParams(window.location.search).get("q") || "");
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);

  function search(value: string) {
    setQuery(value);
    const url = new URL(window.location.href);
    if (value) url.searchParams.set("q", value);
    else url.searchParams.delete("q");
    window.history.replaceState(window.history.state, "", url);
  }

  useEffect(() => {
    const controller = new AbortController();
    const shouldFetchGames = attempt > 0 || initialGames === null;
    const shouldFetchCollection = attempt > 0 || initialCollection.length === 0;

    if (shouldFetchGames) {
      setError("");
      setGames(null);

      fetch("/api/rules/knowledge/games?public=1", { signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) throw new Error("暫時無法讀取公開規則庫。");
          const data = await response.json();
          if (
            !Array.isArray(data.games) ||
            data.games.some(
              (game: KnowledgeGameSummary) =>
                !game || typeof game.id !== "string" || typeof game.name !== "string"
            )
          ) {
            throw new Error("規則庫資料格式不完整。");
          }
          if (!controller.signal.aborted) setGames(data.games);
        })
        .catch(() => {
          if (!controller.signal.aborted) setError("暫時無法讀取公開規則庫。");
        });
    }

    // Optional enrichment from collection (never blocks rulebook library)
    if (shouldFetchCollection) {
      fetch("/api/games", { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : []))
        .then((items: CollectionMeta[]) => {
          if (!controller.signal.aborted && Array.isArray(items)) {
            setCollection(items);
          }
        })
        .catch(() => {});
    }

    return () => controller.abort();
  }, [attempt, initialCollection.length, initialGames]);

  const collectionByName = useMemo(() => {
    const map = new Map<string, CollectionMeta>();
    for (const item of collection) {
      if (item.name) map.set(normalizeName(item.name), item);
      if (item.chineseName) map.set(normalizeName(item.chineseName), item);
    }
    return map;
  }, [collection]);

  const needle = normalizeName(query);
  const results = games?.filter((game) =>
    [game.name, game.chineseName, ...(game.aliases ?? [])].some(
      (name) => name && normalizeName(name).includes(needle)
    )
  );

  return (
    <main className="knowledge-page knowledge-library mx-auto max-w-5xl px-4 py-8 sm:px-8">
      <header className="knowledge-dossier mb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="knowledge-eyebrow">ARCHIVAL RULEBOOK LIBRARY</p>
            <h1 className="mt-1 font-heading text-3xl font-bold text-ink">
              規則庫
            </h1>
            <p className="mt-1.5 text-sm text-ink-light">
              核對範圍依條目而異。已核對會標明查證內容，僅附來源可自行查閱，未核對請先對照原書。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              className="btn-euro inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3.5 text-sm"
              href="/knowledge/records"
            >
              <Bookmark size={15} aria-hidden="true" />
              <span>我的紀錄</span>
            </Link>
            <Link
              className="btn-euro-primary inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3.5 text-sm"
              href="/knowledge/admin"
            >
              <Plus size={15} aria-hidden="true" />
              <span>加入規則資料</span>
            </Link>
          </div>
        </div>
      </header>

      <section className="knowledge-library-search" aria-label="尋找規則">
        <label className="block font-semibold" htmlFor="library-search">
          搜尋遊戲
        </label>
        <div className="mt-2 flex items-center gap-3">
          <input
            id="library-search"
            name="q"
            type="search"
            autoComplete="off"
            placeholder="輸入中文或英文遊戲名稱…"
            className="input-euro min-h-11 min-w-0 flex-1 rounded-lg px-3"
            value={query}
            onChange={(event) => search(event.target.value)}
          />
          {query && (
            <button
              type="button"
              className="knowledge-link shrink-0 px-2 underline"
              onClick={() => search("")}
            >
              清除搜尋
            </button>
          )}
        </div>
      </section>

      {error ? (
        <div className="knowledge-panel knowledge-error my-5 rounded-lg p-5">
          <p role="alert">{error} 請檢查連線後重試，搜尋內容會保留。</p>
          <button
            type="button"
            className="btn-euro mt-3 rounded-lg px-4"
            onClick={() => setAttempt((value) => value + 1)}
          >
            重新載入規則庫
          </button>
        </div>
      ) : !games ? (
        <p role="status" className="my-5">
          正在載入規則庫…
        </p>
      ) : (
        <section className="mt-6" aria-label="規則搜尋結果">
          <p role="status" className="knowledge-muted text-sm">
            {query.trim()
              ? `找到 ${results?.length || 0} 款遊戲`
              : `共 ${games.length} 款典藏規則書可閱讀`}
          </p>
          {!results?.length ? (
            <div className="knowledge-empty mt-4">
              <h2 className="font-semibold">
                {games.length ? "找不到符合的遊戲" : "目前還沒有可閱讀的規則"}
              </h2>
              <p className="mt-2 leading-7">
                {games.length
                  ? "試試較短的名稱，或清除搜尋查看所有遊戲。"
                  : "你可以先回到遊戲收藏，或稍後再來查看。"}
              </p>
              {games.length ? (
                <button
                  type="button"
                  className="knowledge-link mt-3 px-3 underline"
                  onClick={() => search("")}
                >
                  查看所有遊戲
                </button>
              ) : (
                <Link
                  className="knowledge-link mt-3 inline-flex min-h-11 items-center underline"
                  href="/"
                >
                  前往找遊戲
                </Link>
              )}
            </div>
          ) : (
            <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {results.map((game) => {
                const matched =
                  (game.chineseName &&
                    collectionByName.get(normalizeName(game.chineseName))) ||
                  collectionByName.get(normalizeName(game.name));
                const displayName = game.chineseName || game.name;
                const readerHref = `/knowledge/${encodeURIComponent(game.id)}/reader${
                  query ? `?${new URLSearchParams({ library: query })}` : ""
                }`;
                const questionsHref = `/knowledge/${encodeURIComponent(game.id)}/reader/questions`;
                return (
                  <li key={game.id} className="knowledge-book-card">
                    <Link
                      aria-label={[game.chineseName, game.name]
                        .filter(Boolean)
                        .join(" ")}
                      href={readerHref}
                      className="flex items-start gap-4"
                    >
                      {isOptimizable(matched?.image) ? (
                        <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-grid-line bg-parchment-dark">
                          <Image
                            src={matched.image}
                            alt=""
                            fill
                            sizes="64px"
                            className="object-cover"
                          />
                        </div>
                      ) : (
                        <div className="knowledge-book-monogram" aria-hidden="true">
                          {displayName.slice(0, 1)}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <strong className="block font-heading text-lg font-bold leading-snug text-ink">
                          {displayName}
                        </strong>
                        {game.chineseName && game.chineseName !== game.name && (
                          <span className="knowledge-muted mt-0.5 block truncate text-sm">
                            {game.name}
                          </span>
                        )}
                        {(matched?.designer || game.publisher) && (
                          <span className="knowledge-muted mt-1 block truncate text-xs">
                            {[matched?.designer, game.publisher]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        )}
                      </div>
                    </Link>

                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-grid-line/70 pt-3">
                      <div className="flex flex-wrap gap-1.5">
                        {matched?.minPlayers && matched?.maxPlayers ? (
                          <span className="knowledge-stat-pill">
                            {matched.minPlayers}–{matched.maxPlayers} 人
                          </span>
                        ) : null}
                        {matched?.playTime ? (
                          <span className="knowledge-stat-pill">
                            {matched.playTime} 分
                          </span>
                        ) : null}
                        {matched?.complexity ? (
                          <span className="knowledge-stat-pill">
                            ★ {matched.complexity.toFixed(1)}
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-3 text-sm">
                        <Link
                          href={questionsHref}
                          className="knowledge-link inline-flex min-h-11 items-center text-xs underline"
                        >
                          問細節
                        </Link>
                        <Link
                          href={readerHref}
                          className="knowledge-link inline-flex min-h-11 items-center gap-1 font-semibold"
                        >
                          <BookOpen size={14} aria-hidden="true" />
                          <span>閱讀規則 →</span>
                        </Link>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </main>
  );
}
