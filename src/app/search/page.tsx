"use client";

import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import type { EditorialDocument } from "@/lib/editorial";
import { parseDesigners } from "@/lib/designer";
import {
  clearCachedSiteSearchCatalog,
  createSearchEntry,
  getCachedSiteSearchCatalog,
  normalizeSearchText,
  setCachedSiteSearchCatalog,
  type SiteSearchEntry as Entry,
} from "@/lib/site-search-cache";
import { readKnowledgeRecords } from "@/lib/knowledge-records";
import { readReadingNotes } from "@/lib/reading-notes";
import { readDecisions } from "@/lib/collection-comparison";

type Game = {
  id: string;
  name: string;
  chineseName?: string;
  aliases?: string[];
  designer?: string[];
};

type CollectionGame = {
  pageId: string;
  name: string;
  chineseName?: string;
  designer?: string;
  description?: string;
  comment?: string;
};

const FALLBACK_CONCURRENCY = 6;

function localEntries(storage: Storage) {
  const answers = readKnowledgeRecords(storage);
  const notes = readReadingNotes(storage);
  const { decisions, results, invalid } = readDecisions(storage);
  const entries: Entry[] = [
    ...answers.records.map((item) =>
      createSearchEntry({
        title: item.message.question,
        topic: item.gameName,
        kind: "已保存答案",
        content: item.message.answer.answer,
        href: `/knowledge/records?id=${item.id}`,
      })
    ),
    ...notes.notes.map((note) =>
      createSearchEntry({
        title: note.text,
        topic: note.gameName,
        kind: "閱讀筆記",
        content: note.version,
        href: `/knowledge/records#note-${note.id}`,
      })
    ),
    ...decisions.map((item) =>
      createSearchEntry({
        title: item.reason,
        topic: item.games.map((game) => game.name).join("、"),
        kind: "比較決定",
        content: [
          ...item.games.flatMap((game) => Object.values(game.values)),
          ...results
            .filter((outcome) => outcome.decision === item.id)
            .map((outcome) => outcome.text),
        ].join(" "),
        href: `/knowledge/records#${item.id}`,
      })
    ),
  ];
  return { entries, invalid: Boolean(answers.invalid || notes.invalid || invalid) };
}

async function fetchJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal, cache: "no-store" });
  if (!response.ok) throw Object.assign(new Error(`HTTP ${response.status}`), { status: response.status });
  return response.json() as Promise<T>;
}

