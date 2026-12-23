import { describe, expect, it } from 'vitest';
import catalogue from './analyzer-public-catalogue.json';
import snapshot from './analyzer-discovery-snapshot.json';
import { buildProfile, rankRecommendations, type Preference } from './analyzer-profile';
import { playstyles, styleMembership } from './analyzer-playstyles';
import { changeFeedback, discoveryEntries, emptyFeedback, matchesName, parseAnalyzerBackup, parseConstraint, quizBooks, representativeGames, searchableCandidates, validateFeedback, weightLists, writeAnalyzerStorage, type Feedback, type ReportGame } from './analyzer-report';

function game(id: number, weight?: number): ReportGame {
  return { id, title: `測試遊戲 ${id}`, english: `Example ${id}`, weight, tags: { categories: ['Economic'], mechanics: ['Auction'] }, minPlayers: 1, maxPlayers: 4, playTime: 60, baseVerified: true, sourceType: 'boardgame' };
}
const pool: ReportGame[] = snapshot.games.map(item => ({ ...item, sourceType: item.sourceType === 'boardgame' ? 'boardgame' : undefined }));
const ids = new Set([990001, 990002, 990003, 990004]);
const valid: Feedback = {
  version: 1,
  games: { '990004': { wish: true, played: '想再玩', note: '想和朋友再玩一次', skip: '時間太長' } },
  quiz: [{ pair: [990001, 990002], value: 990001 }, { pair: [990002, 990003], value: '都喜歡' }, { pair: [990001, 990003], value: '沒玩過／不了解' }],
};

describe('BOARD-38 collection report', () => {
  it('reproduces the public fixture weight split and distinguishes all fourteen unknown style decisions', () => {
    const owned = catalogue.map(item => ({ id: item.bggId, title: item.name, english: item.name, tags: null }));
    const profile = buildProfile(owned, {}, pool);
    const lists = weightLists(profile.games);
    expect(profile.total).toBe(151);
    expect([lists.heavy.length, lists.other.length, lists.unknown.length]).toEqual([78, 67, 6]);
    expect(new Set([...lists.heavy, ...lists.other, ...lists.unknown].map(item => item.id)).size).toBe(151);
    expect(profile.rows.styles.reduce((sum, row) => sum + row.unknown, 0)).toBe(14);
    expect(profile.rows.styles.reduce((sum, row) => sum + row.known, 0)).toBe(1194);
    expect(profile.total * playstyles.length).toBe(1208);
    expect(profile.games.some(item => item.id === 280885)).toBe(false);
    expect(searchableCandidates(profile, pool, [], {})).toHaveLength(280);
  });
  it('responds to additions, removals, duplicate IDs, expansions and inclusive weight boundaries', () => {
    const owned = [game(990001, 3), game(990002, 3.01), game(990003), game(990001, 3), game(280885, 4)];
    const first = buildProfile(owned, {});
    const lists = weightLists(first.games);
    expect(lists.heavy.map(item => item.id)).toEqual([990002]);
    expect(lists.other.map(item => item.id)).toEqual([990001]);
    expect(lists.unknown.map(item => item.id)).toEqual([990003]);
    const changed = buildProfile([game(990001, 5), game(990003, 1), game(990004, 0)], {});
    expect(weightLists(changed.games).heavy.map(item => item.id)).toEqual([990001]);
    expect(weightLists(changed.games).other.map(item => item.id)).toEqual([990003]);
    expect(weightLists(changed.games).unknown.map(item => item.id)).toEqual([990004]);
    expect(weightLists(buildProfile([], {}).games)).toEqual({ heavy: [], other: [], unknown: [] });
    expect(playstyles.every(style => styleMembership(990004, style.id) === 'unknown')).toBe(true);
    expect(changed.rows.styles.every(row => row.unknown === 3 && row.ratedNo === 0)).toBe(true);
  });
  it('uses actual cover-bearing records first and retains searchable original titles', () => {
    const owned = [game(990001), { ...game(990002), image: '/fixture.png' }, game(990003), game(990004)];
    const chosen = representativeGames(owned);
    expect(chosen).toHaveLength(3);
    expect(chosen[0].id).toBe(990002);
    expect(chosen.every(item => owned.includes(item))).toBe(true);
    expect(matchesName(chosen[0], '測試遊戲')).toBe(true);
    expect(matchesName(chosen[0], '  EXAMPLE  ９９０００２ ')).toBe(true);
    expect(matchesName(chosen[0], '不存在的遊戲')).toBe(false);
  });
});

