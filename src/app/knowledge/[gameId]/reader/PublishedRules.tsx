"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, FileText } from "lucide-react";
import EditorialCommunity from "@/components/EditorialCommunity";
import EditorialDraftPreview from "@/components/EditorialDraftPreview";
import EditorialConversation from "@/components/EditorialConversation";
import {
  BeginnerQuickStartTop,
  BeginnerSampleTurn,
  BeginnerSetupAndScoring,
} from "@/components/BeginnerRuleGuide";
import AdminPilotVideoCard from "@/components/AdminPilotVideoCard";
import InlineRuleVisuals from "@/components/InlineRuleVisuals";
import PlayerRuleImages from "@/components/PlayerRuleImages";
import { getRuleBeginnerGuide } from "@/lib/rule-beginner-guide";
import { recentReadingKey } from "@/lib/recent-reading";
import ReadingNoteEditor from "@/components/ReadingNoteEditor";
import PlayerRulesOverview, {
  OTHER_CHAPTER_CATEGORY,
  OVERVIEW_CHAPTERS,
} from "@/components/PlayerRulesOverview";
import { flowParts } from "@/lib/editorial-flow";
import { addTrismegistusReaderNotes } from "@/lib/trismegistus-reader-notes";
import { ids, pages, type EditorialDocument } from "@/lib/editorial";
import {
  formatDisplayVersion,
  hasFullRulesQueryParams,
  pdfPageLink,
  reconcileRestoredLocationSearch,
  resolveInitialPendingId,
} from "@/lib/editorial-reader";
import "../../knowledge.css";

type View = "rules" | "source" | "questions" | "community";
type Release = {
  document: EditorialDocument | null;
  version: string;
  pending_versions?: { id: string; submitted_at: string }[];
};

const hegemonyRecapTitles: Record<string, string> = {
  "公司有罷工標記時，工人階級還能把自己在這間公司的工人指派到別處嗎？": "罷工時能調走工人嗎？",
  "公司有罷工標記時，能用一般出售公司行動賣掉它嗎？": "罷工公司能出售嗎？",
  "罷工結算時，帶有罷工標記的公司已無工人且停止運作，工人階級還會拿到影響力嗎？": "罷工公司停業後還拿得到影響力嗎？",
  "如果一間帶有工人階級員工空位的中產階級公司，因為中產工人被調離而沒有中產階級工人運營，工人階級在判斷「示威」條件時，應將該空位算入可用空位嗎？": "示威時，停業中產公司的空位算嗎？",
  "如果IMF干預導致公營公司被出售，國家的儲存上限因此降低，且擁有的資源超過新上限時怎麼辦？": "IMF 介入後，超出容量的資源怎麼辦？",
};

const titles: Record<View, string> = {
  rules: "查規則",
  source: "看原書",
  questions: "問細節",
  community: "規則討論",
};

export default function PublishedRules({ view }: { view: View }) {
  const { gameId } = useParams<{ gameId: string }>();
  return <PublishedRulesContent key={gameId} gameId={gameId} view={view} />;
}

