import { describe, expect, it } from 'vitest';
import actualCatalogue from './analyzer-public-catalogue.json';
import { playstyles, playstyleCounts } from './analyzer-playstyles';
import type { RatingMap } from '@/lib/collection-analyzer';
import {
  buildProfile,
  COLD_START_LABEL,
  enrichOwnedGames,
  MAX_PREFERENCES,
  parsePreferenceBackup,
  profileMembership,
  rankRecommendations,
  validatePreferenceBackup,
  visibleProfileRows,
  type Preference,
  type ProfileFacet,
  type ProfileGame,
} from '@/lib/analyzer-profile';

function game(id: number, categories = ['Alpha'], mechanics = ['Move']): ProfileGame {
  return {
    id, title: `測試 ${id}`, english: `Synthetic ${id}`, tags: { categories, mechanics },
    minPlayers: 2, maxPlayers: 4, playTime: 60, baseVerified: true, sourceType: 'boardgame',
  };
}

function sample() {
  const owned = Array.from({ length: 11 }, (_, index) => game(900001 + index, [index < 6 ? 'Alpha' : 'Beta']));
  const ratings: RatingMap = {};
  owned.forEach((entry, index) => { ratings[String(entry.id)] = index < 6 ? (index % 2 ? 9 : 8) : 7; });
  return { owned, ratings };
}

const likeAlpha: Preference = { group: 'categories', label: 'Alpha', value: 'like' };
const dislikeAlpha: Preference = { ...likeAlpha, value: 'dislike' };

describe('personal collection profile', () => {
  it('separates unknown membership and confirms a 1.5 gap only with five ratings on both sides', () => {
    const { owned, ratings } = sample();
    const unknown = { ...game(900100), tags: null };
    ratings[String(unknown.id)] = 1;
    const profile = buildProfile([...owned, unknown], ratings);
    expect(profile.total).toBe(12);
    expect(profile.rated).toBe(12);
    expect(profile.coverage.categories).toEqual({ known: 11, unknown: 1 });
    expect(profile.rows.categories.find((row) => row.label === 'Alpha')).toMatchObject({
      owned: 6, known: 11, unknown: 1, ratedYes: 6, ratedNo: 5,
      yesMean: 8.5, noMean: 7, gap: 1.5, signal: 'positive',
    });
    expect(profile.rows.categories.find((row) => row.label === 'Beta')).toMatchObject({ gap: -1.5, signal: 'negative' });
    delete ratings[String(owned[10].id)];
    const insufficient = buildProfile([...owned, unknown], ratings).rows.categories.find((row) => row.label === 'Alpha');
    expect(insufficient).toMatchObject({ ratedYes: 6, ratedNo: 4, gap: null, yesMean: null, noMean: null, signal: 'insufficient' });
  });

  it('does not count unknown ratings or memberships as negative evidence', () => {
    const { owned, ratings } = sample();
    const missing = { ...game(910000), tags: null };
    const profile = buildProfile([...owned.slice(0, 10), missing], { ...ratings, [missing.id]: 2 });
    expect(profile.rows.categories.find((row) => row.label === 'Alpha')).toMatchObject({ ratedNo: 4, unknown: 1, gap: null });
    expect(buildProfile(owned, { [owned[0].id]: Number.NaN }).rated).toBe(0);
  });

  it('retains collection identity, constraints and tags while filling verified metadata only', () => {
    const original = { ...game(910001), title: '原收藏名稱', designer: '甲、乙、甲', playTime: 45 };
    const extra = { ...game(original.id, ['Other']), title: '其他名稱', english: 'Other', designer: '丙', artist: '丁、戊', weight: 3.25, playTime: 90 };
    const unverified = { ...game(910002), baseVerified: false, weight: 4, artist: '己' };
    const owned = [original, original, game(910002), game(280885)];
    const enriched = enrichOwnedGames(owned, [extra, unverified]);
    expect(enriched).toHaveLength(2);
    expect(enriched[0]).toMatchObject({ title: '原收藏名稱', english: original.english, tags: original.tags, designer: '甲、乙、甲', artist: '丁、戊', weight: 3.25, playTime: 45 });
    expect(enriched[1].weight).toBeUndefined();
    expect(enriched[1].artist).toBeUndefined();
    const profile = buildProfile(owned, {}, [extra, unverified]);
    expect(profile.rows.designer.map((row) => row.owned)).toEqual([1, 1]);
    expect(profile.rows.artist).toHaveLength(2);
    expect(profile.coverage.weight).toEqual({ known: 1, unknown: 1 });
    expect(profile.rows.weight.map((row) => row.owned)).toEqual([0, 0, 1, 0]);
    expect(profile.rows.styles).toHaveLength(8);
  });

  it('places weight boundaries in exactly one band and treats invalid weights as unknown', () => {
    const owned = [1, 2, 2.1, 3, 3.1, 4, 4.1, 5, 0, 5.1].map((weight, index) => ({ ...game(920000 + index), weight }));
    const profile = buildProfile(owned, {});
    expect(profile.rows.weight.map((row) => row.owned)).toEqual([2, 2, 2, 2]);
    expect(profile.coverage.weight.unknown).toBe(2);
  });

  it('keeps supported uncommon positive and negative rows alongside frequent rows', () => {
    const { owned, ratings } = sample();
    const rows = buildProfile(owned, ratings).rows.categories;
    expect(visibleProfileRows(rows, 0, 1).map((row) => row.label)).toEqual(['Alpha', 'Beta']);
  });
});

