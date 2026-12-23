import { buyFit, completeBuyTags, positiveInteger } from './analyzer-buy-comparison';
import { facetKey, profileMembership, validatePreferenceBackup, type Preference, type PreferenceBackup, type Profile, type ProfileConstraints, type ProfileFacet, type ProfileGame, type ProfileRecommendation } from './analyzer-profile';
import { parseRatingBackup, type RatingMap } from './collection-analyzer';

export type ReportGame = ProfileGame & { image?: string; pageId?: string; chineseName?: string };
export type WeightGroup = 'heavy' | 'other' | 'unknown';
export const weightLabels = { heavy: '重度超過 3', other: '重度不超過 3', unknown: '沒有重度資料' } as const;
export const weightGroups = Object.keys(weightLabels) as WeightGroup[];
export function weightGroup(game: ReportGame): WeightGroup {
  const weight = game.weight;
  return typeof weight !== 'number' || !Number.isFinite(weight) || weight < 1 || weight > 5 ? 'unknown' : weight > 3 ? 'heavy' : 'other';
}
export function weightLists(games: ReportGame[]) {
  const lists: Record<WeightGroup, ReportGame[]> = { heavy: [], other: [], unknown: [] };
  for (const game of games) lists[weightGroup(game)].push(game);
  return lists;
}
export function displayTitle(game: ReportGame) {
  return game.chineseName?.trim() || game.title?.trim() || game.english;
}
export function fullTitle(game: ReportGame) {
  const title = displayTitle(game);
  return game.english && title !== game.english ? `${title} · ${game.english}` : title;
}
function normalize(value: string) {
  return value.normalize('NFKC').trim().toLocaleLowerCase().replace(/\s+/g, ' ');
}
export function matchesName(game: ReportGame, query: string) {
  const term = normalize(query);
  return !term || [game.title, game.english, game.chineseName].some(name => typeof name === 'string' && normalize(name).includes(term));
}
export function representativeGames(games: ReportGame[]) {
  return [...games].sort((a, b) => Number(Boolean(b.image)) - Number(Boolean(a.image)) || a.english.localeCompare(b.english, 'en') || a.id - b.id).slice(0, 3);
}
export function parseConstraint(raw: string): number | undefined | null {
  const text = raw.trim();
  if (!text) return undefined;
  const number = Number(text);
  return /^\d+$/.test(text) && positiveInteger(number) ? number : null;
}

/** Include eligible games without a positive reason in explicit name searches only. */
export function searchableCandidates(profile: Profile, pool: ReportGame[], preferences: Preference[], constraints: ProfileConstraints) {
  const owned = new Set(profile.games.map(game => game.id));
  const seen = new Set<number>();
  const facets = new Set(profile.facets.map(facetKey));
  const vetoes = preferences.filter(pref => pref.value === 'dislike' && facets.has(facetKey(pref)));
  return pool.filter(game => {
    if (!positiveInteger(game.id) || game.id === 280885 || owned.has(game.id) || game.baseVerified !== true || game.sourceType !== 'boardgame' || !game.english?.trim() || !completeBuyTags(game)) return false;
    if (!game.tags || [game.tags.categories, game.tags.mechanics].some(labels => labels.some(label => !label.trim()))) return false;
    if (seen.has(game.id)) return false;
    seen.add(game.id);
    return buyFit(game, constraints).overall === 'pass' && !vetoes.some(pref => profileMembership(game, pref.group, pref.label) === 'yes');
  });
}
export type DiscoveryEntry = { game: ReportGame; recommendation: ProfileRecommendation | null };
export function discoveryEntries(recommendations: ProfileRecommendation[], eligible: ReportGame[], query: string, feedback: Feedback): DiscoveryEntry[] {
  const entries: DiscoveryEntry[] = recommendations.map(recommendation => ({ game: recommendation.game, recommendation }));
  if (query.trim()) {
    const ranked = new Set(recommendations.map(item => item.game.id));
    for (const game of eligible) if (!ranked.has(game.id)) entries.push({ game, recommendation: null });
  }
  return entries.filter(({ game }) => !feedback.games[game.id]?.skip && matchesName(game, query));
}

