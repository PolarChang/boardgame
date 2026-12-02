import { getGamesFromNotion } from "./notion";
import type { BoardGameNewsData } from "./boardgamenews";
import { getPicks } from "./picks-source";

// A recommendation can appear in several player-count buckets.
// Bound optional picks enrichment to 2s so a slow external JSON fetch never stalls homepage SSR.
export async function getCollectionGames() {
  const picksWithTimeout = Promise.race<BoardGameNewsData>([
    getPicks().catch((): BoardGameNewsData => ({})),
    new Promise<BoardGameNewsData>((resolve) => setTimeout(() => resolve({}), 2000)),
  ]);
  const [games, picks] = await Promise.all([
    getGamesFromNotion(),
    picksWithTimeout,
  ]);
  const byId = new Map<number, Set<string>>();
  for (const entry of Object.values(picks).flat()) {
    const id = Number(entry.bgg_id);
    const tags = byId.get(id) ?? new Set<string>();
    for (const tag of entry.mechanics) if (tag.trim()) tags.add(tag.trim());
    byId.set(id, tags);
  }
  return games.map(game => game.mechanics?.length ? game : {
    ...game, mechanics: Array.from(byId.get(game.bggId) ?? []),
  });
}
