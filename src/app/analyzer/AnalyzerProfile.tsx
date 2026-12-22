"use client";

import { useEffect, useMemo, useState } from 'react';
import type { AnalyzerGame, RatingMap } from '@/lib/collection-analyzer';
import { analyzerBggLabel } from '@/lib/analyzer-labels';
import { playstyles } from '@/lib/analyzer-playstyles';
import snapshot from '@/lib/analyzer-discovery-snapshot.json';
import {
  buildProfile,
  facetKey,
  MAX_PREFERENCES,
  parsePreferenceBackup,
  PREFERENCE_STORAGE_KEY,
  rankRecommendations,
  validatePreferenceBackup,
  visibleProfileRows,
  type Preference,
  type PreferenceGroup,
  type Profile,
  type ProfileFacet,
  type ProfileGame,
  type ProfileGroup,
  type ProfileRecommendation,
  type ProfileRow,
  type RecommendationReason,
} from '@/lib/analyzer-profile';

const pool: ProfileGame[] = snapshot.games.map(game => ({ ...game, sourceType: game.sourceType === 'boardgame' ? 'boardgame' : undefined }));
const groupNames: Record<ProfileGroup, string> = {
  categories: 'BGG 主題', mechanics: 'BGG 機制', styles: '自訂玩法',
  weight: '遊戲重度', designer: '設計師', artist: '美術',
};
const signals = { positive: '較喜歡', negative: '較不喜歡', neutral: '差異不明顯', insufficient: '評分還不夠多' };
const preferenceGroups: PreferenceGroup[] = ['categories', 'mechanics', 'styles'];
const primaryGroups: ProfileGroup[] = ['styles', 'categories', 'mechanics', 'weight'];
const secondaryGroups: ProfileGroup[] = ['designer', 'artist'];
const inputClass = 'min-h-11 w-full min-w-0 rounded-lg border border-brass/40 bg-parchment-light px-3 py-2 text-base text-ink';
const buttonClass = 'min-h-11 rounded-lg border border-brass/50 px-4 py-2 text-sm font-medium hover:bg-brass/10 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

function labelFor(group: ProfileGroup, label: string): string {
  if (group === 'styles') return playstyles.find((style) => style.id === label)?.label ?? label;
  if (group === 'categories' || group === 'mechanics') return analyzerBggLabel(group, label).bilingual;
  return label;
}

function signed(value: number): string {
  return `${value > 0 ? '+' : ''}${value.toFixed(2)}`;
}

function facetText(facet: { group: ProfileGroup; label: string }): string {
  return `${groupNames[facet.group]} · ${labelFor(facet.group, facet.label)}`;
}

function ProfileTable({ group, profile }: { group: ProfileGroup; profile: Profile }) {
  const [expanded, setExpanded] = useState(false);
  const rows = profile.rows[group];
  const summary = group === 'styles' || group === 'weight' ? rows
    : visibleProfileRows(rows, group === 'categories' ? 5 : group === 'mechanics' ? 8 : 5);
  const visible = expanded ? rows : summary;
  const coverage = profile.coverage[group];
  const headingId = `profile-${group}`;
  return (
    <section aria-labelledby={headingId} className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id={headingId} className="text-lg font-semibold">{groupNames[group]}</h3>
        <p className="text-sm text-ink-muted">{group === 'styles' ? '至少一種玩法已查核' : '有資料'} {coverage.known} 款 · 資料不明 {coverage.unknown} 款</p>
      </div>
      {group === 'weight' && <p className="text-sm text-ink-muted">BGG 重度從 1 到 5，數字越高，通常越複雜。</p>}
      {group === 'styles' && <p className="text-sm text-ink-muted">逐項統計已查核的玩法，尚未確認的不算在符合或不符合的遊戲裡。</p>}
      {summary.length < rows.length && !expanded && <p className="text-sm text-ink-muted">先列最常收藏的特色，再列評分差距最大的特色（較喜歡、較不喜歡各最多 3 項）。</p>}
      {visible.length === 0 ? <p className="text-sm text-ink-muted">目前沒有足夠的分類資料。</p> : (
        <table aria-labelledby={headingId} className="block w-full table-fixed text-left text-sm md:table">
          <thead className="hidden border-b border-brass/40 text-ink-muted md:table-header-group">
            <tr>
              <th scope="col" className="w-[28%] py-3 pr-2">項目</th>
              <th scope="col" className="w-[10%] py-3">收藏</th>
              <th scope="col" className="w-[15%] py-3">已查核／未確認</th>
              <th scope="col" className="w-[16%] py-3">已評款數（有／無特色）</th>
              <th scope="col" className="w-[16%] py-3">平均分（有／無特色）</th>
              <th scope="col" className="w-[15%] py-3">評分差距</th>
            </tr>
          </thead>
          <tbody className="block divide-y divide-brass/20 md:table-row-group">
            {visible.map((row) => <ProfileTableRow key={facetKey(row)} row={row} />)}
          </tbody>
        </table>
      )}
      {summary.length < rows.length && (
        <button type="button" className={buttonClass} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? '收起' : `展開全部 ${rows.length} 項${groupNames[group]}`}
        </button>
      )}
    </section>
  );
}