describe('deterministic discovery', () => {
  it('uses a cold-start collection label and orders equal evidence by numeric ID', () => {
    const owned = [game(930001)];
    const pool = [game(930005), game(930003), game(930004, ['Other'], ['Other'])];
    expect(buildProfile(owned, {}).modeLabel).toBe(COLD_START_LABEL);
    const first = rankRecommendations(owned, pool, {}, []);
    const second = rankRecommendations(owned, [...pool].reverse(), {}, []);
    expect(first.mode).toBe('explore');
    expect(first.recommendations.map((entry) => entry.game.id)).toEqual([930003, 930005]);
    expect(second.recommendations).toEqual(first.recommendations);
    expect(first.excluded.noReason).toBe(1);
    expect(first.recommendations[0].reasons.every((reason) => reason.kind === 'collection')).toBe(true);
    expect(rankRecommendations([], pool, {}, []).recommendations).toEqual([]);
  });

  it('excludes owned, expansion, duplicates, unverified and incomplete entries', () => {
    const owned = [game(940001)];
    const pool: ProfileGame[] = [owned[0], game(280885), game(940002), game(940002),
      { ...game(940003), baseVerified: false }, { ...game(940004), baseVerified: undefined },
      { ...game(940005), tags: null }, game(940006, []), game(940007, ['Alpha'], []), { ...game(940008), sourceType: 'boardgameexpansion' }, { ...game(940009), sourceType: undefined }];
    const result = rankRecommendations(owned, pool, {}, []);
    expect(result.pool).toBe(11);
    expect(result.eligible).toBe(1);
    expect(result.excluded).toMatchObject({ owned: 1, expansion: 2, duplicate: 1, unverified: 3, incomplete: 3 });
    expect(result.recommendations.map((entry) => entry.game.id)).toEqual([940002]);
  });

  it('uses strict inclusive player and time boundaries and counts missing constraints', () => {
    const owned = [game(950001)];
    const pool = [game(950002), { ...game(950003), playTime: 61 }, { ...game(950004), maxPlayers: 3 },
      { ...game(950005), playTime: undefined }, { ...game(950006), maxPlayers: undefined, minPlayers: undefined }];
    const result = rankRecommendations(owned, pool, {}, [], { players: 4, minutes: 60 });
    expect(result.recommendations.map((entry) => entry.game.id)).toEqual([950002]);
    expect(result.excluded.constraintFail).toBe(2);
    expect(result.excluded.constraintUnknown).toBe(2);
    expect(rankRecommendations(owned, [pool[0]], {}, [], { players: 2, minutes: 60 }).eligible).toBe(1);
    expect(rankRecommendations(owned, [pool[0]], {}, [], { players: 1 }).eligible).toBe(0);
  });

  it('lets a stated like override a negative gap and a stated dislike block a positive gap', () => {
    const { owned, ratings } = sample();
    const pool = [game(960001, ['Alpha']), game(960002, ['Beta']), game(960003, ['Alpha', 'Beta'])];
    const likeBeta: Preference = { group: 'categories', label: 'Beta', value: 'like' };
    const result = rankRecommendations(owned, pool, ratings, [dislikeAlpha, likeBeta]);
    expect(result.mode).toBe('preference');
    expect(result.excluded.disliked).toBe(2);
    expect(result.blockedBy).toEqual([{ group: 'categories', label: 'Alpha', count: 2 }]);
    expect(result.recommendations).toHaveLength(1);
    expect(result.recommendations[0].game.id).toBe(960002);
    expect(result.recommendations[0].reasons).toEqual([{ group: 'categories', label: 'Beta', kind: 'explicit' }]);
    expect(result.recommendations[0].cautions).toEqual([]);
    const preference = rankRecommendations(owned, pool.slice(0, 2), ratings, [likeBeta]);
    expect(preference.recommendations[0].game.id).toBe(960002);
  });

  it('requires positive evidence in preference mode and reports overlap and additional raw tags', () => {
    const { owned, ratings } = sample();
    const result = rankRecommendations(owned, [game(970001, ['Alpha', 'New'], ['Move', 'Flip']), game(970002, ['Beta'])], ratings, []);
    expect(result.recommendations).toHaveLength(1);
    expect(result.recommendations[0].reasons[0]).toMatchObject({ kind: 'rating', gap: 1.5 });
    expect(result.recommendations[0].closest).toMatchObject({ game: { id: 900001 }, jaccard: 0.5, extra: { categories: ['New'], mechanics: ['Flip'] } });
    expect(result.excluded.noReason).toBe(1);
  });

  it('keeps only negative preferences exploratory and never fabricates a custom membership', () => {
    const owned = [game(980001), game(980002, ['Beta'])];
    const candidate = game(980003, ['Beta']);
    const result = rankRecommendations(owned, [candidate, game(980004)], {}, [dislikeAlpha]);
    expect(result.mode).toBe('explore');
    expect(result.excluded.disliked).toBe(1);
    expect(result.recommendations[0].game.id).toBe(candidate.id);
    expect(profileMembership(candidate, 'styles', 'space')).toBe('unknown');
    expect(profileMembership(candidate, 'styles', 'invented')).toBe('unknown');
    const unknown = rankRecommendations(owned, [candidate], {}, [{ group: 'styles', label: 'space', value: 'like' }]);
    expect(unknown.mode).toBe('explore');
    expect(unknown.recommendations[0].reasons.some((reason) => reason.group === 'styles')).toBe(false);
  });

  it('does not reward extra unrelated tags or duplicate tags', () => {
    const { owned, ratings } = sample();
    const pool = [game(990001, ['Alpha', 'Extra', 'More']), game(990002, ['Alpha']), game(990003, ['Alpha', 'Alpha'])];
    const ranked = rankRecommendations(owned, pool, ratings, []);
    expect(ranked.recommendations.map((entry) => entry.game.id)).toEqual([990002, 990003, 990001]);
  });
});

