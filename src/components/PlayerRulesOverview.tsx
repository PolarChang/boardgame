"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BookOpen } from "lucide-react";
import { ids, pages, type EditorialBlock, type EditorialDocument } from "@/lib/editorial";
import PlayerRuleImages from "./PlayerRuleImages";
import EditorialBlockCard from "./EditorialBlockCard";

export const OVERVIEW_CHAPTERS = [
  { id: "chapter-i", numeral: "I", title: "開局準備", category: "開始遊戲" },
  { id: "chapter-ii", numeral: "II", title: "回合怎麼玩", category: "進行遊戲" },
  { id: "chapter-iii", numeral: "III", title: "常見例外", category: "例外與 FAQ" },
  { id: "chapter-iv", numeral: "IV", title: "遊戲結束與計分", category: "計分與結束" },
] as const;

const CORE_CATEGORY_SET = new Set<string>(OVERVIEW_CHAPTERS.map((c) => c.category));
export const OTHER_CHAPTER_CATEGORY = "其他規則";

export default function PlayerRulesOverview({
  document,
  questionHref,
  sourceHref,
  gameId,
  version,
  externalOpenCategory,
}: {
  document: EditorialDocument;
  gameId?: string;
  version?: string;
  questionHref: string;
  sourceHref: (page: number, blockId: string) => string;
  externalOpenCategory?: { category: string; seq: number } | null;
}) {
  const [opened, setOpened] = useState<string[]>([]);

  useEffect(() => {
    const restore = () =>
      setOpened(new URLSearchParams(window.location.search).getAll("chapter"));
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);

  function syncUrl(next: string[]) {
    const url = new URL(window.location.href);
    url.searchParams.delete("chapter");
    next.forEach((value) => url.searchParams.append("chapter", value));
    window.history.replaceState(window.history.state, "", url);
  }

  useEffect(() => {
    if (!externalOpenCategory?.category) return;
    setOpened((prev) => {
      if (prev.includes(externalOpenCategory.category)) return prev;
      const next = [...prev, externalOpenCategory.category];
      syncUrl(next);
      return next;
    });
  }, [externalOpenCategory]);

  function toggleChapter(category: string, open: boolean) {
    if (opened.includes(category) === open) return;
    const next = open
      ? [...opened, category]
      : opened.filter((value) => value !== category);
    syncUrl(next);
    setOpened(next);
  }

  function blocksForCategory(category: string): EditorialBlock[] {
    if (category === "例外與 FAQ") {
      return document.blocks.filter(
        (block) =>
          (block.kind === "規則" && block.fields.大項 === category) ||
          (block.kind === "FAQ" && block.fields.狀態 === "已確認")
      );
    }
    return document.blocks.filter(
      (block) => block.kind === "規則" && block.fields.大項 === category
    );
  }

  function blockPages(block: EditorialBlock): { page: number; targetId: string }[] {
    const direct = pages(block.fields.PDF頁碼);
    if (direct.length) return direct.map((page) => ({ page, targetId: block.id }));
    if (block.kind === "FAQ") {
      return ids(block.fields.引用).flatMap((refId) => {
        const rule = document.blocks.find((b) => b.kind === "規則" && b.id === refId);
        return rule ? pages(rule.fields.PDF頁碼).map((page) => ({ page, targetId: rule.id })) : [];
      });
    }
    return [];
  }

  function reviewLabel(block: EditorialBlock) {
    // Spot check against Board & Dice English PDF p.5, SHA-256 83103756…292036.
    if (gameId === "bgg-281442" && version === "48ed46346230dd8d57e167b615abc65aa2f4f74e3b80d12b41a66e5dcbee6d59"
      && block.id === "RULE-001" && block.fields.原文?.includes("With 4 players, do not remove any dice.")
      && pages(block.fields.PDF頁碼).includes(5)) {
      return "已核對 · 僅限四人設置不移除骰子（英文原書第 5 頁）";
    }
    const linked = blockPages(block).some(({ targetId }) => {
      const target = document.blocks.find(item => item.id === targetId);
      return ids(target?.fields.來源).some(id => document.blocks.some(item => item.kind === "來源" && item.id === id));
    });
    return linked ? "僅附來源 · 請對照原書確認" : "未核對 · 缺少可追溯的來源或頁碼";
  }

  const otherRules = document.blocks.filter(
    (block) =>
      block.kind === "規則" &&
      block.fields.大項 &&
      !CORE_CATEGORY_SET.has(block.fields.大項)
  );

  const visibleChapters = [
    ...OVERVIEW_CHAPTERS.map((chapter) => ({
      ...chapter,
      rules: blocksForCategory(chapter.category),
    })),
    ...(otherRules.length > 0
      ? [
          {
            id: "chapter-v",
            numeral: "V",
            title: "配件與進階規則",
            category: OTHER_CHAPTER_CATEGORY,
            rules: otherRules,
          },
        ]
      : []),
  ];

  const allOpen =
    visibleChapters.length > 0 &&
    visibleChapters.every((chapter) => opened.includes(chapter.category));

  function toggleAll() {
    const next = allOpen ? [] : visibleChapters.map((c) => c.category);
    syncUrl(next);
    setOpened(next);
  }

  return (
    <section aria-labelledby="player-overview-title" className="my-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-grid-line pb-3">
        <h2
          id="player-overview-title"
          className="font-heading text-xl font-bold text-ink"
        >
          大致流程
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleAll}
            className="btn-euro min-h-11 rounded-lg px-3 text-xs"
          >
            {allOpen ? "全部收合" : "展開全部章節"}
          </button>
          <Link
            href={questionHref}
            className="btn-euro-primary inline-flex min-h-11 items-center rounded-lg px-4 text-sm"
          >
            問細節
          </Link>
        </div>
      </div>
      {visibleChapters.map((chapter) => {
        const open = opened.includes(chapter.category);
        return (
          <details
            key={chapter.category}
            id={chapter.id}
            open={open}
            onToggle={(event) =>
              toggleChapter(chapter.category, event.currentTarget.open)
            }
            className="knowledge-chapter-item scroll-mt-24"
          >
            <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 py-3 text-lg font-semibold">
              <span className="flex min-w-0 items-center gap-3">
                <span className="knowledge-chapter-numeral" aria-hidden="true">
                  {chapter.numeral}
                </span>
                <span>{chapter.title}</span>
              </span>
              <span className="knowledge-stat-pill shrink-0">
                {chapter.rules.length ? `${chapter.rules.length} 條` : "待整理"}
              </span>
            </summary>
            {open && (
              <div className="space-y-5 border-t border-grid-line/70 py-4">
                {chapter.rules.length ? (
                  chapter.rules.map((block) => (
                    <div key={block.id}>
                      <p className="mb-2 text-sm text-ink-light">{reviewLabel(block)}</p>
                      <EditorialBlockCard block={block} playerView />
                      {gameId && version && (
                        <PlayerRuleImages
                          gameId={gameId}
                          version={version}
                          document={document}
                          block={block}
                        />
                      )}
                      <nav
                        aria-label={`${block.fields.標題 || block.fields.問題 || block.id}的原書`}
                        className="mt-2.5 flex flex-wrap gap-2"
                      >
                        {blockPages(block).map(({ page, targetId }) => (
                          <Link
                            key={`${targetId}-${page}`}
                            href={sourceHref(page, targetId)}
                            className="knowledge-link inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-grid-line bg-parchment-light px-3 text-sm underline"
                          >
                            <BookOpen size={14} aria-hidden="true" />
                            <span>看原文 · 第 {page} 頁</span>
                          </Link>
                        ))}
                      </nav>
                    </div>
                  ))
                ) : (
                  <p className="text-sm leading-7 text-ink-light">
                    此章節尚未整理，可先看原書或問細節。
                  </p>
                )}
              </div>
            )}
          </details>
        );
      })}
    </section>
  );
}