function ProfileTableRow({ row }: { row: ProfileRow }) {
  const cell = 'flex min-w-0 flex-col gap-1 py-1 md:table-cell md:py-3 md:pr-2 md:align-top';
  const mobile = 'text-xs text-ink-muted md:hidden';
  return (
    <tr className="grid grid-cols-2 gap-x-3 gap-y-1 py-3 [overflow-wrap:anywhere] md:table-row">
      <th scope="row" className="col-span-2 py-1 text-left font-medium md:py-3 md:pr-3 md:align-top">{labelFor(row.group, row.label)}</th>
      <td className={cell}><span className={mobile}>收藏</span>{row.owned} 款</td>
      <td className={cell}><span className={mobile}>已查核／未確認</span>{row.known}／{row.unknown}</td>
      <td className={cell}><span className={mobile}>已評款數（有／無特色）</span>{row.ratedYes}／{row.ratedNo}</td>
      <td className={cell}><span className={mobile}>平均分（有／無特色）</span>{row.yesMean !== null && row.noMean !== null ? `${row.yesMean.toFixed(2)}／${row.noMean.toFixed(2)}` : '—'}</td>
      <td className={`${cell} col-span-2`}>
        <span className={mobile}>評分差距</span>
        <span className={row.signal === 'positive' ? 'font-medium text-emerald-800 dark:text-emerald-300' : row.signal === 'negative' ? 'font-medium text-rose-800 dark:text-rose-300' : 'text-ink-muted'}>
          {row.gap !== null && `${signed(row.gap)} `}{signals[row.signal]}
        </span>
      </td>
    </tr>
  );
}

type StorageState = 'loading' | 'ok' | 'invalid' | 'unavailable' | 'failed';

