import { BOARDGAME_NEWS_URL, type BoardGameNewsData, type BoardGameNewsEntry } from "@/lib/boardgamenews";
import { extractGamesFromPayload, normalizeCloudGamesToPlayerSections } from "@/lib/picks";

const DEFAULT_ALL_GAMES_URL = "https://drive.google.com/uc?export=download&id=1iDZSWtUakQ9gOkpYnQcWxoJ2lS9aLaFT";
const PICKS_FETCH_TIMEOUT_MS = 8_000;
const ALLOWED_PLAYER_BUCKET_KEYS = new Set(["2", "3", "4", "5", "6"]);

let lastKnownGoodPicks: BoardGameNewsData | null = null;

export function resetPicksCache(): void {
  lastKnownGoodPicks = null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isNumberArray(value: unknown): value is number[] {
  return Array.isArray(value) && value.every(isFiniteNumber);
}

function isValidBoardGameNewsEntry(entry: unknown): entry is BoardGameNewsEntry {
  if (!isPlainObject(entry)) return false;
  return (
    typeof entry.bgg_id === "string" &&
    entry.bgg_id.trim().length > 0 &&
    typeof entry.name === "string" &&
    entry.name.trim().length > 0 &&
    isFiniteNumber(entry.year) &&
    typeof entry.image === "string" &&
    typeof entry.thumbnail === "string" &&
    isFiniteNumber(entry.min_players) &&
    isFiniteNumber(entry.max_players) &&
    isFiniteNumber(entry.play_time) &&
    isFiniteNumber(entry.min_age) &&
    isFiniteNumber(entry.weight) &&
    isFiniteNumber(entry.rating) &&
    isFiniteNumber(entry.users_rated) &&
    isFiniteNumber(entry.bgg_rank) &&
    isStringArray(entry.categories) &&
    isStringArray(entry.mechanics) &&
    isStringArray(entry.designers) &&
    isNumberArray(entry.best_players_summary) &&
    isNumberArray(entry.best_for)
  );
}

export function isValidBoardGameNewsData(data: unknown): data is BoardGameNewsData {
  if (!isPlainObject(data)) return false;
  const entries = Object.entries(data);
  if (entries.length === 0) return false;
  let hasBucket = false;
  for (const [key, value] of entries) {
    if (!ALLOWED_PLAYER_BUCKET_KEYS.has(key)) return false;
    if (!Array.isArray(value)) return false;
    if (!value.every(isValidBoardGameNewsEntry)) return false;
    hasBucket = true;
  }
  return hasBucket;
}

function isValidCloudGameCandidate(entry: unknown): boolean {
  if (!isPlainObject(entry)) return false;
  if (typeof entry.name !== "string" || entry.name.trim().length === 0) return false;
  return (
    entry.best_players_summary !== undefined ||
    entry.best_for !== undefined ||
    entry.bestPlayers !== undefined ||
    entry.bgg_id !== undefined ||
    entry.bggId !== undefined ||
    entry.min_players !== undefined ||
    entry.minPlayers !== undefined
  );
}

export function isValidCloudPicksPayload(payload: unknown): boolean {
  if (Array.isArray(payload)) {
    return payload.every(isValidCloudGameCandidate);
  }
  if (!isPlainObject(payload)) return false;
  const entries = Object.entries(payload);
  if (entries.length === 0) return false;

  if (entries.every(([key, val]) => ALLOWED_PLAYER_BUCKET_KEYS.has(key) && Array.isArray(val))) {
    return entries.every(([, val]) => (val as unknown[]).every(isValidCloudGameCandidate));
  }

  for (const containerKey of ["games", "data", "items", "results", "entries"]) {
    if (containerKey in payload) {
      const candidate = payload[containerKey];
      return Array.isArray(candidate) && candidate.every(isValidCloudGameCandidate);
    }
  }

  const values = Object.values(payload);
  return values.length > 0 && values.every(isValidCloudGameCandidate);
}

export async function getPicks(): Promise<BoardGameNewsData> {
  const cloudUrl = process.env.ALL_GAMES_JSON_URL ?? DEFAULT_ALL_GAMES_URL;

  if (cloudUrl) {
    try {
      const cloudRes = await fetch(cloudUrl, {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(PICKS_FETCH_TIMEOUT_MS),
      });

      if (cloudRes.ok) {
        const payload = await cloudRes.json();
        if (isValidCloudPicksPayload(payload)) {
          const sections = normalizeCloudGamesToPlayerSections(extractGamesFromPayload(payload));
          const normalized = Object.fromEntries(
            sections.map((section) => [String(section.count), section.games]),
          ) as BoardGameNewsData;
          if (Object.keys(normalized).length === 0) {
            normalized["2"] = [];
            normalized["3"] = [];
            normalized["4"] = [];
            normalized["5"] = [];
            normalized["6"] = [];
          }
          if (isValidBoardGameNewsData(normalized)) {
            lastKnownGoodPicks = normalized;
            return normalized;
          }
        }
        console.error("Rejected malformed cloud picks payload");
      }
    } catch (error) {
      console.error("Failed to load cloud all_games.json for picks:", error);
    }
  }

  try {
    const res = await fetch(BOARDGAME_NEWS_URL, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(PICKS_FETCH_TIMEOUT_MS),
    });

    if (res.ok) {
      const data = await res.json();
      if (isValidBoardGameNewsData(data)) {
        lastKnownGoodPicks = data;
        return data;
      }
      console.error("Rejected malformed BOARDGAME_NEWS_URL picks payload");
    }
  } catch (error) {
    console.error("Failed to load fallback BOARDGAME_NEWS_URL for picks:", error);
  }

  if (lastKnownGoodPicks) {
    return lastKnownGoodPicks;
  }

  throw new Error("無法載入 精選推薦");
}
