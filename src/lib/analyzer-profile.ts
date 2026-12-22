import {
  analyzePreference,
  bggMembership,
  isScore,
  type AnalyzerGame,
  type Membership,
  type RatingMap,
} from '@/lib/collection-analyzer';
import { eligibleStyleGames, playstyles, styleMembership } from '@/lib/analyzer-playstyles';
import { buyFit } from '@/lib/analyzer-buy-comparison';

export type ProfileGame = AnalyzerGame & {
  weight?: number;
  baseVerified?: boolean;
  sourceType?: 'boardgame' | 'boardgameexpansion';
};

export type PreferenceGroup = 'categories' | 'mechanics' | 'styles';
export type ProfileGroup = PreferenceGroup | 'weight' | 'designer' | 'artist';
export type Preference = {
  group: PreferenceGroup;
  label: string;
  value: 'like' | 'dislike';
};
export type PreferenceBackup = { version: 1; preferences: Preference[] };
export type ProfileFacet = { group: PreferenceGroup; label: string };
export type ProfileSignal = 'positive' | 'negative' | 'neutral' | 'insufficient';
export type ProfileRow = {
  group: ProfileGroup;
  label: string;
  owned: number;
  known: number;
  unknown: number;
  ratedYes: number;
  ratedNo: number;
  yesMean: number | null;
  noMean: number | null;
  gap: number | null;
  signal: ProfileSignal;
};
export type Profile = {
  games: ProfileGame[];
  total: number;
  rated: number;
  modeLabel: string;
  rows: Record<ProfileGroup, ProfileRow[]>;
  coverage: Record<ProfileGroup, { known: number; unknown: number }>;
  facets: ProfileFacet[];
};
export type ProfileConstraints = { players?: number; minutes?: number };
export type RecommendationReason = ProfileFacet & {
  kind: 'explicit' | 'rating' | 'collection';
  gap?: number;
  owned?: number;
};
export type ProfileRecommendation = {
  game: ProfileGame;
  reasons: RecommendationReason[];
  cautions: RecommendationReason[];
  unknownStyles: Preference[];
  closest: {
    game: ProfileGame;
    jaccard: number;
    extra: { categories: string[]; mechanics: string[] };
  } | null;
};
export type RecommendationResult = {
  mode: 'preference' | 'explore';
  pool: number;
  eligible: number;
  excluded: {
    owned: number;
    expansion: number;
    unverified: number;
    duplicate: number;
    incomplete: number;
    constraintUnknown: number;
    constraintFail: number;
    disliked: number;
    noReason: number;
  };
  blockedBy: Array<ProfileFacet & { count: number }>;
  recommendations: ProfileRecommendation[];
};

export const PREFERENCE_STORAGE_KEY = 'boardgame-analyzer-preferences:v1';
export const MAX_PREFERENCES = 50;
export const COLD_START_LABEL = '收藏推測，尚非喜好';
export const WEIGHT_BANDS = ['1–2', '>2–3', '>3–4', '>4–5'] as const;
const tagGroups = ['categories', 'mechanics'] as const;
const allGroups = ['styles', 'categories', 'mechanics', 'weight', 'designer', 'artist'] as const;

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function validId(id: number): boolean {
  return Number.isSafeInteger(id) && id > 0;
}

function validWeight(weight: unknown): weight is number {
  return typeof weight === 'number' && Number.isFinite(weight) && weight >= 1 && weight <= 5;
}

function metadataText(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function splitPeople(value: string | undefined): string[] {
  return [...new Set((value ?? '').split('、').map((part) => part.trim()).filter(Boolean))];
}

function validTagList(value: unknown): value is string[] {
  return Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === 'string' && item.trim().length > 0);
}

function completeTags(game: ProfileGame): boolean {
  return !!game.tags && validTagList(game.tags.categories) && game.tags.categories.length > 0
    && validTagList(game.tags.mechanics) && game.tags.mechanics.length > 0;
}

function weightBand(weight: number): string {
  return WEIGHT_BANDS[weight <= 2 ? 0 : weight <= 3 ? 1 : weight <= 4 ? 2 : 3];
}

export function facetKey(facet: { group: string; label: string }): string {
  return JSON.stringify([facet.group, facet.label]);
}