function PreferenceEditor({ facets, preferences, storage, onChange, onReset }: {
  facets: ProfileFacet[];
  preferences: Preference[];
  storage: StorageState;
  onChange: (next: Preference[]) => void;
  onReset: () => void;
}) {
  const [group, setGroup] = useState<PreferenceGroup>('categories');
  const [chosen, setChosen] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const options = facets.filter((facet) => facet.group === group);
  const label = options.some((facet) => facet.label === chosen) ? chosen : options[0]?.label ?? '';
  const key = facetKey({ group, label });
  const current = preferences.find((pref) => facetKey(pref) === key);
  const locked = storage === 'invalid' || storage === 'loading' || storage === 'unavailable';
  const full = preferences.length >= MAX_PREFERENCES && !current;
  function choose(value: Preference['value'] | null) {
    if (!label || locked) return;
    const next = preferences.filter((pref) => facetKey(pref) !== key);
    if (value) next.push({ group, label, value });
    onChange(next);
  }
  return (
    <section aria-labelledby="profile-explicit" className="min-w-0 space-y-4 border-t border-brass/30 pt-6">
      <h3 id="profile-explicit" className="text-xl font-semibold">我的喜好設定</h3>
      <p className="text-sm leading-6 text-ink-muted">選擇你喜歡或不喜歡的特色。你的選擇優先於評分推測；明確不喜歡的特色會排除已確認符合的遊戲。最多 {MAX_PREFERENCES} 項，只存在這個瀏覽器，不會上傳。</p>
      <div role="status" className="text-sm text-amber-900 dark:text-amber-300">
        {storage === 'loading' && '正在讀取喜好設定'}
        {storage === 'invalid' && '舊的喜好設定無法使用，原資料仍保留。若要重新設定，可自行選擇重設。'}
        {storage === 'unavailable' && '目前無法讀取喜好設定。為保留原資料，暫時不能修改。'}
        {storage === 'failed' && '這次沒能儲存，原設定不變。請確認瀏覽器允許網站儲存資料。'}
        {storage === 'ok' && `目前設定 ${preferences.length} 項`}
      </div>
      <div className="grid min-w-0 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <label className="min-w-0 space-y-1 text-sm font-medium">
          <span>偏好類別</span>
          <select className={inputClass} value={group} disabled={locked} onChange={(event) => { setGroup(event.target.value as PreferenceGroup); setChosen(''); }}>
            {preferenceGroups.map((item) => <option key={item} value={item}>{groupNames[item]}</option>)}
          </select>
        </label>
        <label className="min-w-0 space-y-1 text-sm font-medium">
          <span>收藏中的項目</span>
          <select className={inputClass} value={label} disabled={locked || !options.length} onChange={(event) => setChosen(event.target.value)}>
            {!options.length && <option value="">目前沒有已確認的項目</option>}
            {options.map((item) => <option key={facetKey(item)} value={item.label}>{labelFor(group, item.label)}</option>)}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={buttonClass} disabled={locked || !label || full} aria-pressed={current?.value === 'like'} onClick={() => choose('like')}>喜歡</button>
        <button type="button" className={buttonClass} disabled={locked || !label || full} aria-pressed={current?.value === 'dislike'} onClick={() => choose('dislike')}>不喜歡</button>
        <button type="button" className={buttonClass} disabled={locked || !current} onClick={() => choose(null)}>清除</button>
      </div>
      {full && <p className="text-sm text-amber-900 dark:text-amber-300">已達設定上限，請先移除一項。</p>}
      {(['like', 'dislike'] as const).map((value) => {
        const selected = preferences.filter((pref) => pref.value === value);
        return (
          <div key={value} className="space-y-2">
            <h4 className="text-sm font-semibold">{value === 'like' ? '喜歡' : '不喜歡'} · {selected.length} 項</h4>
            {selected.length > 0 && <ul className="flex flex-wrap gap-2">
              {selected.map((pref) => <li key={facetKey(pref)} className="flex max-w-full items-center gap-2 rounded-lg bg-brass/10 pl-3 text-sm [overflow-wrap:anywhere]">
                <span className="min-w-0">{facetText(pref)}</span>
                <button type="button" disabled={locked} className="min-h-11 shrink-0 px-3 underline" aria-label={`移除${facetText(pref)}`} onClick={() => onChange(preferences.filter((item) => facetKey(item) !== facetKey(pref)))}>移除</button>
              </li>)}
            </ul>}
          </div>
        );
      })}
      {preferences.some((pref) => pref.group === 'styles') && <p className="text-sm text-ink-muted">只有已查核玩法的遊戲才能依這項喜好篩選；尚未確認的遊戲不會當成不符合。</p>}
      {(storage === 'invalid' || storage === 'failed' || preferences.length > 0) && (
        <div className="flex flex-wrap items-center gap-2">
          {!confirmReset ? <button type="button" className={buttonClass} onClick={() => setConfirmReset(true)}>重設喜好</button> : <>
            <span className="text-sm">確定刪除此瀏覽器的所有指定喜好？個人評分會保留。</span>
            <button type="button" className={buttonClass} onClick={() => { onReset(); setConfirmReset(false); }}>確認重設</button>
            <button type="button" className={buttonClass} onClick={() => setConfirmReset(false)}>取消</button>
          </>}
        </div>
      )}
    </section>
  );
}

function reasonText(reason: RecommendationReason): string {
  const name = labelFor(reason.group, reason.label);
  if (reason.kind === 'explicit') return `你喜歡的特色：${name}`;
  if (reason.kind === 'rating') return `有「${name}」的遊戲，你的平均評分比沒有這項特色的遊戲${(reason.gap ?? 0) >= 0 ? '高' : '低'} ${Math.abs(reason.gap ?? 0).toFixed(2)} 分`;
  return `你的收藏有 ${reason.owned} 款具備這項特色：${name}`;
}

