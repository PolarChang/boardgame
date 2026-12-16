import type { BoardGameNewsEntry } from "@/lib/boardgamenews";

export const MAX_PICKS_COMPARISON = 3;
export const UNKNOWN_VALUE = "未知";

export interface PicksComparisonItem {
  bggId: string;
  primaryName: string;
  englishName: string;
  chineseName?: string;
  year: number;
  image: string;
  minPlayers: number;
  maxPlayers: number;
  bestFor: number[];
  bestPlayersSummary: number[];
  playTime: number;
  weight: number;
  rating: number;
  usersRated: number;
  bggRank: number;
  categories: string[];
  mechanics: string[];
  ownedPageId?: string;
}

export interface PicksComparisonSection {
  count: number;
  games: PicksComparisonItem[];
}

export interface PicksComparisonValues {
  players: string;
  playTime: string;
  complexity: string;
  reason: string;
}

export interface PicksComparisonSelectionResult {
  selectedIds: string[];
  limitReached: boolean;
}

function isPositiveFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function normalizePlayerCounts(values: number[]): number[] {
  return Array.from(
    new Set(
      values.filter(
        (n) => typeof n === "number" && Number.isFinite(n) && n >= 1 && Number.isInteger(n),
      ),
    ),
  ).sort((a, b) => a - b);
}

export function formatBestPlayersBadge(
  bestFor: number[],
  bestPlayersSummary: number[],
  minPlayers: number,
  maxPlayers: number,
): string {
  const bestText = formatBestPlayersOnly(bestFor, bestPlayersSummary);
  if (bestText) return bestText;
  return formatPlayerRangeOnly(minPlayers, maxPlayers);
}

export function formatBestPlayersOnly(
  bestFor: number[],
  bestPlayersSummary: number[],
): string | null {
  const fromBestFor = normalizePlayerCounts(bestFor).filter((n) => n >= 2 && n <= 6);
  const source = fromBestFor.length > 0 ? fromBestFor : normalizePlayerCounts(bestPlayersSummary);
  if (source.length === 0) return null;
  if (source.length === 1) return `${source[0]}人`;
  return `${source[0]}–${source[source.length - 1]}人`;
}

export function formatPlayerRangeOnly(minPlayers: number, maxPlayers: number): string {
  if (!isPositiveFiniteNumber(minPlayers) || !isPositiveFiniteNumber(maxPlayers)) {
    return UNKNOWN_VALUE;
  }
  const min = Math.round(minPlayers);
  const max = Math.round(maxPlayers);
  if (min > max) return UNKNOWN_VALUE;
  return min === max ? `${min}人` : `${min}–${max}人`;
}

export function formatPlayersField(item: PicksComparisonItem): string {
  const range = formatPlayerRangeOnly(item.minPlayers, item.maxPlayers);
  const best = formatBestPlayersOnly(item.bestFor, item.bestPlayersSummary);
  if (range !== UNKNOWN_VALUE && best) {
    return `${range}（最佳 ${best}）`;
  }
  if (range !== UNKNOWN_VALUE) {
    return range;
  }
  if (best) {
    return `最佳 ${best}`;
  }
  return UNKNOWN_VALUE;
}

export function formatPlayTimeField(playTime: number): string {
  if (!isPositiveFiniteNumber(playTime)) return UNKNOWN_VALUE;
  return `${Math.round(playTime)} 分鐘`;
}

export function formatComplexityField(weight: number): string {
  if (!isPositiveFiniteNumber(weight) || weight > 5) return UNKNOWN_VALUE;
  return `${weight.toFixed(1)} / 5`;
}

export function formatRecommendationReason(item: PicksComparisonItem): string {
  const parts: string[] = [];

  if (isPositiveFiniteNumber(item.bggRank)) {
    parts.push(`BGG #${Math.round(item.bggRank)}`);
  }

  if (isPositiveFiniteNumber(item.rating)) {
    const ratingStr = `評分 ${item.rating.toFixed(2)}`;
    if (isPositiveFiniteNumber(item.usersRated)) {
      parts.push(`${ratingStr}（${Math.round(item.usersRated).toLocaleString("en-US")} 人評價）`);
    } else {
      parts.push(ratingStr);
    }
  }

  const best = formatBestPlayersOnly(item.bestFor, item.bestPlayersSummary);
  if (best) {
    parts.push(`最佳 ${best}`);
  }

  const categories = item.categories.map((c) => c.trim()).filter(Boolean).slice(0, 2);
  if (categories.length > 0) {
    parts.push(categories.join("、"));
  }

  return parts.length > 0 ? parts.join(" · ") : UNKNOWN_VALUE;
}

export function getPicksComparisonValues(item: PicksComparisonItem): PicksComparisonValues {
  return {
    players: formatPlayersField(item),
    playTime: formatPlayTimeField(item.playTime),
    complexity: formatComplexityField(item.weight),
    reason: formatRecommendationReason(item),
  };
}

export function toPicksComparisonItem(
  entry: BoardGameNewsEntry,
  owned?: { pageId: string; chineseName?: string },
): PicksComparisonItem {
  const chineseName = owned?.chineseName?.trim() || undefined;
  return {
    bggId: String(entry.bgg_id),
    primaryName: chineseName || entry.name,
    englishName: entry.name,
    chineseName,
    year: entry.year,
    image: entry.image,
    minPlayers: entry.min_players,
    maxPlayers: entry.max_players,
    bestFor: entry.best_for,
    bestPlayersSummary: entry.best_players_summary,
    playTime: entry.play_time,
    weight: entry.weight,
    rating: entry.rating,
    usersRated: entry.users_rated,
    bggRank: entry.bgg_rank,
    categories: entry.categories,
    mechanics: entry.mechanics,
    ownedPageId: owned?.pageId,
  };
}

export function togglePickComparisonSelection(
  selectedIds: string[],
  bggId: string,
  max = MAX_PICKS_COMPARISON,
): PicksComparisonSelectionResult {
  if (selectedIds.includes(bggId)) {
    return {
      selectedIds: selectedIds.filter((id) => id !== bggId),
      limitReached: false,
    };
  }
  if (selectedIds.length >= max) {
    return {
      selectedIds,
      limitReached: true,
    };
  }
  return {
    selectedIds: [...selectedIds, bggId],
    limitReached: false,
  };
}

export function resolveSelectedPicks(
  selectedIds: string[],
  sections: PicksComparisonSection[],
): PicksComparisonItem[] {
  const byId = new Map<string, PicksComparisonItem>();
  for (const section of sections) {
    for (const game of section.games) {
      if (!byId.has(game.bggId)) {
        byId.set(game.bggId, game);
      }
    }
  }
  return selectedIds
    .map((id) => byId.get(id))
    .filter((item): item is PicksComparisonItem => item !== undefined);
}