async function fetchKnowledgeEntriesFallback(
  signal: AbortSignal
): Promise<{ entries: Entry[]; errors: string[] }> {
  const entries: Entry[] = [];
  const errors: string[] = [];
  const { games } = await fetchJson<{ games: Game[] }>(
    "/api/rules/knowledge/games?public=1",
    signal
  );
  let index = 0;
  async function nextGame() {
    while (index < games.length && !signal.aborted) {
      const game = games[index++];
      const topic = game.chineseName || game.name;
      const href = `/knowledge/${encodeURIComponent(game.id)}/reader`;
      const designers = Array.isArray(game.designer)
        ? game.designer.flatMap((d) => parseDesigners(d))
        : [];
      entries.push(
        createSearchEntry({
          title: topic,
          topic,
          kind: "規則書",
          content: [game.name, ...(game.aliases ?? [])].join(" "),
          href,
          ...(designers.length ? { designers } : {}),
        })
      );
      try {
        const { document } = await fetchJson<{ document: EditorialDocument }>(
          `/api/rules/knowledge/games/${encodeURIComponent(game.id)}/editorial?public=1`,
          signal
        );
        for (const block of document.blocks) {
          if (block.kind !== "規則" && block.kind !== "FAQ") continue;
          entries.push(
            createSearchEntry({
              title: block.fields.標題 || block.fields.問題 || block.id,
              topic,
              kind: block.kind,
              content: Object.values(block.fields).join(" "),
              href: href + "?" + new URLSearchParams({ block: block.id }),
              ...(designers.length ? { designers } : {}),
            })
          );
        }
      } catch {
        errors.push(topic);
      }
    }
  }
  const workerCount = Math.min(FALLBACK_CONCURRENCY, games.length);
  await Promise.all(Array.from({ length: workerCount }, () => nextGame()));
  return { entries, errors };
}

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [designer, setDesigner] = useState("");
  const [catalog, setCatalog] = useState<Entry[]>(
    () => getCachedSiteSearchCatalog() ?? []
  );
  const [catalogLoaded, setCatalogLoaded] = useState(() =>
    Boolean(getCachedSiteSearchCatalog())
  );
  const [personal, setPersonal] = useState<Entry[]>([]);
  const [localError, setLocalError] = useState("");
  const [problems, setProblems] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [attempt, retry] = useState(0);

  const deferredQuery = useDeferredValue(query);
  const searching = Boolean(query.trim() || designer);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlDesigner = params.get("designer");
      setQuery(sessionStorage.getItem("site-search-query") || "");
      setDesigner(urlDesigner ?? sessionStorage.getItem("site-search-designer") ?? "");
    } catch {}
  }, []);

  function search(value: string) {
    setQuery(value);
    try {
      sessionStorage.setItem("site-search-query", value);
    } catch {}
  }

  function selectDesigner(value: string) {
    setDesigner(value);
    try {
      sessionStorage.setItem("site-search-designer", value);
    } catch {}
  }

  useEffect(() => {
    if (!searching) return;
    function loadPersonal() {
      try {
        const data = localEntries(localStorage);
        setPersonal(data.entries);
        setLocalError(data.invalid ? "部分本機紀錄格式無法辨識。" : "");
      } catch {
        setPersonal([]);
        setLocalError("無法讀取本機紀錄。");
      }
    }
    loadPersonal();
    window.addEventListener("storage", loadPersonal);
    return () => window.removeEventListener("storage", loadPersonal);
  }, [searching, attempt]);

  useEffect(() => {
    const forceRefresh = attempt > 0;
    const cached = forceRefresh ? null : getCachedSiteSearchCatalog();
    if (cached) {
      setCatalog(cached);
      setCatalogLoaded(true);
      return;
    }

    const controller = new AbortController();
    const signal = controller.signal;

    async function load() {
      setBusy(true);
      setProblems([]);
      const entries: Entry[] = [];
      const errors: string[] = [];

      const publishAvailable = () => {
        if (!signal.aborted && entries.length) setCatalog([...entries]);
      };
      await Promise.all([
        (async () => {
          try {
            const games = await fetchJson<CollectionGame[]>("/api/games", signal);
            for (const game of games) {
              const designers = parseDesigners(game.designer);
              entries.push(
                createSearchEntry({
                  title: game.chineseName || game.name,
                  topic: "收藏",
                  kind: "遊戲",
                  content: [game.name, game.description, game.comment]
                    .filter(Boolean)
                    .join(" "),
                  href: `/games/${encodeURIComponent(game.pageId)}`,
                  ...(designers.length ? { designers } : {}),
                })
              );
            }
          } catch {
            errors.push("收藏");
          } finally {
            publishAvailable();
          }
        })(),
        (async () => {
          const timeout = AbortSignal.timeout(8000);
          const indexSignal = AbortSignal.any([signal, timeout]);
          try {
            const indexUrl = forceRefresh
              ? "/api/search/knowledge?refresh=1"
              : "/api/search/knowledge";
            const aggregated = await fetchJson<{
              entries: Omit<Entry, "searchText">[];
              errors: string[];
            }>(indexUrl, indexSignal);
            for (const item of aggregated.entries ?? []) {
              entries.push(createSearchEntry(item));
            }
            for (const err of aggregated.errors ?? []) {
              errors.push(err);
            }
          } catch (error) {
            const status = (error as { status?: number })?.status;
            if (status === 404) {
              try {
                const fallback = await fetchKnowledgeEntriesFallback(indexSignal);
                entries.push(...fallback.entries);
                errors.push(...fallback.errors);
              } catch {
                errors.push(timeout.aborted ? "公開規則庫讀取逾時" : "公開規則庫");
              }
            } else {
              errors.push(timeout.aborted ? "公開規則庫讀取逾時" : "公開規則庫");
            }
          } finally {
            publishAvailable();
          }
        })(),
      ]);

      if (!signal.aborted) {
        setCatalog(entries);
        setCatalogLoaded(true);
        setProblems(errors);
        setBusy(false);
        if (errors.length === 0) {
          setCachedSiteSearchCatalog(entries);
        } else {
          clearCachedSiteSearchCatalog();
        }
      }
    }

    void load();
    return () => controller.abort();
  }, [attempt]);

  const designerOptions = useMemo(() => {
    const names = new Set<string>();
    for (const item of catalog) {
      for (const name of item.designers ?? []) {
        names.add(name);
      }
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b, "zh-TW"));
  }, [catalog]);

  const results = useMemo(() => {
    if (!searching) return [];
    const needle = normalizeSearchText(deferredQuery);
    const combined = designer ? catalog : [...personal, ...catalog];
    return combined
      .filter((item) => {
        if (designer && !item.designers?.includes(designer)) return false;
        if (!needle) return true;
        return item.searchText.includes(needle);
      })
      .sort(
        (a, b) =>
          a.topic.localeCompare(b.topic, "zh-TW") ||
          a.title.localeCompare(b.title, "zh-TW")
      );
  }, [searching, deferredQuery, designer, personal, catalog]);

  return (
    <main className="mx-auto max-w-4xl px-5 py-8">
      <h1 className="text-3xl font-semibold">全站搜尋</h1>
      <div className="my-5 flex flex-col gap-4 sm:flex-row sm:items-end">
        <label className="block flex-1">
          搜尋遊戲、規則內文與本機紀錄
          <input
            type="search"
            className="input-euro mt-2 block min-h-11 w-full rounded border p-3"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <label className="block sm:w-56">
          作者
          <select
            aria-label="作者"
            className="input-euro mt-2 block min-h-11 w-full rounded border p-3"
            value={designer}
            disabled={!catalogLoaded && !designerOptions.length}
            onChange={(e) => selectDesigner(e.target.value)}
          >
            <option value="">
              {!catalogLoaded && !designerOptions.length
                ? "載入作者中…"
                : designerOptions.length
                  ? "全部作者"
                  : "尚無已整理作者"}
            </option>
            {designerOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
      </div>
      {searching && (
        <>
          {(localError || problems.length > 0) && (
            <div role="status">
              {localError}{" "}
              {problems.length > 0 && `部分資料無法讀取：${problems.join("、")}`}{" "}
              <button
                className="min-h-11 underline"
                onClick={() => retry((n) => n + 1)}
              >
                重新讀取
              </button>
            </div>
          )}
          <p role="status">
            {busy
              ? results.length ? "已顯示可用結果，其他資料載入中…" : "正在讀取搜尋資料…"
              : results.length
                ? `找到 ${results.length} 筆`
                : "已讀取的資料中沒有符合的結果。"}
          </p>
          <ul>
            {results.map((item) => (
              <li key={item.href} className="border-b border-grid-line py-3">
                <p className="text-sm text-ink-light">
                  {item.kind} · {item.topic}
                  {item.designers?.length ? ` · 作者：${item.designers.join("、")}` : ""}
                </p>
                <Link
                  className="inline-block min-h-11 break-words py-2 underline"
                  href={item.href}
                >
                  {item.title}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}