function tagText(group: 'categories' | 'mechanics', labels: string[]): string {
  return labels.map((label) => labelFor(group, label)).join('、') || '無';
}

function Candidate({ item }: { item: ProfileRecommendation }) {
  const { game, closest } = item;
  const playerText = game.minPlayers && game.maxPlayers ? `${game.minPlayers}–${game.maxPlayers} 人` : '人數未知';
  return (
    <article className="min-w-0 space-y-3 border-t border-brass/30 py-5 [overflow-wrap:anywhere]">
      <h3 className="text-lg font-semibold leading-snug">
        <a className="underline decoration-brass/60 underline-offset-4 hover:decoration-current" href={`https://boardgamegeek.com/boardgame/${game.id}`} target="_blank" rel="noopener noreferrer">{game.english} <span className="text-xs font-normal">BGG ↗</span></a>
      </h3>
      <p className="text-sm text-ink-muted">{playerText} · {game.playTime ? `BGG 最長 ${game.playTime} 分鐘` : '時間未知'} · {typeof game.weight === 'number' && game.weight >= 1 && game.weight <= 5 ? `重度 ${game.weight.toFixed(2)}` : '重度未知'}</p>
      <div className="space-y-1 text-sm leading-6">
        <h4 className="font-semibold">為什麼值得看看？</h4>
        <ul className="list-disc space-y-1 pl-5">{item.reasons.slice(0, 3).map((reason) => <li key={facetKey(reason)}>{reasonText(reason)}</li>)}</ul>
        {item.reasons.length > 3 && <details className="text-ink-muted"><summary className="cursor-pointer">另外 {item.reasons.length - 3} 個相似之處</summary><ul className="list-disc space-y-1 pl-5">{item.reasons.slice(3).map((reason) => <li key={facetKey(reason)}>{reasonText(reason)}</li>)}</ul></details>}
        {item.cautions.length > 0 && <p className="text-amber-900 dark:text-amber-300">你可能沒那麼喜歡：{item.cautions.map(reasonText).join('；')}</p>}
        {item.unknownStyles.length > 0 && <p className="text-ink-muted">這些玩法還沒確認：{item.unknownStyles.map((pref) => `${labelFor(pref.group, pref.label)}（${pref.value === 'like' ? '喜歡' : '不喜歡'}）`).join('、')}</p>}
      </div>
      <div className="space-y-1 text-sm leading-6">
        {closest ? <>
          <p><strong>和你收藏中哪款最像？</strong>　{closest.game.title || closest.game.english} · BGG 標籤相似度 {(closest.jaccard * 100).toFixed(0)}%</p>
          <p>這款多出的主題：{tagText('categories', closest.extra.categories)}</p>
          <p>這款多出的機制：{tagText('mechanics', closest.extra.mechanics)}</p>
        </> : <p>目前收藏的分類資料還不足，暫時無法比較相似的遊戲。</p>}
      </div>
      <details className="space-y-1 text-sm leading-6 text-ink-muted">
        <summary className="cursor-pointer">完整遊戲資訊</summary>
        <p>BGG 主題：{tagText('categories', game.tags?.categories ?? [])}</p>
        <p>BGG 機制：{tagText('mechanics', game.tags?.mechanics ?? [])}</p>
        <p>設計師：{game.designer?.trim() || '未知'} · 美術：{game.artist?.trim() || '未知'}</p>
      </details>
    </article>
  );
}

function positiveInteger(raw: string): number | undefined {
  if (!/^\d+$/.test(raw)) return undefined;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value > 0 ? value : undefined;
}

