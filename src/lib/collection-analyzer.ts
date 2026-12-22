export type AnalyzerTags = { categories: string[]; mechanics: string[] };
export type AnalyzerGame = { id: number; title: string; english: string; tags: AnalyzerTags | null; minPlayers?: number; maxPlayers?: number; playTime?: number; designer?: string; artist?: string };
export type RatingMap = Record<string, number>;
export type Membership = "yes" | "no" | "unknown";
export const RATING_KEY = "boardgame-collection-analyzer:v1";
export function isScore(x: unknown): x is number {
  return typeof x === "number" && Number.isInteger(x) && x >= 1 && x <= 10;
}
export function parseRatingBackup(text: string): RatingMap {
  if (text.length > 200_000) throw new Error("評分檔案過大");
  const data: unknown = JSON.parse(text);
  if (!data || typeof data !== "object" || !("version" in data) || data.version !== 1 || !("ratings" in data)) throw new Error("不是相容的評分備份");
  const ratings = data.ratings;
  if (!ratings || typeof ratings !== "object" || Array.isArray(ratings)) throw new Error("評分格式不正確");
  const result: RatingMap = {};
  for (const [id, score] of Object.entries(ratings)) {
    if (!/^[1-9]\d{0,11}$/.test(id) || !isScore(score)) throw new Error("評分必須是 1 至 10 的整數");
    result[id] = score;
  }
  return result;
}
export function tagIndex(games: AnalyzerGame[], key: keyof AnalyzerTags) {
  const counts = new Map<string, number>();
  for (const game of games) for (const label of new Set(game.tags?.[key] ?? [])) {
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [...counts].map(([label, count]) => ({ label, count })).sort((a,b) => b.count-a.count || a.label.localeCompare(b.label));
}
export function analyzePreference(games: AnalyzerGame[], ratings: RatingMap, membership: (game: AnalyzerGame) => Membership) {
  const yes: { game: AnalyzerGame; score: number }[] = [], no: typeof yes = [];
  let unknown = 0;
  for (const game of games) {
    const score = ratings[game.id];
    if (!isScore(score)) continue;
    const tag = membership(game);
    if (tag === "unknown") unknown++;
    else (tag === "yes" ? yes : no).push({ game, score });
  }
  const mean = (items: typeof yes) => items.reduce((n, x) => n + x.score, 0) / items.length;
  const sufficient = yes.length >= 5 && no.length >= 5;
  const yesMean = sufficient ? mean(yes) : null;
  const noMean = sufficient ? mean(no) : null;
  const gap = yesMean === null || noMean === null ? null : Math.round((yesMean - noMean) * 10 + 1e-10) / 10;
  return { yes, no, unknown, yesMean, noMean, gap };
}
export function bggMembership(game: AnalyzerGame, key: keyof AnalyzerTags, label: string): Membership {
  return game.tags === null ? "unknown" : game.tags[key].includes(label) ? "yes" : "no";
}
