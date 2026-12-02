"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BookOpen } from "lucide-react";
import { pages, type EditorialDocument } from "@/lib/editorial";
import PlayerRuleImages from "./PlayerRuleImages";
import EditorialBlockCard from "./EditorialBlockCard";

const chapters = [
  { numeral: "I", title: "開局準備", category: "開始遊戲" },
  { numeral: "II", title: "回合怎麼玩", category: "進行遊戲" },
  { numeral: "III", title: "常見例外", category: "例外與 FAQ" },
  { numeral: "IV", title: "遊戲結束與計分", category: "計分與結束" },
];

export default function PlayerRulesOverview({
  document,
  questionHref,
  sourceHref,
  gameId,
  version,
}: {
  document: EditorialDocument;
  gameId?: string;
  version?: string;
  questionHref: string;
  sourceHref: (page: number, blockId: string) => string;
}) {
  const [opened, setOpened] = useState<string[]>([]);

  useEffect(() => {
    const restore = () =>
      setOpened(new URLSearchParams(window.location.search).getAll("chapter"));
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);

  function toggleChapter(category: string, open: boolean) {
    if (opened.includes(category) === open) return;
    const next = open
      ? [...opened, category]
      : opened.filter((value) => value !== category);
    const url = new URL(window.location.href);
    url.searchParams.delete("chapter");
    next.forEach((value) => url.searchParams.append("chapter", value));
    window.history.replaceState(window.history.state, "", url);
    setOpened(next);
  }

  return (
    <section aria-labelledby="player-overview-title" className="my-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-grid-line pb-3">
        <h2 id="player-overview-title" className="font-heading text-xl font-bold text-ink">
          大致流程
        </h2>
        <Link
          href={questionHref}
          className="btn-euro-primary inline-flex min-h-11 items-center rounded-lg px-4 text-sm"
        >
          問細節
        </Link>
      </div>
      {chapters.map((chapter) => {
        const rules = document.blocks.filter(
          (block) => block.kind === "規則" && block.fields.大項 === chapter.category
        );
        const open = opened.includes(chapter.category);
        return (
          <details
            key={chapter.category}
            id={`chapter-${chapter.numeral.toLowerCase()}`}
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
                {rules.length ? `${rules.length} 條` : "待整理"}
              </span>
            </summary>
            {open && (
              <div className="space-y-5 border-t border-grid-line/70 py-4">
                {rules.length ? (
                  rules.map((block) => (
                    <div key={block.id}>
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
                        aria-label={`${block.fields.標題 || block.id}的原書`}
                        className="mt-2.5 flex flex-wrap gap-2"
                      >
                        {pages(block.fields.PDF頁碼).map((page) => (
                          <Link
                            key={page}
                            href={sourceHref(page, block.id)}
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