function Discovery({ games, ratings, profile, preferences, usingSnapshot }: {
  games: AnalyzerGame[];
  ratings: RatingMap;
  profile: Profile;
  preferences: Preference[];
  usingSnapshot: boolean;
}) {
  const [players, setPlayers] = useState('');
  const [minutes, setMinutes] = useState('');
  const [page, setPage] = useState<{ result: ReturnType<typeof rankRecommendations>; count: number } | null>(null);
  const playerCount = positiveInteger(players);
  const minuteCount = positiveInteger(minutes);
  const invalid = (!!players && !playerCount) || (!!minutes && !minuteCount);
  const result = useMemo(() => rankRecommendations(games, pool, ratings, preferences, {
    players: playerCount, minutes: minuteCount,
  }, profile), [games, ratings, preferences, playerCount, minuteCount, profile]);
  const limit = page?.result === result ? page.count : 6;
  const excluded = result.excluded;
  return (
    <section className="min-w-0 space-y-5 scroll-mt-24 border-t border-brass/40 pt-7" aria-labelledby="profile-discovery">
      <h2 id="profile-discovery" className="text-2xl font-semibold tracking-tight">還沒入手，值得看看</h2>
      <p className="text-sm leading-6 text-ink-muted">從 BGG 的部分遊戲清單找出你可能感興趣、目前還沒入手的遊戲。</p>
      {usingSnapshot && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">暫時無法更新收藏清單，這裡可能出現你最近已經買的遊戲。</p>}
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <label className="min-w-0 space-y-1 text-sm font-medium">
          <span>遊玩人數（選填）</span>
          <input className={inputClass} type="text" inputMode="numeric" value={players} placeholder="不限人數" aria-invalid={!!players && !playerCount} onChange={(event) => setPlayers(event.target.value.trim())} />
        </label>
        <label className="min-w-0 space-y-1 text-sm font-medium">
          <span>可玩多久（分鐘，選填）</span>
          <input className={inputClass} type="text" inputMode="numeric" value={minutes} placeholder="不限時間" aria-invalid={!!minutes && !minuteCount} onChange={(event) => setMinutes(event.target.value.trim())} />
        </label>
      </div>
      <p className="text-sm text-ink-muted">以 BGG 最長遊玩時間為準；填寫條件後，只顯示能確認符合的遊戲。</p>
      {invalid ? <p role="alert" className="text-sm text-rose-800 dark:text-rose-300">請輸入大於 0 的整數，或留白不限制。</p> : <>
        <div aria-live="polite" className="space-y-2">
          <h3 className="text-lg font-semibold">{result.mode === 'preference' ? '依你的喜好推薦' : '從現有收藏找相似的遊戲'}</h3>
          <p className="text-sm leading-6">{result.mode === 'preference'
            ? '依你指定的喜好和評分，找出有相符特色的遊戲。'
            : '先從你常收藏的類型找相似的遊戲。目前的評分還看不出明顯喜好，不代表你一定會喜歡這些遊戲。'}</p>
          <p className="text-sm font-medium">符合條件 {result.eligible} 款，其中 {result.recommendations.length} 款有推薦理由</p>
          <details className="text-sm leading-6 text-ink-muted"><summary className="cursor-pointer">查看篩選與計算方式</summary><p>來源資料共 {result.pool} 筆（{snapshot.date}）。{result.mode === 'preference' ? '每款至少有一個相符理由。計算時調整各類標籤數量與評分差距的影響幅度。' : '使用收藏最常出現的 5 個主題與 8 個機制，另列已確認的指定玩法。'} 不依 BGG 社群評分或排名決定推薦順序。</p><p>已排除收藏 {excluded.owned}、擴充 {excluded.expansion}、未驗證 {excluded.unverified}、重複 {excluded.duplicate}、資料不完整 {excluded.incomplete}、條件不符 {excluded.constraintFail}、條件資料不明 {excluded.constraintUnknown}、指定不喜歡 {excluded.disliked}。另有 {excluded.noReason} 款找不到相符特色，未列出。</p></details>
          {result.blockedBy.length > 0 && <p className="text-sm text-ink-muted">因為你不喜歡而排除：{result.blockedBy.map((facet) => `${facetText(facet)} ${facet.count} 款`).join('、')}。同一款可能符合多項。</p>}
        </div>
        <details className="text-sm leading-6 text-ink-muted"><summary className="cursor-pointer">怎麼判斷兩款遊戲相似？</summary><p>比較兩款遊戲的 BGG 主題與機制，共同標籤占全部不重複標籤的比例越高，就越相似。100% 只代表標籤相同，不代表遊戲完全一樣或一定值得買。重度、設計師與美術僅供參考。</p></details>
        {result.recommendations.length ? <>
          <div className="grid min-w-0 gap-x-8 lg:grid-cols-2">
            {result.recommendations.slice(0, limit).map((item) => <Candidate key={item.game.id} item={item} />)}
          </div>
          {result.recommendations.length > limit && <button type="button" className={buttonClass} onClick={() => setPage({ result, count: limit + 6 })}>再看 {Math.min(6, result.recommendations.length - limit)} 款</button>}
        </> : <p role="status" className="py-4 text-sm">目前找不到符合條件又有相符特色的遊戲。試著調整人數、時間、喜好，或多評幾款現有的遊戲。</p>}
      </>}
      <details className="min-w-0 text-sm leading-6 text-ink-muted [overflow-wrap:anywhere]">
        <summary className="cursor-pointer py-2 font-medium">推薦清單從哪裡來？</summary>
        <p>來源：{snapshot.source}</p>
        <p>選取方式：{snapshot.selection}</p>
        <p>已確認可參考的未購入遊戲 {snapshot.verifiedCandidates}／{snapshot.requestedCandidates} 款；已補充收藏資料 {snapshot.verifiedOwnedMetadata}／{snapshot.requestedOwnedMetadata} 款，另有 {snapshot.missingCount} 筆資料不明。</p>
        <p>清單只收錄已確認的本體遊戲，且需要有英文名稱、主題及機制資料。名稱沿用 BGG 原文。這不是 BGG 全站清單。</p>
      </details>
    </section>
  );
}

export function AnalyzerProfile({ games, ratings, usingSnapshot, ready }: {
  games: AnalyzerGame[];
  ratings: RatingMap;
  usingSnapshot: boolean;
  ready: boolean;
}) {
  const profile = useMemo(() => buildProfile(games, ratings, pool), [games, ratings]);
  const [preferences, setPreferences] = useState<Preference[]>([]);
  const [storage, setStorage] = useState<StorageState>('loading');
  const catalog = JSON.stringify(profile.facets);
  const facets = useMemo(() => JSON.parse(catalog) as ProfileFacet[], [catalog]);

  useEffect(() => {
    if (!ready) return;
    function readPreferences() {
      try {
        const raw = window.localStorage.getItem(PREFERENCE_STORAGE_KEY);
        const backup = raw === null ? { preferences: [] } : parsePreferenceBackup(raw, facets);
        setPreferences(backup?.preferences ?? []);
        setStorage(backup ? 'ok' : 'invalid');
      } catch {
        setPreferences([]);
        setStorage('unavailable');
      }
    }
    readPreferences();
    function onStorage(event: StorageEvent) {
      if (event.key === PREFERENCE_STORAGE_KEY || event.key === null) readPreferences();
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [ready, facets]);

  function savePreferences(next: Preference[]) {
    if (storage === 'invalid' || storage === 'unavailable' || storage === 'loading') return;
    const backup = validatePreferenceBackup({ version: 1, preferences: next }, facets);
    if (!backup) return;
    try {
      const existing = window.localStorage.getItem(PREFERENCE_STORAGE_KEY);
      if (existing !== null && !parsePreferenceBackup(existing, facets)) {
        setStorage('invalid');
        setPreferences([]);
        return;
      }
      const encoded = JSON.stringify(backup);
      window.localStorage.setItem(PREFERENCE_STORAGE_KEY, encoded);
      if (window.localStorage.getItem(PREFERENCE_STORAGE_KEY) !== encoded) throw new Error('Storage verification failed');
      setPreferences(backup.preferences);
      setStorage('ok');
    } catch {
      setStorage('failed');
    }
  }

  function resetPreferences() {
    try {
      window.localStorage.removeItem(PREFERENCE_STORAGE_KEY);
      if (window.localStorage.getItem(PREFERENCE_STORAGE_KEY) !== null) throw new Error('Storage reset failed');
      setPreferences([]);
      setStorage('ok');
    } catch {
      setStorage(storage === 'invalid' ? 'invalid' : 'failed');
    }
  }

  return (
    <section aria-labelledby="analyzer-profile-heading" className="min-w-0 space-y-6 rounded-2xl border border-brass/30 bg-parchment-light p-4 text-ink sm:p-6 lg:p-8">
      <div className="space-y-3">
        <h2 id="analyzer-profile-heading" className="text-2xl font-semibold tracking-tight sm:text-3xl">我的收藏與喜好</h2>
        {!ready ? <p role="status" className="text-sm text-ink-muted">正在讀取收藏和你的評分</p> : <>
          <p className="text-base font-medium">納入分析的收藏 {profile.total} 款 · 已評分 {profile.rated} 款 · 未評分 {profile.total - profile.rated} 款</p>

          <details className="text-sm text-ink-muted"><summary className="cursor-pointer">這份分析怎麼來的？</summary><p className="mt-2 leading-6">依{usingSnapshot ? '上次保存的收藏清單' : '目前收藏清單'}分析，不算已知擴充或重複項目。收藏不等於喜好。對每種特色，分別比較有、沒有該特色的已評遊戲，兩組各至少 5 款才顯示平均分與差距，尚未確認的不列入。高出 0.5 分以上顯示較喜歡，低 0.5 分以上顯示較不喜歡。分析只在這個瀏覽器完成。</p></details>
          {!profile.rated && <p className="text-sm text-ink-muted">還沒評分，先看看收藏的特色，也可以直接設定喜好。</p>}
        </>}
      </div>
      {ready && <>
        <div className="grid gap-3 sm:grid-cols-2" aria-label="個人分析摘要">
          <div className="min-w-0 border-t-2 border-brass/70 pt-3">
            <p className="text-sm text-ink-muted">你最常收藏的類型</p>
            <ul className="mt-2 space-y-2">
              {[profile.rows.categories[0],profile.rows.mechanics[0],...profile.rows.weight.slice().sort((a,b)=>b.owned-a.owned).slice(0,1)].filter(Boolean).map(row=><li className="flex items-start justify-between gap-2" key={facetKey(row)}><span className="min-w-0 font-semibold">{groupNames[row.group]}：{labelFor(row.group,row.label)}</span><span className="shrink-0 tabular-nums text-sm text-ink-muted">{row.owned} / {profile.total} 款</span></li>)}
            </ul>
          </div>
          <div className="min-w-0 border-t-2 border-brass/70 pt-3">
            <p className="text-sm text-ink-muted">從評分看喜好</p>
            {(() => {
              const supported = [...profile.rows.styles,...profile.rows.categories,...profile.rows.mechanics].filter(r=>r.signal==='positive').sort((a,b)=>(b.gap??0)-(a.gap??0)).slice(0,3);
              return supported.length ? <ul className="mt-2 space-y-2">{supported.map(row=><li className="flex items-start justify-between gap-2" key={facetKey(row)}><span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{labelFor(row.group,row.label)}</span><span className="shrink-0 text-sm tabular-nums text-euro-blue">{signed(row.gap??0)} 分</span></li>)}</ul> : <p className="mt-2 font-semibold">目前的評分還看不出明顯喜好</p>;
            })()}
            <p className="mt-1 text-sm text-ink-muted">已設定喜歡 {preferences.filter(p=>p.value==='like').length} 項、不喜歡 {preferences.filter(p=>p.value==='dislike').length} 項。<a href="#profile-preference-editor" className="underline">修改設定</a></p>
          </div>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold"><a href="#profile-discovery" className="underline">看未購入推薦</a><a href="#profile-details" className="underline">看完整分析表</a><a href="#rating-preference" className="underline">看評分比較</a></div>
        <details id="profile-preference-editor" className="min-w-0 scroll-mt-24 border-y border-grid-line py-2">
          <summary className="cursor-pointer py-2 text-base font-semibold">設定喜歡與不喜歡的特色</summary>
          <PreferenceEditor facets={facets} preferences={preferences} storage={storage} onChange={savePreferences} onReset={resetPreferences} />
        </details>
        <Discovery games={games} ratings={ratings} profile={profile} preferences={preferences} usingSnapshot={usingSnapshot} />
        <details id="profile-details" className="min-w-0 scroll-mt-24 border-t border-grid-line pt-3">
          <summary className="cursor-pointer py-3 text-xl font-semibold">完整個人分析表</summary>
          <p className="text-sm leading-6 text-ink-muted">每種特色分成有這個特色、沒有這個特色的兩組；已評款數和平均分都是依你自己的評分，不是 BGG 社群評分。尚未確認的遊戲不列入比較。</p>
          <div className="min-w-0 space-y-6 pt-3">
            {primaryGroups.map((group) => <ProfileTable key={group} group={group} profile={profile} />)}
            {secondaryGroups.map((group) => <ProfileTable key={group} group={group} profile={profile} />)}
          </div>
        </details>
      </>}
    </section>
  );
}

export default AnalyzerProfile;
