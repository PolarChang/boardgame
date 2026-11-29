"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { pages, type EditorialDocument } from "@/lib/editorial";
import PlayerRuleImages from "./PlayerRuleImages";
import EditorialBlockCard from "./EditorialBlockCard";

const chapters = [
  { title: "開局準備", category: "開始遊戲" },
  { title: "回合怎麼玩", category: "進行遊戲" },
  { title: "常見例外", category: "例外與 FAQ" },
  { title: "遊戲結束與計分", category: "計分與結束" },
];

export default function PlayerRulesOverview({ document, questionHref, sourceHref, gameId, version }: {
  document: EditorialDocument;
  gameId?: string;
  version?: string;
  questionHref: string;
  sourceHref: (page: number, blockId: string) => string;
}) {
  const [opened, setOpened] = useState<string[]>([]);
  useEffect(() => {
    const restore = () => setOpened(new URLSearchParams(window.location.search).getAll("chapter"));
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  function toggleChapter(category: string, open: boolean) {
    if (opened.includes(category) === open) return;
    const next = open ? [...opened, category] : opened.filter(value => value !== category);
    const url = new URL(window.location.href);
    url.searchParams.delete("chapter");
    next.forEach(value => url.searchParams.append("chapter", value));
    window.history.replaceState(window.history.state, "", url);
    setOpened(next);
  }
  return <section aria-labelledby="player-overview-title" className="my-6">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-grid-line pb-3">
      <h2 id="player-overview-title" className="text-xl font-semibold">大致流程</h2>
      <Link href={questionHref} className="btn-euro-primary inline-flex min-h-11 items-center rounded-lg px-4">問細節</Link>
    </div>
    {chapters.map(chapter => {
      const rules = document.blocks.filter(block => block.kind === "規則" && block.fields.大項 === chapter.category);
      const open = opened.includes(chapter.category);
      return <details key={chapter.category} open={open} onToggle={event => toggleChapter(chapter.category, event.currentTarget.open)} className="border-b border-grid-line py-2">
        <summary className="min-h-11 cursor-pointer py-3 text-lg font-semibold">{chapter.title}</summary>
        {open && <div className="space-y-5 py-4">
          {rules.length ? rules.map(block => <div key={block.id}>
            <EditorialBlockCard block={block} playerView />
            {gameId && version && <PlayerRuleImages gameId={gameId} version={version} document={document} block={block} />}
            <nav aria-label={`${block.fields.標題 || block.id}的原書`} className="mt-2 flex flex-wrap gap-x-4">
              {pages(block.fields.PDF頁碼).map(page => <Link key={page} href={sourceHref(page, block.id)} className="knowledge-link inline-flex min-h-11 items-center underline">看原文 · 第 {page} 頁</Link>)}
            </nav>
          </div>) : <p className="text-sm leading-7 text-ink-light">此章節尚未整理，可先看原書或問細節。</p>}
        </div>}
      </details>;
    })}
  </section>;
}