describe('local preference backup validation', () => {
  const allowed: ProfileFacet[] = [{ group: 'categories', label: 'Alpha' }, { group: 'styles', label: 'space' }];
  const backup = { version: 1, preferences: [likeAlpha] };

  it('round-trips valid versioned values and rejects malformed or unsupported backups', () => {
    expect(parsePreferenceBackup(JSON.stringify(backup), allowed)).toEqual(backup);
    expect(parsePreferenceBackup('{', allowed)).toBeNull();
    for (const invalid of [null, [], {}, { ...backup, version: 2 }, { ...backup, extra: true },
      { ...backup, preferences: [likeAlpha, dislikeAlpha] },
      { ...backup, preferences: [{ ...likeAlpha, value: 'maybe' }] },
      { ...backup, preferences: [{ ...likeAlpha, group: 'artist' }] },
      { ...backup, preferences: [{ ...likeAlpha, label: 'Not owned' }] },
      { ...backup, preferences: [{ ...likeAlpha, label: '__proto__' }] },
      { ...backup, preferences: [{ ...likeAlpha, group: 'constructor' }] },
      { ...backup, preferences: [{ ...likeAlpha, group: 'styles', label: 'invented' }] },
      { ...backup, preferences: [Object.create(likeAlpha)] }]) {
      expect(validatePreferenceBackup(invalid, allowed)).toBeNull();
    }
    expect(parsePreferenceBackup('{"version":1,"preferences":[],"__proto__":{}}', allowed)).toBeNull();
  });

  it('accepts exactly fifty unique entries and rejects fifty-one', () => {
    const entries: Preference[] = Array.from({ length: MAX_PREFERENCES + 1 }, (_, index) => ({ group: 'mechanics', label: `Synthetic ${index}`, value: 'like' }));
    expect(validatePreferenceBackup({ version: 1, preferences: entries.slice(0, 50) }, entries)?.preferences).toHaveLength(50);
    expect(validatePreferenceBackup({ version: 1, preferences: entries }, entries)).toBeNull();
  });
});

describe('known custom classification regression', () => {
  it('matches the full approved eight-style audit counts, not all unknown', () => {
    const games=actualCatalogue.map(g=>({id:g.bggId,title:g.name,english:g.name,tags:null}));
    const p=buildProfile(games,{});
    expect(p.total).toBe(151);
    expect(p.rows.styles.map(r=>r.owned)).toEqual([97,124,51,102,48,150,100,23]);
    expect(p.rows.styles.map(r=>r.unknown)).toEqual([7,0,0,2,2,0,3,0]);
    expect(p.rows.styles.map(r=>r.owned)).toEqual(playstyles.map(s=>playstyleCounts(p.games,s.id).yes));
  });
  it('treats empty BGG lists as unknown, not confirmed no',()=>{
    expect(profileMembership(game(998001, [], ['Move']), 'categories','Alpha')).toBe('unknown');
  });
});