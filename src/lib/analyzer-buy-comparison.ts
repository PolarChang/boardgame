import { eligibleStyleGames, playstyles, styleMembership } from "./analyzer-playstyles";
import type { Playstyle } from "./analyzer-playstyles";
import { analyzePreference, isScore } from "./collection-analyzer";
import type { AnalyzerGame, AnalyzerTags, Membership, RatingMap } from "./collection-analyzer";

export type BuyConstraints = { players?: number; minutes?: number };
export type BuyFit = "pass" | "fail" | "unknown";
export type BuyPreferences = { mechanic?: string; style?: Playstyle };

export function positiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

export function parseBuyId(value: string): number | null {
  if (!/^[1-9]\d{0,15}$/.test(value)) return null;
  const id = Number(value);
  return positiveInteger(id) && id !== 280885 ? id : null;
}

export function searchBuyGames(games: AnalyzerGame[], query: string) {
  const normalize = (text: string) => text.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
  const term = normalize(query);
  if (!term) return [];
  return eligibleStyleGames(games).filter(game =>
    normalize(game.title).includes(term) || normalize(game.english).includes(term)
  ).sort((a, b) => a.id - b.id);
}

export function completeBuyTags(game: AnalyzerGame): AnalyzerTags | null {
  const clean = (values: string[]) => [...new Set(values.map(value => value.trim()).filter(Boolean))];
  if (!game.tags) return null;
  const categories = clean(game.tags.categories);
  const mechanics = clean(game.tags.mechanics);
  return categories.length && mechanics.length ? { categories, mechanics } : null;
}

export function buyFit(game: AnalyzerGame, constraints: BuyConstraints) {
  const { players, minutes } = constraints;
  const { minPlayers, maxPlayers, playTime } = game;
  const playerFit: BuyFit = players === undefined ? "pass"
    : !positiveInteger(players) || !positiveInteger(minPlayers) || !positiveInteger(maxPlayers) || minPlayers > maxPlayers ? "unknown"
    : players >= minPlayers && players <= maxPlayers ? "pass" : "fail";
  const timeFit: BuyFit = minutes === undefined ? "pass"
    : !positiveInteger(minutes) || !positiveInteger(playTime) ? "unknown"
    : playTime <= minutes ? "pass" : "fail";
  const overall: BuyFit = playerFit === "fail" || timeFit === "fail" ? "fail"
    : playerFit === "unknown" || timeFit === "unknown" ? "unknown" : "pass";
  return { players: playerFit, minutes: timeFit, overall };
}

export function buyPreference(game: AnalyzerGame, preferences: BuyPreferences) {
  const tags = completeBuyTags(game);
  const mechanic: Membership | null = !preferences.mechanic ? null : !tags ? "unknown"
    : tags.mechanics.includes(preferences.mechanic) ? "yes" : "no";
  const style = preferences.style ? styleMembership(game.id, preferences.style) : null;
  return { mechanic, style };
}

function difference(left: AnalyzerTags, right: AnalyzerTags): AnalyzerTags {
  return {
    categories: left.categories.filter(label => !right.categories.includes(label)),
    mechanics: left.mechanics.filter(label => !right.mechanics.includes(label)),
  };
}

function overlap(left: AnalyzerTags, right: AnalyzerTags) {
  const shared = {
    categories: left.categories.filter(label => right.categories.includes(label)),
    mechanics: left.mechanics.filter(label => right.mechanics.includes(label)),
  };
  const count = shared.categories.length + shared.mechanics.length;
  const union = left.categories.length + left.mechanics.length + right.categories.length + right.mechanics.length - count;
  return { shared, jaccard: count / union };
}

