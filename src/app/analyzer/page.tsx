import Link from "next/link";
import { getCollectionGames } from "@/lib/collection-games";
import type { AnalyzerGame, AnalyzerTags } from "@/lib/collection-analyzer";
import snapshot from "@/lib/analyzer-bgg-snapshot.json";
import AnalyzerClient from "./AnalyzerClient";

export const metadata = { title: "館藏分析" };
export const revalidate = 60;
const tags: Partial<Record<number, AnalyzerTags>> = snapshot.games;

export default async function AnalyzerPage() {
  let games: AnalyzerGame[];
  try {
    const collection = await getCollectionGames();
    const owned = new Map<number, AnalyzerGame>();
    for (const game of collection) {
      if (game.ownership !== "Owned" || game.type !== "Base" || !Number.isSafeInteger(game.bggId) || game.bggId <= 0) continue;
      if (!owned.has(game.bggId)) owned.set(game.bggId, {
        id: game.bggId, title: game.chineseName || game.name, english: game.name, tags: tags[game.bggId] ?? null,
      });
    }
    games = [...owned.values()].sort((a,b) => a.title.localeCompare(b.title,"zh-TW"));
  } catch {
    return <main className="mx-auto max-w-4xl px-4 py-10"><h1 className="text-2xl font-bold">館藏分析</h1><p role="status">館藏暫時無法載入，你在這個瀏覽器的評分不受影響。</p><Link href="/">回到找遊戲</Link></main>;
  }
  return <AnalyzerClient games={games} snapshotDate={snapshot.date} />;
}
