'use client';

import { useEffect, useMemo, useState } from 'react';
import type { AnalyzerGame, RatingMap } from '@/lib/collection-analyzer';
import { analyzerBggLabel } from '@/lib/analyzer-labels';
import { playstyles } from '@/lib/analyzer-playstyles';
import snapshot from '@/lib/analyzer-discovery-snapshot.json';
import { buildProfile, facetKey, MAX_PREFERENCES, parsePreferenceBackup, PREFERENCE_STORAGE_KEY, validatePreferenceBackup, visibleProfileRows, type Preference, type PreferenceGroup, type Profile, type ProfileFacet, type ProfileGroup, type ProfileRow } from '@/lib/analyzer-profile';
import { emptyFeedback, type Feedback, type ReportGame } from '@/lib/analyzer-report';
import AnalyzerReport from './AnalyzerReport';
import AnalyzerDiscovery from './AnalyzerDiscovery';

export const discoveryPool: ReportGame[] = snapshot.games.map(game => ({ ...game, sourceType: game.sourceType === 'boardgame' ? 'boardgame' : String(game.sourceType) === 'boardgameexpansion' ? 'boardgameexpansion' : undefined }));
const groupNames: Record<ProfileGroup, string> = { categories: 'BGG 主題', mechanics: 'BGG 機制', styles: '自訂玩法', weight: '遊戲重度', designer: '設計師', artist: '美術' };
const signals = { positive: '較喜歡', negative: '較不喜歡', neutral: '差異不明顯', insufficient: '評分還不夠多' };
const preferenceGroups: PreferenceGroup[] = ['categories', 'mechanics', 'styles'];
const tableGroups: ProfileGroup[] = ['styles', 'categories', 'mechanics', 'weight', 'designer', 'artist'];
function labelFor(group: ProfileGroup, label: string) {
  if (group === 'styles') return playstyles.find(style => style.id === label)?.label ?? label;
  if (group === 'categories' || group === 'mechanics') return analyzerBggLabel(group, label).bilingual;
  return label;
}
function signed(value: number) { return `${value > 0 ? '+' : ''}${value.toFixed(2)}`; }
function facetText(facet: { group: ProfileGroup; label: string }) { return `${groupNames[facet.group]} · ${labelFor(facet.group, facet.label)}`; }
function ProfileTableRow({ row }: { row: ProfileRow }) {
  return <tr>
    <th scope="row">{labelFor(row.group, row.label)}</th>
    <td><span>收藏</span>{row.owned} 款</td>
    <td><span>已查核／未確認</span>{row.known}／{row.unknown}</td>
    <td><span>已評款數（有／無特色）</span>{row.ratedYes}／{row.ratedNo}</td>
    <td><span>平均分（有／無特色）</span>{row.yesMean !== null && row.noMean !== null ? `${row.yesMean.toFixed(2)}／${row.noMean.toFixed(2)}` : '—'}</td>
    <td><span>評分差距</span><strong className={row.signal === 'negative' ? 'an-risk' : ''}>{row.gap !== null && `${signed(row.gap)} `}{signals[row.signal]}</strong></td>
  </tr>;
}
function ProfileTable({ group, profile }: { group: ProfileGroup; profile: Profile }) {
  const [expanded, setExpanded] = useState(false);
  const rows = profile.rows[group];
  const summary = group === 'styles' || group === 'weight' ? rows : visibleProfileRows(rows, group === 'mechanics' ? 8 : 5);
  const visible = expanded ? rows : summary;
  const coverage = profile.coverage[group];
  const headingId = `profile-${group}`;
  return <section aria-labelledby={headingId} className="an-table-section">
    <h3 id={headingId}>{groupNames[group]}</h3>
    <p>{group === 'styles' ? '至少一種玩法已查核' : '有資料'} {coverage.known} 款 · 資料不明 {coverage.unknown} 款</p>
    {group === 'weight' && <p>BGG 重度從 1 到 5，數字越高，通常越複雜。</p>}
    {group === 'styles' && <p>逐項統計已查核的玩法，尚未確認的不算在符合或不符合的遊戲裡。</p>}
    {summary.length < rows.length && !expanded && <p>先列最常收藏的特色，再列評分差距最大的特色（較喜歡、較不喜歡各最多 3 項）。</p>}
    {!visible.length ? <p>目前沒有足夠的分類資料。</p> : <table className="an-table" aria-labelledby={headingId}>
      <thead><tr>{['項目', '收藏', '已查核／未確認', '已評款數（有／無特色）', '平均分（有／無特色）', '評分差距'].map(text => <th scope="col" key={text}>{text}</th>)}</tr></thead>
      <tbody>{visible.map(row => <ProfileTableRow key={facetKey(row)} row={row} />)}</tbody>
    </table>}
    {summary.length < rows.length && <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? '收起' : `展開全部 ${rows.length} 項${groupNames[group]}`}</button>}
  </section>;
}