export function compareBuyCandidate(candidate: AnalyzerGame, games: AnalyzerGame[], ratings: RatingMap, constraints: BuyConstraints = {}) {
  const collection = eligibleStyleGames(games).filter(game => positiveInteger(game.id));
  const owned = collection.some(game => game.id === candidate.id);
  const others = collection.filter(game => game.id !== candidate.id);
  const candidateTags = completeBuyTags(candidate);
  const fit = buyFit(candidate, constraints);
  const eligible = positiveInteger(candidate.id) && candidate.id !== 280885 && fit.overall === "pass";
  const candidateStyles = playstyles.filter(style => styleMembership(candidate.id, style.id) === "yes");
  const knownCategories = new Set<string>();
  const knownMechanics = new Set<string>();
  let excluded = 0, unknown = 0, unknownTags = 0, covered = 0, feasible = 0;
  const matches: {
    game: AnalyzerGame;
    shared: AnalyzerTags | null;
    extra: AnalyzerTags | null;
    sharedStyles: typeof candidateStyles;
    jaccard: number | null;
    score: number | null;
  }[] = [];

  for (const game of others) {
    const tags = completeBuyTags(game);
    if (tags) {
      covered++;
      for (const label of tags.categories) knownCategories.add(label);
      for (const label of tags.mechanics) knownMechanics.add(label);
    }
    const status = buyFit(game, constraints).overall;
    if (status === "fail") { excluded++; continue; }
    if (status === "unknown") { unknown++; continue; }
    feasible++;
    if (!tags) unknownTags++;
    if (!eligible) continue;
    const common = candidateTags && tags ? overlap(candidateTags, tags) : null;
    const sharedStyles = candidateStyles.filter(style => styleMembership(game.id, style.id) === "yes");
    if (!common?.jaccard && !sharedStyles.length) continue;
    matches.push({
      game,
      shared: common?.shared ?? null,
      extra: candidateTags && tags ? difference(candidateTags, tags) : null,
      sharedStyles,
      jaccard: common?.jaccard ?? null,
      score: isScore(ratings[game.id]) ? ratings[game.id] : null,
    });
  }
  // Only positive audited agreements break BGG ties. Unknown evidence never adds a penalty.
  matches.sort((a, b) => (b.jaccard ?? 0) - (a.jaccard ?? 0)
    || b.sharedStyles.length - a.sharedStyles.length || a.game.id - b.game.id);
  const collectionExtra = candidateTags && covered > 0 ? difference(candidateTags, {
    categories: [...knownCategories], mechanics: [...knownMechanics],
  }) : null;
  return {
    owned, fit, eligible, excluded, unknown, unknownTags, feasible, covered,
    total: others.length, collectionExtra, matches: matches.slice(0, 3),
  };
}

/** A separate observational view of rated games; never feeds the similarity ranking. */
export function buyRatingSignals(candidate: AnalyzerGame, games: AnalyzerGame[], ratings: RatingMap) {
  const others = eligibleStyleGames(games).filter(game => game.id !== candidate.id);
  const tags = completeBuyTags(candidate);
  const candidateLabels: { group: keyof AnalyzerTags | "custom"; label: string; membership: (game: AnalyzerGame) => Membership }[] = [];
  for (const group of ["categories", "mechanics"] as const) {
    for (const label of tags?.[group] ?? []) candidateLabels.push({
      group, label, membership: game => {
        const known = completeBuyTags(game);
        return known ? known[group].includes(label) ? "yes" : "no" : "unknown";
      },
    });
  }
  for (const style of playstyles) if (styleMembership(candidate.id, style.id) === "yes") {
    candidateLabels.push({ group: "custom", label: style.label, membership: game => styleMembership(game.id, style.id) });
  }
  const supported = candidateLabels.flatMap(({ group, label, membership }) => {
    const result = analyzePreference(others, ratings, membership);
    return result.gap === null ? [] : [{ group, label, gap: result.gap, yes: result.yes.length, no: result.no.length, unknown: result.unknown }];
  }).sort((a,b) => Math.abs(b.gap) - Math.abs(a.gap) || a.label.localeCompare(b.label));
  return { checked: candidateLabels.length, sufficient: supported.length, signals: supported.slice(0,3) };
}