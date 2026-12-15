import type { CollectionSortBy, NotionGame } from "./types";

export const VALID_SORT_OPTIONS: readonly CollectionSortBy[] = [
  "rating_desc",
  "weight_desc",
  "weight_asc",
  "playtime_asc",
  "name_asc",
  "least_played",
] as const;

export function parseSortBy(raw: string | null): CollectionSortBy {
  if (raw && (VALID_SORT_OPTIONS as readonly string[]).includes(raw)) {
    return raw as CollectionSortBy;
  }
  return "rating_desc";
}

export function roundWeight(value: number): number {
  return Math.round(value * 10) / 10;
}

export function clampWeightValue(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return roundWeight(Math.min(5, Math.max(1, value)));
}

export function clampWeightRange(
  minWeight: number,
  maxWeight: number
): { minWeight: number; maxWeight: number } {
  const min = clampWeightValue(minWeight, 1);
  const max = clampWeightValue(maxWeight, 5);
  if (min > max) {
    return { minWeight: max, maxWeight: max };
  }
  return { minWeight: min, maxWeight: max };
}

/**
 * Check whether a game's `bestPlayers` string (e.g. "2", "2-4", "2,3,4", "5+")
 * matches the selected playerCount (1..4, or 5 representing "5+").
 * Returns true if bestPlayers is blank so the game can be surfaced under "資料不足，可能符合".
 */
export function matchesBestPlayers(
  bestPlayers: string | undefined,
  playerCount: number
): boolean {
  const raw = bestPlayers?.trim() ?? "";
  if (!raw) return true;

  return raw.split(",").some((part) => {
    const token = part.trim();
    if (!token) return false;

    const plusMatch = /^(\d+)\+$/.exec(token);
    if (plusMatch) {
      const base = Number(plusMatch[1]);
      return playerCount === 5 ? true : playerCount >= base;
    }

    const segments = token.split(/[-–]/).map((s) => Number(s.trim()));
    const low = segments[0];
    const high = segments.length > 1 ? segments[1] : low;
    if (!Number.isFinite(low) || !Number.isFinite(high)) return false;

    if (playerCount === 5) {
      return high >= 5;
    }
    return low <= playerCount && playerCount <= high;
  });
}

/**
 * Check whether a game's complexity falls inside [minWeight, maxWeight].
 * Returns true when complexity is 0 (missing) so it can be surfaced under "資料不足，可能符合".
 */
export function matchesComplexityRange(
  complexity: number,
  minWeight: number,
  maxWeight: number
): boolean {
  if (!complexity || complexity <= 0) return true;
  return complexity >= minWeight - 1e-9 && complexity <= maxWeight + 1e-9;
}

function displayTitle(game: NotionGame): string {
  const zh = game.chineseName?.trim();
  return zh || game.name;
}

export function compareCollectionGames(
  a: NotionGame,
  b: NotionGame,
  sortBy: CollectionSortBy
): number {
  if (sortBy === "rating_desc") {
    return (b.rating || 0) - (a.rating || 0);
  }
  if (sortBy === "weight_desc") {
    const aVal = a.complexity === 0 ? -1 : a.complexity;
    const bVal = b.complexity === 0 ? -1 : b.complexity;
    return bVal - aVal;
  }
  if (sortBy === "weight_asc") {
    const aVal = a.complexity === 0 ? Number.POSITIVE_INFINITY : a.complexity;
    const bVal = b.complexity === 0 ? Number.POSITIVE_INFINITY : b.complexity;
    return aVal - bVal;
  }
  if (sortBy === "playtime_asc") {
    const aVal = a.playTime === 0 ? Number.POSITIVE_INFINITY : a.playTime;
    const bVal = b.playTime === 0 ? Number.POSITIVE_INFINITY : b.playTime;
    if (aVal !== bVal) return aVal - bVal;
    return displayTitle(a).localeCompare(displayTitle(b), "zh-TW");
  }
  if (sortBy === "name_asc") {
    return displayTitle(a).localeCompare(displayTitle(b), "zh-TW");
  }
  // least_played:
  // 1) Never played (no lastPlayedDate & playCount === 0) comes first
  // 2) Oldest lastPlayedDate comes before more recent lastPlayedDate
  // 3) Lower playCount comes first, then name_asc tie-breaker
  const aDate = a.lastPlayedDate?.trim() || "";
  const bDate = b.lastPlayedDate?.trim() || "";
  const aNever = !aDate && (a.playCount || 0) === 0;
  const bNever = !bDate && (b.playCount || 0) === 0;
  if (aNever !== bNever) return aNever ? -1 : 1;

  if (aDate && bDate && aDate !== bDate) {
    return aDate.localeCompare(bDate);
  }
  if (aDate !== bDate) {
    // Missing date with playCount > 0 sorts before dated entries
    return aDate ? 1 : -1;
  }
  const countDiff = (a.playCount || 0) - (b.playCount || 0);
  if (countDiff !== 0) return countDiff;
  return displayTitle(a).localeCompare(displayTitle(b), "zh-TW");
}