type StorageState = 'loading' | 'ok' | 'invalid' | 'unavailable' | 'failed';
function PreferenceEditor({ facets, preferences, storage, onChange, onReset }: { facets: ProfileFacet[]; preferences: Preference[]; storage: StorageState; onChange: (next: Preference[]) => void; onReset: () => void }) {
  const [group, setGroup] = useState<PreferenceGroup>('categories');
  const [chosen, setChosen] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const options = facets.filter(facet => facet.group === group);
  const label = options.some(facet => facet.label === chosen) ? chosen : options[0]?.label ?? '';
  const key = facetKey({ group, label });
  const current = preferences.find(pref => facetKey(pref) === key);
  const locked = storage === 'invalid' || storage === 'loading' || storage === 'unavailable';
  const full = preferences.length >= MAX_PREFERENCES && !current;
  function choose(value: Preference['value'] | null) {
    if (!label || locked) return;
    const next = preferences.filter(pref => facetKey(pref) !== key);
    if (value) next.push({ group, label, value });
    onChange(next);
  }
  return <section aria-labelledby="profile-explicit" className="an-editor">
    <h3 id="profile-explicit">我的喜好設定</h3>
    <p>選擇你喜歡或不喜歡的特色。你的選擇優先於評分推測，明確不喜歡的特色會排除已確認符合的遊戲。最多 {MAX_PREFERENCES} 項，只存在這個瀏覽器，不會上傳。</p>
    <div role="status">
      {storage === 'loading' && '正在讀取喜好設定'}
      {storage === 'invalid' && '舊的喜好設定無法使用，原資料仍保留。若要重新設定，可自行選擇重設。'}
      {storage === 'unavailable' && '目前無法讀取喜好設定。為保留原資料，暫時不能修改。'}
      {storage === 'failed' && '這次沒能儲存，原設定不變。請確認瀏覽器允許網站儲存資料。'}
      {storage === 'ok' && `目前設定 ${preferences.length} 項`}
    </div>
    <div className="an-pair"><label>偏好類別<select value={group} disabled={locked} onChange={event => { setGroup(event.target.value as PreferenceGroup); setChosen(''); }}>{preferenceGroups.map(item => <option key={item} value={item}>{groupNames[item]}</option>)}</select></label>
      <label>收藏中的項目<select value={label} disabled={locked || !options.length} onChange={event => setChosen(event.target.value)}>{!options.length && <option value="">目前沒有已確認的項目</option>}{options.map(item => <option key={facetKey(item)} value={item.label}>{labelFor(group, item.label)}</option>)}</select></label></div>
    <div className="an-flex"><button type="button" disabled={locked || !label || full} aria-pressed={current?.value === 'like'} onClick={() => choose('like')}>喜歡</button><button type="button" disabled={locked || !label || full} aria-pressed={current?.value === 'dislike'} onClick={() => choose('dislike')}>不喜歡</button><button type="button" disabled={locked || !current} onClick={() => choose(null)}>清除</button></div>
    {full && <p>已達設定上限，請先移除一項。</p>}
    {(['like', 'dislike'] as const).map(value => {
      const selected = preferences.filter(pref => pref.value === value);
      return <div key={value}><h4>{value === 'like' ? '喜歡' : '不喜歡'} · {selected.length} 項</h4>
        {selected.length > 0 && <ul className="an-flex">{selected.map(pref => <li key={facetKey(pref)}><span>{facetText(pref)}</span> <button type="button" disabled={locked} aria-label={`移除${facetText(pref)}`} onClick={() => onChange(preferences.filter(item => facetKey(item) !== facetKey(pref)))}>移除</button></li>)}</ul>}
      </div>;
    })}
    {preferences.some(pref => pref.group === 'styles') && <p>只有已查核玩法的遊戲才能依這項喜好篩選，尚未確認的遊戲不會當成不符合。</p>}
    {(storage === 'invalid' || storage === 'failed' || preferences.length > 0) && <div className="an-flex">{!confirmReset ? <button type="button" onClick={() => setConfirmReset(true)}>重設喜好</button> : <><span>確定刪除此瀏覽器的所有指定喜好？個人評分會保留。</span><button type="button" onClick={() => { onReset(); setConfirmReset(false); }}>確認重設</button><button type="button" onClick={() => setConfirmReset(false)}>取消</button></>}</div>}
  </section>;
}

