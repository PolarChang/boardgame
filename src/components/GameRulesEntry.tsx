"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { KnowledgeGameSummary } from "@/lib/rules-knowledge";

export default function GameRulesEntry({ names, bggId, exactOnly = false }: { names: string[]; bggId: number; exactOnly?: boolean }) {
  const [matches, setMatches] = useState<KnowledgeGameSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const normalize = (value: string) => value.normalize("NFKC").trim().toLowerCase();
    const keys = new Set(names.filter(Boolean).map(normalize));
    fetch("/api/rules/knowledge/games?public=1", { signal: controller.signal }).then(async response => {
      if (!response.ok) throw Error();
      const { games } = await response.json();
      const exact = games.find((item: KnowledgeGameSummary) => item.id === `bgg-${bggId}`);
      const found = exact ? [exact] : exactOnly ? [] : games.filter((item: KnowledgeGameSummary) => [item.name, item.chineseName, ...(item.aliases ?? [])].some(name => name && keys.has(normalize(name))));
      if (!controller.signal.aborted) setMatches(found);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [names, bggId, attempt, exactOnly]);
  return <section className="mt-6" aria-live="polite">{failed ? <button onClick={() => { setFailed(false); retry(n => n + 1); }}>規則庫讀取失敗，重試</button>
    : !matches ? "正在查找公開規則…" : matches.length ? matches.map(game => <Link key={game.id} className="btn-euro-primary mr-2 inline-block rounded px-4 py-3" href={`/knowledge/${encodeURIComponent(game.id)}/reader`}>查看規則{matches.length > 1 && ` · ${game.name}`}</Link>)
    : <p>尚未找到對應的公開規則。 <Link className="underline" href={`/knowledge?q=${encodeURIComponent(names[0])}`}>搜尋規則庫</Link></p>}</section>;
}
