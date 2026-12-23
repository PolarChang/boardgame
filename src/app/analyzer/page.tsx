import { getCollectionGames } from '@/lib/collection-games';
import type { AnalyzerTags } from '@/lib/collection-analyzer';
import type { ReportGame } from '@/lib/analyzer-report';
import snapshot from '@/lib/analyzer-bgg-snapshot.json';
import publicCatalogue from '@/lib/analyzer-public-catalogue.json';
import { supplementAnalyzerTags } from '@/lib/analyzer-bgg-server';
import AnalyzerClient from './AnalyzerClient';

export const metadata = { title: '我的桌遊分析' };
export const revalidate = 60;
const tags: Partial<Record<number, AnalyzerTags>> = snapshot.games;

type SourceGame = {
  bggId: number;
  name: string;
  chineseName?: string;
  minPlayers?: number;
  maxPlayers?: number;
  playTime?: number;
  designer?: string;
  artist?: string;
  image?: string;
  pageId?: string;
  weight?: number;
};

function displayGame(game: SourceGame): ReportGame {
  return {
    id: game.bggId,
    title: game.chineseName?.trim() || game.name,
    english: game.name,
    tags: tags[game.bggId] ?? null,
    minPlayers: game.minPlayers,
    maxPlayers: game.maxPlayers,
    playTime: game.playTime,
    designer: game.designer,
    artist: game.artist,
    image: game.image?.trim() || undefined,
    pageId: game.pageId?.trim() || undefined,
    weight: game.weight,
  };
}

export default async function AnalyzerPage() {
  const owned = new Map<number, ReportGame>();
  let usingSnapshot = false;
  let supplementFailed = false;
  try {
    const collection = await getCollectionGames();
    for (const game of collection) {
      if (game.ownership !== 'Owned' || game.type !== 'Base' || !Number.isSafeInteger(game.bggId) || game.bggId <= 0 || game.bggId === 280885) continue;
      if (!owned.has(game.bggId)) owned.set(game.bggId, displayGame(game));
    }
  } catch {
    usingSnapshot = true;
    owned.clear();
    for (const game of publicCatalogue) {
      if (Number.isSafeInteger(game.bggId) && game.bggId > 0 && game.bggId !== 280885 && !owned.has(game.bggId)) {
        owned.set(game.bggId, displayGame(game));
      }
    }
  }
  if (!usingSnapshot) {
    const missing = [...owned.values()].filter(game => game.tags === null).map(game => game.id);
    if (missing.length) {
      try {
        const batch = await supplementAnalyzerTags(missing);
        for (const id of missing) {
          const game = owned.get(id);
          if (game && batch[id]) owned.set(id, { ...game, tags: batch[id] });
        }
      } catch {
        supplementFailed = true;
      }
    }
  }
  const games = [...owned.values()].sort((a, b) => a.title.localeCompare(b.title, 'zh-TW'));
  const originalIds = new Set(publicCatalogue.map(game => game.bggId));
  const newIds = usingSnapshot ? [] : games.filter(game => !originalIds.has(game.id)).map(game => game.id);
  return <AnalyzerClient games={games} snapshotDate={snapshot.date} usingSnapshot={usingSnapshot} newIds={newIds} supplementFailed={supplementFailed} />;
}