type Props = {
  games: AnalyzerGame[];
  ratings: RatingMap;
  usingSnapshot: boolean;
  ready: boolean;
  prepared?: Profile;
  feedback?: Feedback;
  known?: Map<number, ReportGame>;
  feedbackLocked?: boolean;
  feedbackError?: string;
  notice?: string;
  onSave?: (next: Feedback, message: string) => boolean;
  onUndo?: () => void;
  importRevision?: number;
};
export function AnalyzerProfile({ games, ratings, usingSnapshot, ready, prepared, feedback = emptyFeedback(), known, feedbackLocked = true, feedbackError = '', notice = '', onSave = () => false, onUndo, importRevision = 0 }: Props) {
  const profile = useMemo(() => prepared ?? buildProfile(games, ratings, discoveryPool), [prepared, games, ratings]);
  const catalogue = useMemo(() => known ?? new Map([...discoveryPool, ...profile.games].map(game => [game.id, game])), [known, profile]);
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
      } catch { setPreferences([]); setStorage('unavailable'); }
    }
    readPreferences();
    function onStorage(event: StorageEvent) { if (event.key === PREFERENCE_STORAGE_KEY || event.key === null) readPreferences(); }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [ready, facets, importRevision]);
  function savePreferences(next: Preference[]) {
    if (storage === 'invalid' || storage === 'unavailable' || storage === 'loading') return;
    const backup = validatePreferenceBackup({ version: 1, preferences: next }, facets);
    if (!backup) return;
    try {
      const existing = window.localStorage.getItem(PREFERENCE_STORAGE_KEY);
      if (existing !== null && !parsePreferenceBackup(existing, facets)) { setStorage('invalid'); setPreferences([]); return; }
      const encoded = JSON.stringify(backup);
      window.localStorage.setItem(PREFERENCE_STORAGE_KEY, encoded);
      if (window.localStorage.getItem(PREFERENCE_STORAGE_KEY) !== encoded) throw new Error('Storage verification failed');
      setPreferences(backup.preferences); setStorage('ok');
    } catch { setStorage('failed'); }
  }
  function resetPreferences() {
    try {
      window.localStorage.removeItem(PREFERENCE_STORAGE_KEY);
      if (window.localStorage.getItem(PREFERENCE_STORAGE_KEY) !== null) throw new Error('Storage reset failed');
      setPreferences([]); setStorage('ok');
    } catch { setStorage(storage === 'invalid' ? 'invalid' : 'failed'); }
  }
  const supported = [...profile.rows.styles, ...profile.rows.categories, ...profile.rows.mechanics].filter(row => row.signal === 'positive').sort((a, b) => (b.gap ?? 0) - (a.gap ?? 0)).slice(0, 3);
  return <section aria-labelledby="analyzer-profile-heading" className="an-profile-region">
    {!ready ? <div className="an-panel"><h1>我的桌遊分析</h1><p role="status">正在讀取收藏和你的評分</p></div> : <div className="an-layout">
      <AnalyzerReport profile={profile} feedback={feedback} known={catalogue} locked={feedbackLocked} onSave={onSave} error={feedbackError} />
      <AnalyzerDiscovery profile={profile} pool={discoveryPool} ratings={ratings} preferences={preferences} usingSnapshot={usingSnapshot} feedback={feedback} known={catalogue} locked={feedbackLocked} error={feedbackError} onSave={onSave} notice={notice} onUndo={onUndo} />
    </div>}
    <div className="an-panel an-profile-details">
      <h2 id="analyzer-profile-heading">我的收藏與喜好</h2>
      {ready && <><p>納入分析的收藏 {profile.total} 款 · 已評分 {profile.rated} 款 · 未評分 {profile.total - profile.rated} 款</p>
        <details><summary>這份分析怎麼來的？</summary><p>依{usingSnapshot ? '上次保存的收藏清單' : '目前收藏清單'}分析，不算已知擴充或重複項目。收藏不等於喜好。對每種特色，分別比較有、沒有該特色的已評遊戲，兩組各至少 5 款才顯示平均分與差距，尚未確認的不列入。高出 0.5 分以上顯示較喜歡，低 0.5 分以上顯示較不喜歡。分析只在這個瀏覽器完成。</p></details>
        {!profile.rated && <p>還沒評分，先看看收藏的特色，也可以直接設定喜好。</p>}
        <div className="an-pair" aria-label="個人分析摘要"><div><h3>你最常收藏的類型</h3>
          <ul>{[profile.rows.categories[0], profile.rows.mechanics[0], ...profile.rows.weight.slice().sort((a, b) => b.owned - a.owned).slice(0, 1)].filter(row => row && row.owned > 0).map(row => <li key={facetKey(row)}>{groupNames[row.group]}：{labelFor(row.group, row.label)}　{row.owned} / {profile.total} 款</li>)}</ul></div>
          <div><h3>從評分看喜好</h3>{supported.length ? <ul>{supported.map(row => <li key={facetKey(row)}>{labelFor(row.group, row.label)}　{signed(row.gap ?? 0)} 分</li>)}</ul> : <p>目前的評分還看不出明顯喜好</p>}
            <p>已設定喜歡 {preferences.filter(pref => pref.value === 'like').length} 項、不喜歡 {preferences.filter(pref => pref.value === 'dislike').length} 項。<a href="#profile-preference-editor">修改設定</a></p></div></div>
        <div className="an-flex"><a href="#profile-discovery">看未購入推薦</a><a href="#profile-details">看完整分析表</a><a href="#rating-preference">看評分比較</a></div>
        <details id="profile-preference-editor"><summary>設定喜歡與不喜歡的特色</summary><PreferenceEditor facets={facets} preferences={preferences} storage={storage} onChange={savePreferences} onReset={resetPreferences} /></details>
        <details id="profile-details"><summary>完整個人分析表</summary><p>每種特色分成有這個特色、沒有這個特色的兩組，已評款數和平均分都是依你自己的評分，不是 BGG 社群評分。尚未確認的遊戲不列入比較。</p>
          {tableGroups.map(group => <ProfileTable key={group} group={group} profile={profile} />)}
        </details>
      </>}
    </div>
  </section>;
}
export default AnalyzerProfile;