export function enrichOwnedGames(owned: AnalyzerGame[], snapshot: ProfileGame[]): ProfileGame[] {
  const metadata = new Map<number, ProfileGame>();
  for (const game of snapshot) {
    if (game.baseVerified === true && game.sourceType === 'boardgame' && validId(game.id) && game.id !== 280885 && !metadata.has(game.id)) {
      metadata.set(game.id, game);
    }
  }
  const seen = new Set<number>();
  const result: ProfileGame[] = [];
  for (const game of eligibleStyleGames(owned)) {
    if (!validId(game.id) || game.id === 280885 || seen.has(game.id)) continue;
    seen.add(game.id);
    const extra = metadata.get(game.id);
    const original = game as ProfileGame;
    result.push({
      ...game,
      designer: metadataText(game.designer) ?? metadataText(extra?.designer),
      artist: metadataText(game.artist) ?? metadataText(extra?.artist),
      weight: validWeight(original.weight) ? original.weight : validWeight(extra?.weight) ? extra.weight : undefined,
    });
  }
  return result;
}

export function profileMembership(game: ProfileGame, group: ProfileGroup, label: string): Membership {
  if (group === 'styles') {
    const style = playstyles.find((entry) => entry.id === label);
    return style ? styleMembership(game.id, style.id) : 'unknown';
  }
  if (group === 'categories' || group === 'mechanics') {
    if (!game.tags || !validTagList(game.tags[group])) return 'unknown';
    return bggMembership(game, group, label);
  }
  if (group === 'weight') {
    return validWeight(game.weight) ? weightBand(game.weight) === label ? 'yes' : 'no' : 'unknown';
  }
  const names = splitPeople(game[group]);
  return names.length ? names.includes(label) ? 'yes' : 'no' : 'unknown';
}

function labelsFor(games: ProfileGame[], group: ProfileGroup): string[] {
  if (group === 'styles') return playstyles.map((style) => style.id);
  if (group === 'weight') return [...WEIGHT_BANDS];
  const labels = new Set<string>();
  for (const game of games) {
    if (group === 'categories' || group === 'mechanics') {
      const tags = game.tags?.[group];
      if (validTagList(tags)) for (const tag of tags) labels.add(tag);
    } else {
      for (const name of splitPeople(game[group])) labels.add(name);
    }
  }
  return [...labels].sort(compareText);
}

function hasGroupData(game: ProfileGame, group: ProfileGroup): boolean {
  if (group === 'styles') return playstyles.some((style) => styleMembership(game.id, style.id) !== 'unknown');
  if (group === 'categories' || group === 'mechanics') return validTagList(game.tags?.[group]);
  if (group === 'weight') return validWeight(game.weight);
  return splitPeople(game[group]).length > 0;
}

function makeRow(games: ProfileGame[], ratings: RatingMap, group: ProfileGroup, label: string): ProfileRow {
  const membership = (game: AnalyzerGame) => profileMembership(game, group, label);
  let owned = 0;
  let unknown = 0;
  for (const game of games) {
    const state = membership(game);
    if (state === 'yes') owned++;
    if (state === 'unknown') unknown++;
  }
  const analysis = analyzePreference(games, ratings, membership);
  const supported = analysis.yes.length >= 5 && analysis.no.length >= 5;
  const gap = supported ? analysis.gap : null;
  return {
    group, label, owned, known: games.length - unknown, unknown,
    ratedYes: analysis.yes.length, ratedNo: analysis.no.length,
    yesMean: supported ? analysis.yesMean : null,
    noMean: supported ? analysis.noMean : null,
    gap,
    signal: gap === null ? 'insufficient' : gap >= 0.5 ? 'positive' : gap <= -0.5 ? 'negative' : 'neutral',
  };
}

export function buildProfile(owned: AnalyzerGame[], ratings: RatingMap, snapshot: ProfileGame[] = []): Profile {
  const games = enrichOwnedGames(owned, snapshot);
  const rated = games.filter((game) => isScore(ratings[String(game.id)])).length;
  const rows = {} as Profile['rows'];
  const coverage = {} as Profile['coverage'];
  const facets: ProfileFacet[] = [];
  for (const group of allGroups) {
    const known = games.filter((game) => hasGroupData(game, group)).length;
    coverage[group] = { known, unknown: games.length - known };
    rows[group] = labelsFor(games, group).map((label) => makeRow(games, ratings, group, label));
    if (group !== 'styles' && group !== 'weight') {
      rows[group].sort((a, b) => b.owned - a.owned || compareText(a.label, b.label));
    }
    if (group === 'styles' || group === 'categories' || group === 'mechanics') {
      for (const row of rows[group]) {
        if (row.owned > 0) facets.push({ group, label: row.label });
      }
    }
  }
  return { games, total: games.length, rated, modeLabel: rated ? '收藏與個人評分' : COLD_START_LABEL, rows, coverage, facets };
}