export const FEEDBACK_KEY = 'boardgame-analyzer-feedback:v1';
export const skipReasons = ['人數不合', '時間太長', '價格太高', '主題無感', '已有類似遊戲', '其他'] as const;
export const playedChoices = ['想再玩', '還好', '不想再開', '暫不評分'] as const;
export const quizChoices = ['都喜歡', '都不想玩', '沒玩過／不了解'] as const;
export const quizPairs = [[0, 1], [1, 2], [0, 2]] as const;
export type GameFeedback = { wish?: true; skip?: typeof skipReasons[number]; played?: typeof playedChoices[number]; note?: string };
export type QuizAnswer = { pair: [number, number]; value: number | typeof quizChoices[number] };
export type Feedback = { version: 1; games: Record<string, GameFeedback>; quiz: QuizAnswer[] };
export const emptyFeedback = (): Feedback => ({ version: 1, games: {}, quiz: [] });
export type FeedbackField = 'wish' | 'skip' | 'played';
export function changeFeedback(current: Feedback, id: number, patch: Partial<GameFeedback>): Feedback {
  const games = { ...current.games };
  const entry = { ...games[id], ...patch };
  if (!entry.wish) delete entry.wish;
  if (!entry.skip) delete entry.skip;
  if (!entry.played) { delete entry.played; delete entry.note; }
  if (!entry.note) delete entry.note;
  if (Object.keys(entry).length) games[id] = entry;
  else delete games[id];
  return { ...current, games };
}
function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
}
function exact(value: Record<string, unknown>, keys: string[]) {
  return Object.keys(value).length === keys.length && keys.every(key => Object.prototype.hasOwnProperty.call(value, key));
}
function oneOf<T extends string>(value: unknown, choices: readonly T[]): value is T {
  return typeof value === 'string' && choices.some(choice => value === choice);
}
function invalid(): never { throw new Error('不支援的分析備份格式'); }
export function validateFeedback(value: unknown, ids: ReadonlySet<number>): Feedback {
  if (!record(value) || !exact(value, ['version', 'games', 'quiz']) || value.version !== 1 || !record(value.games) || !Array.isArray(value.quiz) || value.quiz.length > quizPairs.length) return invalid();
  const result = emptyFeedback();
  for (const [key, item] of Object.entries(value.games)) {
    const id = Number(key);
    if (!/^[1-9]\d*$/.test(key) || !positiveInteger(id) || id === 280885 || !ids.has(id) || !record(item) || !Object.keys(item).length || Object.keys(item).some(field => !['wish', 'skip', 'played', 'note'].includes(field))) return invalid();
    const entry: GameFeedback = {};
    if ('wish' in item) { if (item.wish !== true) return invalid(); entry.wish = true; }
    if ('skip' in item) { if (!oneOf(item.skip, skipReasons)) return invalid(); entry.skip = item.skip; }
    if ('played' in item) { if (!oneOf(item.played, playedChoices)) return invalid(); entry.played = item.played; }
    if ('note' in item) {
      if (!entry.played || typeof item.note !== 'string' || !item.note.trim() || item.note.length > 500) return invalid();
      entry.note = item.note;
    }
    result.games[key] = entry;
  }
  const books: Array<number | undefined> = [];
  for (const [index, answer] of value.quiz.entries()) {
    if (!record(answer) || !exact(answer, ['pair', 'value']) || !Array.isArray(answer.pair) || answer.pair.length !== 2) return invalid();
    const [left, right] = answer.pair;
    if (!positiveInteger(left) || !positiveInteger(right) || left === right || left === 280885 || right === 280885 || !ids.has(left) || !ids.has(right)) return invalid();
    const [a, b] = quizPairs[index];
    if ((books[a] !== undefined && books[a] !== left) || (books[b] !== undefined && books[b] !== right)) return invalid();
    books[a] = left; books[b] = right;
    if (new Set(books.filter(id => id !== undefined)).size !== books.filter(id => id !== undefined).length) return invalid();
    const choice = answer.value;
    if (choice !== left && choice !== right && !oneOf(choice, quizChoices)) return invalid();
    result.quiz.push({ pair: [left, right], value: choice });
  }
  return result;
}
export function quizBooks(representatives: ReportGame[], quiz: QuizAnswer[], known: Map<number, ReportGame>) {
  const chosen: ReportGame[] = [];
  for (const [index, answer] of quiz.entries()) {
    const [a, b] = quizPairs[index];
    const left = known.get(answer.pair[0]);
    const right = known.get(answer.pair[1]);
    if (!left || !right) return [];
    chosen[a] = left; chosen[b] = right;
  }
  for (const game of representatives) if (!chosen.some(entry => entry?.id === game.id) && chosen.length < 3) chosen.push(game);
  return chosen;
}
export const MAX_BACKUP_BYTES = 2000000;
export type AnalyzerBackup = { version: 2; ratings: RatingMap; preferences: PreferenceBackup; feedback: Feedback };
export function parseAnalyzerBackup(text: string, facets: ProfileFacet[], ids: ReadonlySet<number>): AnalyzerBackup | { version: 1; ratings: RatingMap } {
  if (new TextEncoder().encode(text).length > MAX_BACKUP_BYTES) return invalid();
  const data: unknown = JSON.parse(text);
  if (!record(data)) return invalid();
  if (data.version === 1 && exact(data, ['version', 'ratings'])) return { version: 1, ratings: parseRatingBackup(text) };
  if (data.version !== 2 || !exact(data, ['version', 'ratings', 'preferences', 'feedback'])) return invalid();
  const ratings = parseRatingBackup(JSON.stringify({ version: 1, ratings: data.ratings }));
  const preferences = validatePreferenceBackup(data.preferences, facets);
  if (!preferences) return invalid();
  return { version: 2, ratings, preferences, feedback: validateFeedback(data.feedback, ids) };
}

/** Restore the previous contents if any write or its read-back fails. */
export function writeAnalyzerStorage(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>, entries: Array<[string, string | null]>) {
  const previous = entries.map(([key]) => [key, storage.getItem(key)] as const);
  let attempted = 0;
  try {
    for (const [key, value] of entries) {
      attempted++;
      if (value === null) storage.removeItem(key);
      else storage.setItem(key, value);
      if (storage.getItem(key) !== value) throw new Error('儲存內容無法核對');
    }
  } catch {
    let restored = true;
    for (const [key, value] of previous.slice(0, attempted).reverse()) {
      try {
        if (storage.getItem(key) !== value) {
          if (value === null) storage.removeItem(key);
          else storage.setItem(key, value);
        }
        if (storage.getItem(key) !== value) restored = false;
      } catch { restored = false; }
    }
    throw new Error(restored ? '儲存失敗，原資料已保留。' : '儲存失敗，部分原資料無法還原。請先核對本機紀錄。');
  }
}