describe('BOARD-38 discovery evidence', () => {
  it('keeps the existing order, applies hard constraints and only exposes reasonless games on explicit search', () => {
    const owned = [game(990001)];
    const external = [game(990002), { ...game(990003), tags: { categories: ['Other'], mechanics: ['Other'] } }, { ...game(990004), playTime: undefined }, { ...game(990005), minPlayers: 2 }, game(280885), owned[0], game(990002)];
    const profile = buildProfile(owned, {});
    const constraints = { players: 1, minutes: 60 };
    const ranked = rankRecommendations(owned, external, {}, [], constraints, profile);
    const eligible = searchableCandidates(profile, external, [], constraints);
    expect(eligible.map(item => item.id)).toEqual([990002, 990003]);
    expect(eligible.length).toBe(ranked.eligible);
    expect(discoveryEntries(ranked.recommendations, eligible, '', emptyFeedback()).map(item => item.game.id)).toEqual([990002]);
    expect(discoveryEntries(ranked.recommendations, eligible, 'Example 990003', emptyFeedback())).toEqual([{ game: external[1], recommendation: null }]);
    const veto: Preference = { group: 'mechanics', label: 'Auction', value: 'dislike' };
    expect(searchableCandidates(profile, external, [veto], constraints).map(item => item.id)).toEqual([990003]);
    expect(['', '1', '60', '0', '-2', '1.5', 'NaN'].map(parseConstraint)).toEqual([undefined, 1, 60, null, null, null, null]);
    const skipped = changeFeedback(emptyFeedback(), 990002, { skip: '人數不合' });
    expect(discoveryEntries(ranked.recommendations, eligible, '', skipped)).toEqual([]);
    expect(rankRecommendations(owned, external, {}, [], constraints, profile)).toEqual(ranked);
  });
});

describe('BOARD-38 independent browser feedback and backup', () => {
  it('preserves wish and played simultaneously and withdraws individual records', () => {
    const wished = changeFeedback(emptyFeedback(), 990004, { wish: true });
    const played = changeFeedback(wished, 990004, { played: '還好', note: '下次再試' });
    const skipped = changeFeedback(played, 990004, { skip: '價格太高' });
    expect(skipped.games[990004]).toEqual({ wish: true, played: '還好', note: '下次再試', skip: '價格太高' });
    expect(changeFeedback(skipped, 990004, { skip: undefined })).toEqual(played);
    expect(changeFeedback(played, 990004, { played: undefined })).toEqual(wished);
    expect(changeFeedback(wished, 990004, { wish: undefined })).toEqual(emptyFeedback());
    expect(validateFeedback(JSON.parse(JSON.stringify(valid)), ids)).toEqual(valid);
  });
  it('keeps raw pairs stable across a change in representative order', () => {
    const known = new Map([...ids].map(id => [id, game(id)]));
    const books = quizBooks([game(990004), game(990003), game(990002)], valid.quiz.slice(0, 2), known);
    expect(books.map(item => item.id)).toEqual([990001, 990002, 990003]);
  });
  it('accepts legacy ratings and round-trips a strict full backup', () => {
    const legacy = { version: 1, ratings: { '990001': 8 } };
    const full = { version: 2, ratings: legacy.ratings, preferences: { version: 1, preferences: [] }, feedback: valid };
    expect(parseAnalyzerBackup(JSON.stringify(legacy), [], ids)).toEqual(legacy);
    expect(parseAnalyzerBackup(JSON.stringify(full), [], ids)).toEqual(full);
    for (const invalid of [
      { ...full, version: 3 }, { ...full, ratings: { 1: 11 } }, { ...full, extra: true },
      { ...full, preferences: { version: 1, preferences: [{ group: 'categories', label: 'Unknown', value: 'like' }] } },
      { ...full, feedback: { ...valid, games: { '280885': { wish: true } } } },
      { ...full, feedback: { ...valid, games: { '999999': { wish: true } } } },
      { ...full, feedback: { ...valid, games: { '990004': { note: '沒有評價' } } } },
      { ...full, feedback: { ...valid, games: { '990004': { skip: '不支援理由' } } } },
      { ...full, feedback: { ...valid, quiz: [{ pair: [990001, 990002], value: 990003 }] } },
      { ...full, feedback: { ...valid, quiz: [valid.quiz[0], { pair: [990001, 990003], value: '都喜歡' }] } },
      { ...full, feedback: { ...valid, quiz: [...valid.quiz, valid.quiz[0]] } },
    ]) expect(() => parseAnalyzerBackup(JSON.stringify(invalid), [], ids)).toThrow();
    expect(() => validateFeedback(JSON.parse('{"version":1,"games":{"__proto__":{"wish":true}},"quiz":[]}'), ids)).toThrow();
  });
  it('restores earlier keys if a later storage write fails', () => {
    const data = new Map([['ratings', 'old ratings'], ['preferences', 'old prefs']]);
    const storage = {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => { if (key === 'feedback') throw new Error('quota'); data.set(key, value); },
      removeItem: (key: string) => { data.delete(key); },
    };
    expect(() => writeAnalyzerStorage(storage, [['ratings', 'new ratings'], ['preferences', 'new prefs'], ['feedback', 'new feedback']])).toThrow('原資料已保留');
    expect([...data]).toEqual([['ratings', 'old ratings'], ['preferences', 'old prefs']]);
  });
});