export function visibleProfileRows(rows: ProfileRow[], commonLimit = 8, signalLimit = 3): ProfileRow[] {
  const common = rows.slice(0, commonLimit);
  const positive = rows.filter((row) => row.signal === 'positive')
    .sort((a, b) => (b.gap ?? 0) - (a.gap ?? 0) || b.owned - a.owned || compareText(a.label, b.label));
  const negative = rows.filter((row) => row.signal === 'negative')
    .sort((a, b) => (a.gap ?? 0) - (b.gap ?? 0) || b.owned - a.owned || compareText(a.label, b.label));
  return [...new Map([...common, ...positive.slice(0, signalLimit), ...negative.slice(0, signalLimit)]
    .map((row) => [facetKey(row), row])).values()];
}

function plainRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function exactKeys(value: Record<string, unknown>, keys: string[]): boolean {
  return Object.keys(value).length === keys.length && keys.every((key) => Object.prototype.hasOwnProperty.call(value, key));
}

export function validatePreferenceBackup(value: unknown, allowed: readonly ProfileFacet[]): PreferenceBackup | null {
  if (!plainRecord(value) || !exactKeys(value, ['version', 'preferences']) || value.version !== 1
    || !Array.isArray(value.preferences) || value.preferences.length > MAX_PREFERENCES) return null;
  const allowedKeys = new Set(allowed.map(facetKey));
  const seen = new Set<string>();
  const preferences: Preference[] = [];
  for (const entry of value.preferences) {
    if (!plainRecord(entry) || !exactKeys(entry, ['group', 'label', 'value'])) return null;
    const { group, label, value: choice } = entry;
    if ((group !== 'categories' && group !== 'mechanics' && group !== 'styles')
      || typeof label !== 'string' || !label.trim() || (choice !== 'like' && choice !== 'dislike')) return null;
    if (group === 'styles' && !playstyles.some((style) => style.id === label)) return null;
    const key = facetKey({ group, label });
    if (!allowedKeys.has(key) || seen.has(key)) return null;
    seen.add(key);
    preferences.push({ group, label, value: choice });
  }
  return { version: 1, preferences };
}

export function parsePreferenceBackup(raw: string, allowed: readonly ProfileFacet[]): PreferenceBackup | null {
  try {
    return validatePreferenceBackup(JSON.parse(raw), allowed);
  } catch {
    return null;
  }
}

function tagSet(game: ProfileGame): Set<string> {
  const keys = new Set<string>();
  for (const group of tagGroups) {
    for (const label of game.tags?.[group] ?? []) keys.add(facetKey({ group, label }));
  }
  return keys;
}

function closestOwned(candidate: ProfileGame, owned: Array<{ game: ProfileGame; tags: Set<string> }>): ProfileRecommendation['closest'] {
  const tags = tagSet(candidate);
  let best: { game: ProfileGame; tags: Set<string>; jaccard: number } | null = null;
  for (const entry of owned) {
    let shared = 0;
    for (const tag of tags) if (entry.tags.has(tag)) shared++;
    const jaccard = shared / (tags.size + entry.tags.size - shared);
    if (!best || jaccard > best.jaccard || (jaccard === best.jaccard && entry.game.id < best.game.id)) {
      best = { ...entry, jaccard };
    }
  }
  if (!best || !candidate.tags) return null;
  const matched = best;
  const extra = (group: 'categories' | 'mechanics') => [...new Set(candidate.tags?.[group] ?? [])]
    .filter((label) => !matched.tags.has(facetKey({ group, label }))).sort(compareText);
  return { game: best.game, jaccard: best.jaccard, extra: { categories: extra('categories'), mechanics: extra('mechanics') } };
}

