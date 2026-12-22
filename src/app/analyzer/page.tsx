import { getCollectionGames } from "@/lib/collection-games";
import type { AnalyzerGame, AnalyzerTags } from "@/lib/collection-analyzer";
import snapshot from "@/lib/analyzer-bgg-snapshot.json";
import publicCatalogue from "@/lib/analyzer-public-catalogue.json";
import { supplementAnalyzerTags } from "@/lib/analyzer-bgg-server";
import AnalyzerClient from "./AnalyzerClient";

export const metadata = { title: "館藏分析" };
export const revalidate = 60;
const tags: Partial<Record<number, AnalyzerTags>> = snapshot.games;
function displayGame(game: { bggId: number; name: string; chineseName?: string; minPlayers?: number; maxPlayers?: number; playTime?: number; designer?: string }): AnalyzerGame {
  return { id: game.bggId, title: game.chineseName || game.name, english: game.name, tags: tags[game.bggId] ?? null, minPlayers: game.minPlayers, maxPlayers: game.maxPlayers, playTime: game.playTime, designer: game.designer };
}
export default async function AnalyzerPage() {
  const owned = new Map<number, AnalyzerGame>();
  try {
    const collection = await getCollectionGames();
    for (const game of collection) {
      if (game.ownership !== "Owned" || game.type !== "Base" || !Number.isSafeInteger(game.bggId) || game.bggId <= 0) continue;
      if (!owned.has(game.bggId)) owned.set(game.bggId, displayGame(game));
    }
  } catch { /* Keep the read-only snapshot usable; mark its source in the UI. */ }
  const usingSnapshot = owned.size === 0;
  const batch = usingSnapshot ? {} : await supplementAnalyzerTags([...owned.values()].filter(g => g.tags === null).map(g => g.id));
  const games = (usingSnapshot ? publicCatalogue.map(displayGame) : [...owned.values()].map(g =>
    g.tags === null && batch[g.id] ? { ...g, tags: batch[g.id] } : g
  )).sort((a,b) => a.title.localeCompare(b.title,"zh-TW"));
  const originalIds = new Set(publicCatalogue.map(g => g.bggId));
  const newIds = usingSnapshot ? [] : games.filter(g => !originalIds.has(g.id)).map(g => g.id);
  return <AnalyzerClient games={games} snapshotDate={snapshot.date} usingSnapshot={usingSnapshot} newIds={newIds} />;
}
