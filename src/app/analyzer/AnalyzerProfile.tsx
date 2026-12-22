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

const pool: ProfileGame[] = snapshot.games;
const groupNames: Record<ProfileGroup, string> = {
  categories: 'BGG 主題', mechanics: 'BGG 機制', styles: '自訂玩法',
  weight: '遊戲重度', designer: '設計師', artist: '美術',
};
const signals = { positive: '偏好', negative: '較不喜歡', neutral: '差異不明顯', insufficient: '樣本不足' };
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
        <p className="text-sm text-ink-muted">{group === 'styles' ? '至少一項有資料' : '有資料'} {coverage.known} 款 · 未知 {coverage.unknown} 款</p>
      </div>
      {group === 'weight' && <p className="text-sm text-ink-muted">BGG 重度量表為 1 至 5，數值越高越複雜。</p>}
      {group === 'styles' && <p className="text-sm text-ink-muted">依各玩法已確認的遊戲逐項統計。未判定的遊戲不列入有或無的比較。</p>}
      {summary.length < rows.length && !expanded && <p className="text-sm text-ink-muted">優先顯示收藏常見項目，以及評分差距最大的正、負向項目各至多 3 項。</p>}
      {visible.length === 0 ? <p className="text-sm text-ink-muted">目前沒有可辨識的資料。</p> : (
        <table aria-labelledby={headingId} className="block w-full table-fixed text-left text-sm md:table">
          <thead className="hidden border-b border-brass/40 text-ink-muted md:table-header-group">
            <tr>
              <th scope="col" className="w-[28%] py-3 pr-2">項目</th>
              <th scope="col" className="w-[10%] py-3">收藏</th>
              <th scope="col" className="w-[15%] py-3">已知／未知</th>
              <th scope="col" className="w-[16%] py-3">評分有／無</th>
              <th scope="col" className="w-[16%] py-3">均分有／無</th>
              <th scope="col" className="w-[15%] py-3">分差與判讀</th>
            </tr>
          </thead>
          <tbody className="block divide-y divide-brass/20 md:table-row-group">
            {visible.map((row) => <ProfileTableRow key={facetKey(row)} row={row} />)}
          </tbody>
        </table>
      )}
      {summary.length < rows.length && (
        <button type="button" className={buttonClass} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? '收起' : `查看全部 ${rows.length} 項${groupNames[group]}`}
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
      <td className={cell}><span className={mobile}>已知／未知</span>{row.known}／{row.unknown}</td>
      <td className={cell}><span className={mobile}>評分有／無</span>{row.ratedYes}／{row.ratedNo}</td>
      <td className={cell}><span className={mobile}>均分有／無</span>{row.yesMean !== null && row.noMean !== null ? `${row.yesMean.toFixed(2)}／${row.noMean.toFixed(2)}` : '—'}</td>
      <td className={`${cell} col-span-2`}>
        <span className={mobile}>分差與判讀</span>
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
      <h3 id="profile-explicit" className="text-xl font-semibold">我指定的喜好</h3>
      <p className="text-sm leading-6 text-ink-muted">從收藏中選擇項目。指定喜好優先於同一項的評分推論，不喜歡的項目會排除已確認符合的遊戲。最多 {MAX_PREFERENCES} 項，僅儲存在這個瀏覽器，不會上傳。</p>
      <div role="status" className="text-sm text-amber-900 dark:text-amber-300">
        {storage === 'loading' && '正在讀取這個瀏覽器的喜好設定。'}
        {storage === 'invalid' && '已儲存的格式、版本或項目與目前收藏不符。原資料已保留，未套用也不會自動覆寫。可明確重設後重新設定。'}
        {storage === 'unavailable' && '無法讀取瀏覽器儲存空間。為保留原資料，目前停用編輯。'}
        {storage === 'failed' && '儲存失敗，這次變更未套用。請確認瀏覽器允許本機儲存。'}
        {storage === 'ok' && `已從本機讀取，目前設定 ${preferences.length} 項。`}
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
      {preferences.some((pref) => pref.group === 'styles') && <p className="text-sm text-ink-muted">自訂玩法只在候選遊戲已有獨立判定時生效。未知時無法判斷，也不會視為不符合。</p>}
      {(storage === 'invalid' || storage === 'failed' || preferences.length > 0) && (
        <div className="flex flex-wrap items-center gap-2">
          {!confirmReset ? <button type="button" className={buttonClass} onClick={() => setConfirmReset(true)}>重設本機喜好</button> : <>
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
  const name = facetText(reason);
  if (reason.kind === 'explicit') return `你指定喜歡的${name}`;
  if (reason.kind === 'rating') return `${name}，你的評分分差 ${signed(reason.gap ?? 0)}`;
  return `${name}，收藏中有 ${reason.owned} 款`;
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
        <h4 className="font-semibold">探索理由</h4>
        <ul className="list-disc space-y-1 pl-5">{item.reasons.map((reason) => <li key={facetKey(reason)}>{reasonText(reason)}</li>)}</ul>
        {item.cautions.length > 0 && <p className="text-amber-900 dark:text-amber-300">留意評分較低的項目：{item.cautions.map(reasonText).join('；')}</p>}
        {item.unknownStyles.length > 0 && <p className="text-ink-muted">無法判斷自訂玩法：{item.unknownStyles.map((pref) => `${labelFor(pref.group, pref.label)}（${pref.value === 'like' ? '喜歡' : '不喜歡'}）`).join('、')}</p>}
      </div>
      <div className="space-y-1 text-sm leading-6">
        {closest ? <>
          <p><strong>最接近的收藏</strong>　{closest.game.title || closest.game.english} · BGG 標籤重疊 {(closest.jaccard * 100).toFixed(0)}%</p>
          <p>多出的主題：{tagText('categories', closest.extra.categories)}</p>
          <p>多出的機制：{tagText('mechanics', closest.extra.mechanics)}</p>
        </> : <p>收藏中沒有主題與機制都完整的遊戲可供比較。</p>}
      </div>
      <div className="space-y-1 text-sm leading-6 text-ink-muted">
        <p>BGG 主題：{tagText('categories', game.tags?.categories ?? [])}</p>
        <p>BGG 機制：{tagText('mechanics', game.tags?.mechanics ?? [])}</p>
        <p>設計師：{game.designer?.trim() || '未知'} · 美術：{game.artist?.trim() || '未知'}</p>
      </div>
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
      <h2 id="profile-discovery" className="text-2xl font-semibold tracking-tight">適合探索的未購入遊戲</h2>
      <p className="text-sm leading-6 text-ink-muted">排除目前已擁有的遊戲，從 {snapshot.date} BGG 排名候選池探索。不是全站搜尋；排序不採用社群評分或排名。</p>
      {usingSnapshot && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">目前使用備援收藏快照，擁有狀態可能已過期。已購入的遊戲仍可能出現在這裡。</p>}
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <label className="min-w-0 space-y-1 text-sm font-medium">
          <span>遊玩人數（選填）</span>
          <input className={inputClass} type="text" inputMode="numeric" value={players} placeholder="不限人數" aria-invalid={!!players && !playerCount} onChange={(event) => setPlayers(event.target.value.trim())} />
        </label>
        <label className="min-w-0 space-y-1 text-sm font-medium">
          <span>可用時間，分鐘（選填）</span>
          <input className={inputClass} type="text" inputMode="numeric" value={minutes} placeholder="不限時間" aria-invalid={!!minutes && !minuteCount} onChange={(event) => setMinutes(event.target.value.trim())} />
        </label>
      </div>
      <p className="text-sm text-ink-muted">時間以 BGG 最長遊玩時間為準；指定條件後排除未知及不符合者。</p>
      {invalid ? <p role="alert" className="text-sm text-rose-800 dark:text-rose-300">請輸入正整數，或留白取消限制。</p> : <>
        <div aria-live="polite" className="space-y-2">
          <h3 className="text-lg font-semibold">{result.mode === 'preference' ? '依指定喜好與評分證據探索' : '依收藏相似性探索'}</h3>
          <p className="text-sm leading-6">{result.mode === 'preference'
            ? '優先列出符合指定喜好的遊戲。每款至少有一項正向理由，評分分差會限制影響幅度，並依各類標籤數量調整。'
            : '目前缺少可用的正向主題或機制證據。以收藏最常出現的 5 個主題、8 個機制尋找共通點，另列已確認的指定玩法。這是探索線索，不代表你一定會喜歡。'}</p>
          <p className="text-sm font-medium">快照共 {result.pool} 筆 · 通過資格與排除條件 {result.eligible} 款 · 有探索理由 {result.recommendations.length} 款</p>
          <details className="text-sm leading-6 text-ink-muted"><summary className="cursor-pointer">查看排除條件</summary><p>已排除收藏 {excluded.owned}、擴充 {excluded.expansion}、未驗證 {excluded.unverified}、重複 {excluded.duplicate}、資料不完整 {excluded.incomplete}、條件不符 {excluded.constraintFail}、條件未知 {excluded.constraintUnknown}、指定不喜歡 {excluded.disliked}。另有 {excluded.noReason} 款沒有正向理由，未列出。</p></details>
          {result.blockedBy.length > 0 && <p className="text-sm text-ink-muted">依指定不喜歡排除：{result.blockedBy.map((facet) => `${facetText(facet)} ${facet.count} 款`).join('、')}。同一款可能符合多項。</p>}
        </div>
        <p className="text-sm leading-6 text-ink-muted">最接近的收藏以 BGG 主題及機制的 共通標籤占兩款遊戲所有標籤的比例；100% 代表標籤相同，不代表遊戲完全一樣或購買機率。重度、設計師與美術僅供參考。</p>
        {result.recommendations.length ? <>
          <div className="grid min-w-0 gap-x-8 lg:grid-cols-2">
            {result.recommendations.slice(0, limit).map((item) => <Candidate key={item.game.id} item={item} />)}
          </div>
          {result.recommendations.length > limit && <button type="button" className={buttonClass} onClick={() => setPage({ result, count: limit + 6 })}>再看 {Math.min(6, result.recommendations.length - limit)} 款</button>}
        </> : <p role="status" className="py-4 text-sm">目前沒有同時符合條件且有探索理由的候選。可調整人數、時間或指定喜好，也可以增加收藏評分。</p>}
      </>}
      <details className="min-w-0 text-sm leading-6 text-ink-muted [overflow-wrap:anywhere]">
        <summary className="cursor-pointer py-2 font-medium">快照來源與涵蓋範圍</summary>
        <p>來源：{snapshot.source}</p>
        <p>選取方式：{snapshot.selection}</p>
        <p>候選驗證 {snapshot.verifiedCandidates}／{snapshot.requestedCandidates} 筆，收藏補充資料驗證 {snapshot.verifiedOwnedMetadata}／{snapshot.requestedOwnedMetadata} 筆，缺漏 {snapshot.missingCount} 筆。</p>
        <p>僅列出已驗證為基本遊戲、具有英文名稱及完整主題和機制的候選。英文名稱取自快照，不自行翻譯遊戲名稱。</p>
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
        <h2 id="analyzer-profile-heading" className="text-2xl font-semibold tracking-tight sm:text-3xl">我的桌遊喜好分析</h2>
        {!ready ? <p role="status" className="text-sm text-ink-muted">正在讀取收藏與本機評分。</p> : <>
          <p className="text-base font-medium">{profile.modeLabel} · 有效收藏 {profile.total} 款 · 已評分 {profile.rated} 款 · 未評分 {profile.total - profile.rated} 款</p>
          <p className="text-sm leading-6 text-ink-muted">依{usingSnapshot ? '備援收藏快照' : '目前收藏清單'}、本機評分與指定喜好分析，已排除已知擴充與重複遊戲。</p>
          <details className="text-sm text-ink-muted"><summary className="cursor-pointer">如何判斷偏好？</summary><p className="mt-2 leading-6">收藏數只是擁有的數量。評分兩組各至少 5 款才列均分與分差，未知不列入。分差達 +0.5 判為偏好，達 −0.5 判為較不喜歡；分析僅在本機完成。</p></details>
          {!profile.rated && <p className="text-sm font-medium text-amber-900 dark:text-amber-300">常見項目只描述收藏分布。可以先指定喜好，或使用下方原有的評分功能累積比較樣本。</p>}
        </>}
      </div>
      {ready && <>
        <div className="grid gap-3 sm:grid-cols-2" aria-label="個人分析摘要">
          <div className="min-w-0 border-t-2 border-brass/70 pt-3">
            <p className="text-sm text-ink-muted">從收藏看興趣（非喜好結論）</p>
            <ul className="mt-2 space-y-2">
              {[profile.rows.categories[0],profile.rows.mechanics[0],...profile.rows.weight.slice().sort((a,b)=>b.owned-a.owned).slice(0,1)].filter(Boolean).map(row=><li className="flex items-start justify-between gap-2" key={facetKey(row)}><span className="min-w-0 font-semibold">{groupNames[row.group]}：{labelFor(row.group,row.label)}</span><span className="shrink-0 tabular-nums text-sm text-ink-muted">{row.owned} / {profile.total} 款</span></li>)}
            </ul>
          </div>
          <div className="min-w-0 border-t-2 border-brass/70 pt-3">
            <p className="text-sm text-ink-muted">由你評分支持的偏好</p>
            {(() => {
              const supported = [...profile.rows.styles,...profile.rows.categories,...profile.rows.mechanics].filter(r=>r.signal==='positive').sort((a,b)=>(b.gap??0)-(a.gap??0)).slice(0,3);
              return supported.length ? <ul className="mt-2 space-y-2">{supported.map(row=><li className="flex items-start justify-between gap-2" key={facetKey(row)}><span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{labelFor(row.group,row.label)}</span><span className="shrink-0 text-sm tabular-nums text-euro-blue">{signed(row.gap??0)} 分</span></li>)}</ul> : <p className="mt-2 font-semibold">尚未有足夠評分證據</p>;
            })()}
            <p className="mt-1 text-sm text-ink-muted">指定喜好 {preferences.filter(p=>p.value==='like').length} 項／不喜歡 {preferences.filter(p=>p.value==='dislike').length} 項。<a href="#profile-preference-editor" className="underline">修改設定</a></p>
          </div>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold"><a href="#profile-discovery" className="underline">看未購入推薦</a><a href="#profile-details" className="underline">看完整分析表</a><a href="#rating-preference" className="underline">看評分比較</a></div>
        <details id="profile-preference-editor" className="min-w-0 scroll-mt-24 border-y border-grid-line py-2">
          <summary className="cursor-pointer py-2 text-base font-semibold">指定自己喜歡或不喜歡的特色</summary>
          <PreferenceEditor facets={facets} preferences={preferences} storage={storage} onChange={savePreferences} onReset={resetPreferences} />
        </details>
        <Discovery games={games} ratings={ratings} profile={profile} preferences={preferences} usingSnapshot={usingSnapshot} />
        <details id="profile-details" className="min-w-0 scroll-mt-24 border-t border-grid-line pt-3">
          <summary className="cursor-pointer py-3 text-xl font-semibold">完整個人分析表</summary>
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