export function rankRecommendations(
  owned: AnalyzerGame[], pool: ProfileGame[], ratings: RatingMap, preferences: readonly Preference[],
  constraints: ProfileConstraints = {}, preparedProfile?: Profile,
): RecommendationResult {
  const profile = preparedProfile ?? buildProfile(owned, ratings, pool);
  const ownedIds = new Set(owned.map((game) => game.id));
  const allowed = new Set(profile.facets.map(facetKey));
  const explicit = new Map<string, Preference>();
  for (const pref of preferences) {
    if (allowed.has(facetKey(pref)) && (pref.value === 'like' || pref.value === 'dislike')) explicit.set(facetKey(pref), pref);
  }
  const evidence = new Map<string, ProfileRow>();
  const common = new Map<string, ProfileRow>();
  for (const group of tagGroups) {
    for (const row of profile.rows[group]) {
      if (!explicit.has(facetKey(row)) && (row.signal === 'positive' || row.signal === 'negative')) {
        evidence.set(facetKey(row), row);
      }
    }
    for (const row of profile.rows[group].slice(0, group === 'categories' ? 5 : 8)) {
      if (row.owned > 0) common.set(facetKey(row), row);
    }
  }
  const positive = [...explicit.values()].some((pref) => pref.group !== 'styles' && pref.value === 'like')
    || [...evidence.values()].some((row) => row.signal === 'positive');
  const mode = positive ? 'preference' : 'explore';
  const excluded: RecommendationResult['excluded'] = {
    owned: 0, expansion: 0, unverified: 0, duplicate: 0, incomplete: 0,
    constraintUnknown: 0, constraintFail: 0, disliked: 0, noReason: 0,
  };
  const blocked = new Map<string, ProfileFacet & { count: number }>();
  const seen = new Set<number>();
  const ownedTags = profile.games.filter(completeTags).map((game) => ({ game, tags: tagSet(game) }));
  const ranked: Array<{ item: ProfileRecommendation; explicitMatch: boolean; score: number }> = [];
  let eligible = 0;
  for (const game of pool) {
    if (game.id === 280885 || game.sourceType === 'boardgameexpansion') { excluded.expansion++; continue; }
    if (ownedIds.has(game.id)) { excluded.owned++; continue; }
    if (!validId(game.id) || game.baseVerified !== true || game.sourceType !== 'boardgame') { excluded.unverified++; continue; }
    if (!completeTags(game) || !game.tags || !metadataText(game.english)) { excluded.incomplete++; continue; }
    if (seen.has(game.id)) { excluded.duplicate++; continue; }
    seen.add(game.id);
    if (constraints.players !== undefined || constraints.minutes !== undefined) {
      const fit = buyFit(game, constraints);
      if (fit.overall === 'unknown') { excluded.constraintUnknown++; continue; }
      if (fit.overall !== 'pass') { excluded.constraintFail++; continue; }
    }
    const reasons: RecommendationReason[] = [];
    const cautions: RecommendationReason[] = [];
    const unknownStyles: Preference[] = [];
    let veto = false;
    let explicitCount = 0;
    for (const pref of explicit.values()) {
      const state = profileMembership(game, pref.group, pref.label);
      if (state === 'unknown' && pref.group === 'styles') unknownStyles.push(pref);
      if (state !== 'yes') continue;
      const { group, label } = pref;
      if (pref.value === 'dislike') {
        veto = true;
        const key = facetKey(pref);
        blocked.set(key, { group, label, count: (blocked.get(key)?.count ?? 0) + 1 });
      } else {
        reasons.push({ group, label, kind: 'explicit' });
        explicitCount++;
      }
    }
    if (veto) { excluded.disliked++; continue; }
    // Eligibility means passed verified base/ownership/constraints/explicit veto, even if no positive reason.
    eligible++;
    let score = 0;
    for (const group of tagGroups) {
      const labels = [...new Set(game.tags[group])].sort(compareText);
      let contribution = 0;
      for (const label of labels) {
        const key = facetKey({ group, label });
        if (explicit.has(key)) continue;
        const row = evidence.get(key);
        if (row && row.gap !== null) {
          const reason: RecommendationReason = { group, label, kind: 'rating', gap: row.gap };
          if (row.signal === 'positive') reasons.push(reason);
          else cautions.push(reason);
          contribution += Math.max(-2, Math.min(2, row.gap));
          continue;
        }
        const frequent = common.get(key);
        if (mode === 'explore' && frequent && profile.total > 0) {
          reasons.push({ group, label, kind: 'collection', owned: frequent.owned });
          contribution += frequent.owned / profile.total;
        }
      }
      if (labels.length) score += contribution / labels.length;
    }
    if (!reasons.length) { excluded.noReason++; continue; }
    const explicitMatch = explicitCount > 0;
    score += explicitCount ? 3 + Math.min(2, explicitCount - 1) * 0.25 : 0;
    ranked.push({
      item: { game, reasons, cautions, unknownStyles, closest: closestOwned(game, ownedTags) },
      explicitMatch, score,
    });
  }
  ranked.sort((a, b) => Number(b.explicitMatch) - Number(a.explicitMatch) || b.score - a.score || a.item.game.id - b.item.game.id);
  return {
    mode, pool: pool.length, eligible, excluded,
    blockedBy: [...blocked.values()].sort((a, b) => b.count - a.count || compareText(facetKey(a), facetKey(b))),
    recommendations: ranked.map((entry) => entry.item),
  };
}