function PublishedRulesContent({ gameId, view }: { gameId: string; view: View }) {
  const [release, setRelease] = useState<Release | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [libraryQuery, setLibraryQuery] = useState("");
  const [source, setSource] = useState({ block: "", page: "", version: "" });
  const [resumeNotice, setResumeNotice] = useState("");
  const restoreY = useRef<number | null>(null);
  const [readingSearch, setReadingSearch] = useState("");
  const [fullRulesOpen, setFullRulesOpen] = useState(false);
  const [activeSearchQuery, setActiveSearchQuery] = useState("");
  const [tocChapterRequest, setTocChapterRequest] = useState<{
    category: string;
    seq: number;
  } | null>(null);
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [highlightedTermId, setHighlightedTermId] = useState("");
  const glossaryScrollCleanupRef = useRef<(() => void) | null>(null);
  const [pendingId, setPendingId] = useState("");
  const [pendingRelease, setPendingRelease] = useState<Release | null>(null);
  const [pendingError, setPendingError] = useState("");

  const base = `/knowledge/${encodeURIComponent(gameId)}/reader`;
  const readingRelease = pendingId ? pendingRelease : release;

  useEffect(() => {
    if (!release?.document || !release.version || pendingId || new URLSearchParams(window.location.search).has("pending")) return;
    const title = release.document.blocks.find(block=>block.kind==="文件")?.fields.遊戲 || gameId;
    const readable = formatDisplayVersion(release.document, release.version);
    try {sessionStorage.setItem(recentReadingKey,JSON.stringify({gameId,title,version:release.version,...(readable ? {displayVersion:readable} : {}),view}));} catch {}
  },[gameId,pendingId,release,view]);

  const positionKey = useCallback(
    (version: string, target: View) => `knowledge-reading:v1:${JSON.stringify([gameId, version, target])}`,
    [gameId]
  );

  useEffect(() => {
    const initialParams = new URLSearchParams(window.location.search);
    setLibraryQuery(initialParams.get("library") || "");
    setSource({
      block: initialParams.get("block") || "",
      page: initialParams.get("page") || "",
      version: initialParams.get("version") || "",
    });

    const controller = new AbortController();
    setError("");
    setRelease(null);

    fetch(`/api/rules/knowledge/games/${encodeURIComponent(gameId)}/editorial?public=1`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (response.status === 404) return { document: null, version: "" };
        if (!response.ok) throw new Error("暫時無法載入規則。");
        return response.json();
      })
      .then(async (data: Release) => {
        if (gameId === "bgg-281442" && data.document) {
          data = { ...data, document: addTrismegistusReaderNotes(gameId, data.document) };
        }
        if (gameId === "bgg-321608" && data.document && data.document.blocks.some(block => block.kind === "來源" && block.id === "SRC-001" && block.fields.名稱 === "Hegemony_-_English_Rulebook_v1.2_-_Highlighted_Changes.pdf" && block.fields.版本 === "v1.2")) {
          const { default: entries } = await import("@/lib/hegemony-player-faq.json");
          const faqs = entries.map(entry => ({ kind: "FAQ", id: entry.id, fields: { 問題: entry.question, 適用情境: entry.scope || "", 短答: entry.summary || "", 答案: entry.answer, 來源: "SRC-001", PDF頁碼: entry.pages.join(", "), 擴充: "基本遊戲" } }));
          data = { ...data, document: { ...data.document, blocks: [...data.document.blocks, ...faqs] } };
        }
        if (controller.signal.aborted) return;
        try {
          const activeVersionKey = initialParams.get("pending") || data.version;
          const savedView = JSON.parse(sessionStorage.getItem(positionKey(activeVersionKey, view)) || "null");
          const savedReading = JSON.parse(sessionStorage.getItem(positionKey(activeVersionKey, "rules")) || "null");
          if (typeof savedReading?.search === "string") {
            setReadingSearch(savedReading.search);
          }

          const reconciled = reconcileRestoredLocationSearch(window.location.href, savedView);
          if (reconciled) {
            window.history.replaceState(window.history.state, "", reconciled.updatedUrl);
            restoreY.current = reconciled.restoredY;
          }

          const currentParams = new URLSearchParams(window.location.search);
          const resolvedPending = resolveInitialPendingId(
            view,
            Boolean(data.document),
            data.pending_versions,
            currentParams.get("pending") || ""
          );
          setPendingId(resolvedPending);
          setFullRulesOpen(hasFullRulesQueryParams(currentParams));
          setSource({
            block: currentParams.get("block") || "",
            page: currentParams.get("page") || "",
            version: currentParams.get("version") || "",
          });
        } catch {
          setResumeNotice("瀏覽器無法恢復閱讀位置，仍可正常閱讀。");
        }
        setRelease(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("暫時無法載入規則。");
      });

    return () => controller.abort();
  }, [gameId, attempt, view, positionKey]);

  useEffect(() => {
    setPendingRelease(null);
    setPendingError("");
    if (!pendingId) return;

    const controller = new AbortController();
    fetch(
      `/api/rules/knowledge/games/${encodeURIComponent(gameId)}/editorial/pending?public=1&identifier=${encodeURIComponent(pendingId)}`,
      { cache: "no-store", signal: controller.signal }
    )
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "無法載入待審規則");
        return data;
      })
      .then((data) => {
        if (!controller.signal.aborted) setPendingRelease(data);
      })
      .catch((cause) => {
        if (!controller.signal.aborted) {
          setPendingError(cause instanceof Error ? cause.message : "無法載入待審規則");
        }
      });

    return () => controller.abort();
  }, [gameId, pendingId, attempt]);

  useEffect(() => {
    if (!readingRelease?.document) return;
    const key = positionKey(readingRelease.version, view);
    let frame = 0;

    const remember = () => {
      const expectedPath = view === "rules" ? base : `${base}/${view}`;
      if (window.location.pathname !== expectedPath) return;
      try {
        sessionStorage.setItem(key, JSON.stringify({ search: window.location.search, y: window.scrollY }));
      } catch {
        setResumeNotice("瀏覽器無法保留閱讀位置，離頁後可能需要重新定位。");
      }
    };

    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(remember);
    };
    const onClick = (event: MouseEvent) => {
      if ((event.target as Element)?.closest?.("a")) remember();
    };

    const restored = restoreY.current;
    restoreY.current = null;
    if (restored !== null) {
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => window.scrollTo({ top: restored, behavior: "instant" }));
      });
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("click", onClick, true);
    window.addEventListener("pagehide", remember);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("pagehide", remember);
    };
  }, [readingRelease, view, base, positionKey]);

  const libraryHref = libraryQuery ? `/knowledge?${new URLSearchParams({ q: libraryQuery })}` : "/knowledge";

  function viewHref(target: View) {
    const path = target === "rules" ? base : `${base}/${target}`;
    const params = new URLSearchParams(target === "rules" ? readingSearch : "");
    params.delete("library");
    if (target !== "questions" && pendingId) {
      params.set("pending", pendingId);
    } else {
      params.delete("pending");
    }
    if (libraryQuery) {
      params.set("library", libraryQuery);
    }
    return params.size ? `${path}?${params}` : path;
  }

  const document = readingRelease?.document;
  const docBlock = document?.blocks.find((block) => block.kind === "文件");
  const title = docBlock?.fields.遊戲;
  const displayVersion = formatDisplayVersion(document, readingRelease?.version);
  const beginnerGuide = getRuleBeginnerGuide(gameId);
  const overviewBlock = document?.blocks.find((item) => item.kind === "概覽" || item.kind === "教學");
  const overviewFields = [
    { label: "遊戲簡介", value: overviewBlock?.fields.簡介 || overviewBlock?.fields.內容 || docBlock?.fields.概覽 || docBlock?.fields.簡介 },
    { label: "勝利目標", value: overviewBlock?.fields.勝利目標 || docBlock?.fields.勝利目標 },
    { label: "核心循環", value: overviewBlock?.fields.核心循環 || docBlock?.fields.核心循環 },
    { label: "開局設置", value: overviewBlock?.fields.開局設置 || docBlock?.fields.開局設置 },
    { label: "配件一覽", value: overviewBlock?.fields.配件 || docBlock?.fields.配件 },
  ].filter(
    (item): item is { label: string; value: string } =>
      Boolean(item.value?.trim() && item.value.trim() !== "未確認") &&
      !(beginnerGuide && (item.label === "開局設置" || item.label === "遊戲簡介" || item.label === "勝利目標")) &&
      !(beginnerGuide?.coreLoop && item.label === "核心循環")
  );
  const block = source.block ? document?.blocks.find((item) => item.id === source.block) : undefined;
  const sources =
    document?.blocks.filter(
      (item) => item.kind === "來源" && (!source.block || (block && ids(block.fields.來源).includes(item.id)))
    ) || [];
  const ruleCount = document?.blocks.filter((item) => item.kind === "規則").length ?? 0;
  const faqCount = document?.blocks.filter((item) => item.kind === "FAQ").length ?? 0;
  const glossaryTerms = (document?.blocks ?? []).filter(
    (item) =>
      item.kind === "術語" &&
      (item.fields.中文?.trim() || item.fields.原文?.trim()) &&
      item.fields.中文?.trim() !== "未確認"
  );
  const primaryFlow = document?.blocks.find((item) => item.kind === "流程");
  const primaryFlowNodes =
    document && primaryFlow ? flowParts(document, primaryFlow.id).nodes : [];
  const coreCategories = new Set<string>(OVERVIEW_CHAPTERS.map((c) => c.category));
  const otherRulesCount =
    document?.blocks.filter(
      (b) => b.kind === "規則" && b.fields.大項 && !coreCategories.has(b.fields.大項)
    ).length ?? 0;
  const chapterCounts = [
    ...OVERVIEW_CHAPTERS.map((chapter) => ({
      id: chapter.id,
      numeral: chapter.numeral,
      title: chapter.title,
      category: chapter.category,
      count:
        chapter.category === "例外與 FAQ"
          ? (document?.blocks.filter(
              (b) =>
                (b.kind === "規則" && b.fields.大項 === chapter.category) ||
                (b.kind === "FAQ" && b.fields.狀態 === "已確認")
            ).length ?? 0)
          : (document?.blocks.filter(
              (b) => b.kind === "規則" && b.fields.大項 === chapter.category
            ).length ?? 0),
    })),
    ...(otherRulesCount > 0
      ? [
          {
            id: "chapter-v",
            numeral: "V",
            title: "配件與進階規則",
            category: OTHER_CHAPTER_CATEGORY,
            count: otherRulesCount,
          },
        ]
      : []),
  ];
  const autoGuideChapters = chapterCounts
    .filter((c) => c.count > 0)
    .slice(0, 5)
    .map((chapter) => ({
      ...chapter,
      highlights: (document?.blocks ?? [])
        .filter((b) =>
          chapter.category === OTHER_CHAPTER_CATEGORY
            ? b.kind === "規則" && b.fields.大項 && !coreCategories.has(b.fields.大項)
            : chapter.category === "例外與 FAQ"
              ? (b.kind === "規則" && b.fields.大項 === chapter.category) ||
                (b.kind === "FAQ" && b.fields.狀態 === "已確認")
              : b.kind === "規則" && b.fields.大項 === chapter.category
        )
        .slice(0, 3)
        .map((b) => b.fields.標題 || b.fields.問題 || ""),
    }));
  const hasQuickStart = Boolean(beginnerGuide) || overviewFields.length > 0 || autoGuideChapters.length > 0;
  const hideOuterToc = fullRulesOpen || Boolean(activeSearchQuery.trim());

  useEffect(() => {
    return () => {
      glossaryScrollCleanupRef.current?.();
      glossaryScrollCleanupRef.current = null;
    };
  }, []);

  function openGlossaryTerm(termId: string) {
    glossaryScrollCleanupRef.current?.();
    glossaryScrollCleanupRef.current = null;

    setGlossaryOpen(true);
    setHighlightedTermId(termId);

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const glossaryEl = window.document.getElementById("glossary");
        const target = glossaryEl?.querySelector(`[data-term-id="${termId}"]`);
        if (!glossaryEl || !(target instanceof HTMLElement)) return;
        target.scrollIntoView({ behavior: "auto", block: "start" });

        let active = true;
        const stop = () => {
          if (!active) return;
          active = false;
          resizeObserver?.disconnect();
          glossaryEl.removeEventListener("load", onAssetLoad, true);
          window.removeEventListener("wheel", stop);
          window.removeEventListener("touchstart", stop);
          window.removeEventListener("keydown", stop);
          window.clearTimeout(timer);
        };

        const onAssetLoad = () => {
          if (!active) return;
          // A later navigation (including assistive scrolling) may not emit wheel or touch events.
          const bounds = target.getBoundingClientRect();
          if (bounds.bottom <= 0 || bounds.top >= window.innerHeight) {
            stop();
            return;
          }
          target.scrollIntoView({ behavior: "auto", block: "start" });
        };

        const resizeObserver =
          typeof ResizeObserver !== "undefined" ? new ResizeObserver(onAssetLoad) : null;
        resizeObserver?.observe(glossaryEl);
        glossaryEl.addEventListener("load", onAssetLoad, true);
        window.addEventListener("wheel", stop, { passive: true });
        window.addEventListener("touchstart", stop, { passive: true });
        window.addEventListener("keydown", stop);
        const timer = window.setTimeout(stop, 2000);
        glossaryScrollCleanupRef.current = stop;
      });
    });
  }

  function openTocChapter(id: string, category: string) {
    setTocChapterRequest((prev) => ({ category, seq: (prev?.seq ?? 0) + 1 }));
    requestAnimationFrame(() => {
      window.document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function sourceLink(page: number, blockId: string) {
    const query = new URLSearchParams({
      page: String(page),
      block: blockId,
      version: readingRelease?.version || "",
      ...(pendingId ? { pending: pendingId } : {}),
      ...(libraryQuery ? { library: libraryQuery } : {}),
    });
    return `${base}/source?${query}`;
  }

  const updatePendingSelection = (nextPendingId: string) => {
    setPendingId(nextPendingId);
    const url = new URL(window.location.href);
    if (nextPendingId) {
      url.searchParams.set("pending", nextPendingId);
    } else {
      url.searchParams.delete("pending");
    }
    window.history.replaceState(window.history.state, "", url);
  };

  return (
    <main className="knowledge-page mx-auto max-w-6xl px-4 py-6 sm:px-8">
      <div className="mb-4">
        <Link
          className="knowledge-link inline-flex min-h-11 items-center underline"
          href={view === "rules" ? libraryHref : viewHref("rules")}
        >
          {view === "rules" ? "← 規則庫" : "← 查規則"}
        </Link>
      </div>

      <header className="knowledge-dossier mb-5">
        <p className="knowledge-eyebrow">ARCHIVAL RULEBOOK HANDBOOK</p>
        <h1 className="mt-1 font-heading text-3xl font-bold text-ink">
          {view === "rules" ? title || titles.rules : titles[view]}
        </h1>
        {view !== "rules" && title && (
          <p className="mt-1 text-sm text-ink-light">{title}</p>
        )}
        {document && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="knowledge-stat-pill knowledge-version">
              <span className="knowledge-version-tag">
                {pendingId ? "待審版本" : "公開正式版"}
              </span>
              {displayVersion && <strong className="min-w-0 break-words">{displayVersion}</strong>}
            </span>
            <span className="knowledge-stat-pill">
              規則卡 <strong>{ruleCount}</strong>
            </span>
            {faqCount > 0 && (
              <span className="knowledge-stat-pill">
                FAQ <strong>{faqCount}</strong> · 合計 {ruleCount + faqCount} 條
              </span>
            )}
          </div>
        )}
        {beginnerGuide && view === "rules" && document && (
          <nav
            aria-label="閱讀分流捷徑"
            data-testid="reader-intent-shortcuts"
            className="mt-3 flex flex-wrap items-center gap-2"
          >
            <a
              href="#beginner-setup"
              className="btn-euro-primary inline-flex min-h-11 items-center rounded-lg px-3.5 py-2 text-xs font-semibold"
            >
              第一次玩（設置與範例）
            </a>
            <button
              type="button"
              onClick={() => {
                const searchSection = window.document.getElementById("rule-search");
                searchSection?.scrollIntoView({ behavior: "smooth", block: "start" });
                const input = window.document.getElementById("rule-search-input");
                if (input instanceof HTMLInputElement) {
                  window.setTimeout(() => input.focus({ preventScroll: true }), 250);
                }
              }}
              className="btn-euro inline-flex min-h-11 items-center rounded-lg px-3.5 py-2 text-xs font-semibold"
            >
              玩到一半（搜尋、例外與計分）
            </button>
            <a
              href="#beginner-scoring"
              className="knowledge-link inline-flex min-h-11 items-center px-2 text-xs font-medium underline"
            >
              直跳計分表
            </a>
          </nav>
        )}
      </header>

      {resumeNotice && (
        <p role="status" className="my-3 text-sm">
          {resumeNotice}
        </p>
      )}
      {!!release?.pending_versions?.length && view !== "questions" && (
        <div className="my-4">
          {release.document ? (
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={Boolean(pendingId)}
                onChange={(event) =>
                  updatePendingSelection(event.target.checked ? release.pending_versions![0].id : "")
                }
              />
              查看待審規則
            </label>
          ) : (
            <p role="status">尚無正式版</p>
          )}
          {pendingId && release.pending_versions.length > 1 && (
            <label className="block text-sm">
              待審稿
              <select
                className="input-euro ml-3 rounded-lg px-3"
                value={pendingId}
                onChange={(event) => updatePendingSelection(event.target.value)}
              >
                {release.pending_versions.map((item, index) => (
                  <option key={item.id} value={item.id}>
                    待審稿 {index + 1} · {new Date(item.submitted_at).toLocaleDateString("zh-TW")}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      {error || pendingError ? (
        <div className="knowledge-panel knowledge-error my-5 rounded-lg p-5">
          <p role="alert">{error || pendingError} 請檢查連線後重試。</p>
          <button className="btn-euro mt-3 rounded-lg px-4" onClick={() => setAttempt((value) => value + 1)}>
            重新載入規則
          </button>
        </div>
      ) : !release || (pendingId && !pendingRelease) ? (
        <p role="status">正在載入規則…</p>
      ) : !document ? (
        <div className="knowledge-empty my-5">
          <h2 className="font-semibold">尚無正式版</h2>
          <p className="mt-2 leading-7">
            {view === "questions" ? "目前尚無正式版可供問細節，請先閱讀待審規則。" : "尚無可閱讀的規則。"}
          </p>
          <Link
            className="knowledge-link mt-3 inline-flex min-h-11 items-center underline"
            href={view === "questions" ? base : libraryHref}
          >
            {view === "questions" ? "查看規則" : "返回規則庫"}
          </Link>
        </div>
      ) : (
        <>
          {!!release.pending_versions?.length && view !== "questions" && <p className="text-sm text-ink-light">{pendingId ? "待審" : "正式版"}</p>}
          {pendingId && (
            <p className="mt-2 text-sm leading-7">
              此稿尚待審核。{release.document ? "問細節仍以正式版為依據。" : "目前可先閱讀與核對原書。"}
            </p>
          )}
          <nav className="knowledge-reader-navigation" aria-label="規則工具">
            {(Object.keys(titles) as View[]).map((target) => (
              <Link key={target} href={viewHref(target)} aria-current={view === target ? "page" : undefined}>
                {titles[target]}
              </Link>
            ))}
          </nav>
          {view === "rules" && (
            <div className={`knowledge-reader-layout mt-4 ${hideOuterToc ? "" : "has-toc"}`}>
              {!hideOuterToc && (
                <aside className="hidden lg:block" aria-label="手冊目錄">
                  <div className="knowledge-toc">
                    <p className="knowledge-eyebrow mb-2">HANDBOOK INDEX</p>
                    <nav className="space-y-1">
                      {hasQuickStart && (
                        <a href="#quick-start-guide" className="knowledge-toc-link font-medium">
                          <span>規則導讀</span>
                        </a>
                      )}
                      {beginnerGuide && (
                        <>
                          <a href="#beginner-setup" className="knowledge-toc-link pl-3 text-xs">
                            <span>開局設置步驟</span>
                          </a>
                          <a href="#beginner-scoring" className="knowledge-toc-link pl-3 text-xs">
                            <span>終局計分速查表</span>
                          </a>
                        </>
                      )}
                      {glossaryTerms.length > 0 && (
                        <a href="#glossary" className="knowledge-toc-link font-medium">
                          <span>開篇專有名詞對照</span>
                          <span className="text-xs">{glossaryTerms.length}</span>
                        </a>
                      )}
                      {primaryFlowNodes.length > 0 && (
                        <a href="#turn-flow-strip" className="knowledge-toc-link font-medium">
                          <span>回合流程總覽</span>
                          <span className="text-xs">{primaryFlowNodes.length}</span>
                        </a>
                      )}
                      {beginnerGuide && (
                        <a href="#sample-turn" className="knowledge-toc-link font-medium">
                          <span>新手範例回合</span>
                          <span className="text-xs">{beginnerGuide.sampleTurnSteps.length}</span>
                        </a>
                      )}
                      <a href="#player-overview-title" className="knowledge-toc-link font-medium">
                        <span>大致流程</span>
                        <span className="text-xs">{ruleCount}</span>
                      </a>
                      {chapterCounts.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => openTocChapter(item.id, item.category)}
                          className="knowledge-toc-link w-full pl-3 text-left text-xs"
                        >
                          <span>{item.numeral}. {item.title}</span>
                          <span>{item.count}</span>
                        </button>
                      ))}
                      {!pendingId && faqCount > 0 && (
                        <a href="#pre-game" className="knowledge-toc-link font-medium">
                          <span>開桌前複習</span>
                        </a>
                      )}
                      {!pendingId && readingRelease?.version && (
                        <a href="#reading-notes" className="knowledge-toc-link font-medium">
                          <span>閱讀筆記</span>
                        </a>
                      )}
                    </nav>
                  </div>
                </aside>
              )}
              <div className="min-w-0">
              <EditorialDraftPreview
                key={readingRelease?.version}
                document={document}
                gameId={gameId}
                published
                version={readingRelease?.version}
                sourceHref={sourceLink}
                browseOpen={fullRulesOpen}
                onBrowse={setFullRulesOpen}
                onQuery={setActiveSearchQuery}
                questionHref={!pendingId ? viewHref("questions") : undefined}
              />
              {hasQuickStart && (
                <section
                  id="quick-start-guide"
                  className="knowledge-dossier my-5 scroll-mt-24"
                  aria-labelledby="quick-start-heading"
                >
                  <p className="knowledge-eyebrow">QUICK START GUIDE</p>
                  <h2 id="quick-start-heading" className="mt-1 font-heading text-xl font-bold text-ink">
                    規則導讀與遊戲概覽
                  </h2>
                  {beginnerGuide && (
                    <BeginnerQuickStartTop
                      guide={beginnerGuide}
                      onSelectTerm={openGlossaryTerm}
                    />
                  )}
                  {overviewFields.length > 0 ? (
                    <dl className="mt-4 space-y-4">
                      {overviewFields.map((item) => (
                        <div
                          key={item.label}
                          className={item.label === "勝利目標" ? "rule-callout" : ""}
                        >
                          <dt className="text-xs font-semibold tracking-wider text-ink-light">
                            {item.label}
                          </dt>
                          <dd className="mt-1.5 max-w-prose whitespace-pre-wrap text-base leading-8 text-ink">
                            {item.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  ) : !beginnerGuide ? (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {autoGuideChapters.map((chapter, index) => (
                        <button
                          key={chapter.id}
                          type="button"
                          onClick={() => openTocChapter(chapter.id, chapter.category)}
                          className="rounded-lg border border-grid-line bg-parchment-light/60 p-3.5 text-left transition-colors hover:border-brass hover:bg-brass/5"
                        >
                          <span className="flex items-center justify-between gap-2">
                            <span className="font-heading text-sm font-bold text-ink">
                              {String(index + 1).padStart(2, "0")}. {chapter.title}
                            </span>
                            <span className="text-xs text-brass">{chapter.count} 條 →</span>
                          </span>
                          {chapter.highlights.filter(Boolean).length > 0 && (
                            <span className="mt-1.5 block truncate text-xs text-ink-light">
                              {chapter.highlights.filter(Boolean).join(" · ")}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  {beginnerGuide && (
                    <BeginnerSetupAndScoring
                      gameId={gameId}
                      guide={beginnerGuide}
                      sourceHref={sourceLink}
                    />
                  )}
                </section>
              )}
              {glossaryTerms.length > 0 && (
                <details
                  id="glossary"
                  open={glossaryOpen}
                  onToggle={(event) => setGlossaryOpen(event.currentTarget.open)}
                  className="knowledge-chapter-item my-6 scroll-mt-24"
                >
                  <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 py-3 text-lg font-semibold">
                    <span>開篇專有名詞對照表</span>
                    <span className="knowledge-stat-pill shrink-0">{glossaryTerms.length} 詞</span>
                  </summary>
                  <dl className="grid gap-3 border-t border-grid-line/70 py-4 sm:grid-cols-2">
                    {glossaryTerms.map((term) => (
                      <div
                        key={term.id}
                        data-term-id={term.id}
                        className={`scroll-mt-24 rounded-lg border border-grid-line/80 bg-parchment-light/60 p-3 ${
                          highlightedTermId === term.id ? "beginner-term-highlight" : ""
                        }`}
                      >
                        <dt className="flex flex-wrap items-baseline gap-2 font-semibold text-ink">
                          <span>{term.fields.中文 || term.fields.原文}</span>
                          {term.fields.中文 && term.fields.原文 && (
                            <span className="font-serif text-sm font-normal text-ink-light">{term.fields.原文}</span>
                          )}
                        </dt>
                        {(term.fields.定義 || term.fields.說明 || term.fields.內容) && (
                          <dd className="mt-1 text-sm leading-6 text-ink-light">
                            {term.fields.定義 || term.fields.說明 || term.fields.內容}
                          </dd>
                        )}
                        <dd>
                          <InlineRuleVisuals gameId={gameId} blockId={term.id} variant="term" />
                        </dd>
                      </div>
                    ))}
                  </dl>
                </details>
              )}
              {!beginnerGuide?.coreLoop && primaryFlow && primaryFlowNodes.length > 0 && (
                <section
                  id="turn-flow-strip"
                  className="knowledge-dossier my-5 scroll-mt-24"
                  aria-labelledby="turn-flow-heading"
                >
                  <p className="knowledge-eyebrow">TURN SEQUENCE</p>
                  <h2 id="turn-flow-heading" className="mt-1 font-heading text-lg font-bold text-ink">
                    {primaryFlow.fields.名稱 || "回合流程總覽"}
                  </h2>
                  {primaryFlow.fields.說明 && (
                    <p className="mt-1 text-sm text-ink-light">{primaryFlow.fields.說明}</p>
                  )}
                  <ol className="mt-3 flex flex-wrap items-center gap-2">
                    {primaryFlowNodes.map((node, index) => (
                      <li key={node.id} className="flex items-center gap-2">
                        <span className="knowledge-stat-pill">
                          <strong>{index + 1}.</strong> {node.fields.標題 || node.id}
                        </span>
                        {index < primaryFlowNodes.length - 1 && (
                          <span aria-hidden="true" className="text-xs text-brass">→</span>
                        )}
                      </li>
                    ))}
                  </ol>
                </section>
              )}
              {gameId === "bgg-281442" && <AdminPilotVideoCard gameId={gameId} />}
              {beginnerGuide && <BeginnerSampleTurn guide={beginnerGuide} />}
              <PlayerRulesOverview
                gameId={pendingId ? undefined : gameId}
                version={readingRelease?.version}
                document={document}
                questionHref={viewHref("questions")}
                sourceHref={sourceLink}
                externalOpenCategory={tocChapterRequest}
              />
              {!pendingId &&
                (() => {
                  const reminders = document.blocks
                    .flatMap((faq) => {
                      if (faq.kind !== "FAQ" || faq.fields.狀態 !== "已確認" || !faq.fields.問題 || !faq.fields.答案) {
                        return [];
                      }
                      const references = ids(faq.fields.引用);
                      const rules = references.map((id) =>
                        document.blocks.find(
                          (item) =>
                            item.id === id &&
                            item.kind === "規則" &&
                            item.fields.狀態 === "已確認" &&
                            item.fields.原文
                        )
                      );
                      if (
                        !rules.length ||
                        rules.some(
                          (rule) =>
                            !rule ||
                            !pages(rule.fields.PDF頁碼).length ||
                            !ids(rule.fields.來源).some((id) => sources.some((src) => src.id === id))
                        )
                      ) {
                        return [];
                      }
                      return [{ faq, rules }];
                    })
                    .slice(0, 5);
                  return (
                    reminders.length > 0 && (
                      <section
                        id="pre-game"
                        className="knowledge-dossier my-6 scroll-mt-24"
                        aria-labelledby="pre-game-heading"
                      >
                        <p className="knowledge-eyebrow">PRE-GAME BRIEFING</p>
                        <h2 id="pre-game-heading" className="mt-1 font-heading text-xl font-bold text-ink">
                          開桌前複習
                        </h2>
                        <p className="mt-2 text-sm text-ink-muted">精選自上述 FAQ 的 {reminders.length} 題，已計入總數。</p>
                        <div className="mt-4 divide-y divide-grid-line/70">
                        {reminders.map(({ faq, rules }, index) => (
                          <details key={faq.id} className="py-2">
                            <summary className="flex min-h-11 cursor-pointer items-center gap-3 py-2 font-medium">
                              <span className="knowledge-chapter-numeral text-[11px]" aria-hidden="true">
                                {String(index + 1).padStart(2, "0")}
                              </span>
                              <span>{(gameId === "bgg-321608" && hegemonyRecapTitles[faq.fields.問題]) || faq.fields.問題}</span>
                            </summary>
                            <div className="mt-2 space-y-2 pb-2 pl-11">
                              {gameId === "bgg-321608" && hegemonyRecapTitles[faq.fields.問題] && <p className="font-medium text-ink">{faq.fields.問題}</p>}
                              <p className="max-w-prose whitespace-pre-wrap leading-8 text-ink">{faq.fields.答案}</p>
                              <PlayerRuleImages gameId={gameId} document={document} block={faq} version={release.version} />
                              <p className="text-xs text-ink-light">
                                人數 {faq.fields.人數} · 角色 {faq.fields.角色} · 擴充 {faq.fields.擴充}
                              </p>
                              <div className="flex flex-wrap gap-2 pt-1">
                              {rules.flatMap((rule) =>
                                rule
                                  ? pages(rule.fields.PDF頁碼).map((page) => (
                                      <Link
                                        key={`${rule.id}-${page}`}
                                        className="knowledge-link inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-grid-line bg-parchment-light px-3 text-sm underline"
                                        href={sourceLink(page, rule.id)}
                                      >
                                        <BookOpen size={14} aria-hidden="true" />
                                        <span>看原文 · 第 {page} 頁</span>
                                      </Link>
                                    ))
                                  : []
                              )}
                              </div>
                            </div>
                          </details>
                        ))}
                        </div>
                      </section>
                    )
                  );
                })()}
              {!pendingId && readingRelease?.version && (
                <ReadingNoteEditor
                  key={JSON.stringify([gameId, readingRelease.version])}
                  gameId={gameId}
                  gameName={title || gameId}
                  version={readingRelease.version}
                  displayVersion={displayVersion}
                />
              )}
              </div>
            </div>
          )}
          {view === "questions" && (
            <EditorialConversation
              gameId={gameId}
              version={release.version}
              document={document}
              query=""
              publicRead
              sourceHref={sourceLink}
            />
          )}
          {view === "community" && <EditorialCommunity gameId={gameId} publicRead />}
          {view === "source" &&
            (source.version && source.version !== readingRelease?.version ? (
              <p role="status">規則已更新。請回到「查規則」重新開啟原文。</p>
            ) : (
              <div className="my-5 space-y-5">
                {block && (
                  <section className="knowledge-dossier" aria-label="對應條文原文">
                    <p className="knowledge-eyebrow">VERIFIED EXCERPT</p>
                    <h2 className="mt-1 font-heading text-xl font-bold text-ink">
                      {block.fields.標題 || block.fields.問題 || block.id}
                    </h2>
                    {block.fields.原文 && (
                      <blockquote className="rule-citation-quote whitespace-pre-wrap">
                        {block.fields.原文}
                      </blockquote>
                    )}
                    {!pendingId && readingRelease?.version && (
                      <PlayerRuleImages
                        gameId={gameId}
                        version={readingRelease.version}
                        document={document}
                        block={block}
                      />
                    )}
                  </section>
                )}
                {sources.length ? (
                  <ul className="space-y-4">
                    {sources.map((item) => {
                      const link = pdfPageLink(item.fields.網址 || "", source.page);
                      return (
                        <li key={item.id} className="knowledge-source-card">
                          <div className="flex flex-wrap items-start justify-between gap-4">
                            <div className="min-w-0">
                              <p className="knowledge-eyebrow flex items-center gap-1.5">
                                <FileText size={13} aria-hidden="true" />
                                <span>ORIGINAL RULEBOOK</span>
                              </p>
                              <p className="mt-1 font-heading text-lg font-bold text-ink">
                                {item.fields.名稱 || "規則書"}
                              </p>
                              <div className="mt-2 flex flex-wrap gap-2">
                                {item.fields.版本 && (
                                  <span className="knowledge-stat-pill">
                                    版本 <strong>{item.fields.版本}</strong>
                                  </span>
                                )}
                                {item.fields.PDF頁數 && (
                                  <span className="knowledge-stat-pill">
                                    共 <strong>{item.fields.PDF頁數}</strong> 頁
                                  </span>
                                )}
                                {source.page && (
                                  <span className="knowledge-stat-pill">
                                    定位 <strong>第 {source.page} 頁</strong>
                                  </span>
                                )}
                              </div>
                            </div>
                            {link ? (
                              <a
                                className="btn-euro-primary inline-flex min-h-11 shrink-0 items-center rounded-lg px-4 text-sm"
                                href={link.href}
                                target="_blank"
                                rel="noreferrer"
                              >
                                {link.page ? `開啟 PDF 第 ${link.page} 頁 ↗` : "開啟原書來源 ↗"}
                              </a>
                            ) : (
                              <p className="text-sm text-ink-light">這份原書尚未提供公開連結。</p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p role="status">這份規則尚未提供公開原書。</p>
                )}
              </div>
            ))}
        </>
      )}
    </main>
  );
}
