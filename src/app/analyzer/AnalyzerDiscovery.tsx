'use client';

import { useMemo, useState } from 'react';
import { analyzerBggLabel } from '@/lib/analyzer-labels';
import { compareBuyCandidate, positiveInteger } from '@/lib/analyzer-buy-comparison';
import { playstyles } from '@/lib/analyzer-playstyles';
import { facetKey, rankRecommendations, type Preference, type Profile, type ProfileConstraints, type ProfileGroup, type RecommendationReason } from '@/lib/analyzer-profile';
import { changeFeedback, discoveryEntries, displayTitle, fullTitle, parseConstraint, playedChoices, searchableCandidates, skipReasons, weightGroup, type DiscoveryEntry, type Feedback, type FeedbackField, type ReportGame } from '@/lib/analyzer-report';
import type { AnalyzerTags, RatingMap } from '@/lib/collection-analyzer';
import snapshot from '@/lib/analyzer-discovery-snapshot.json';
import AnalyzerCover from './AnalyzerCover';
import AnalyzerDialog from './AnalyzerDialog';

type Props = {
  profile: Profile;
  pool: ReportGame[];
  ratings: RatingMap;
  preferences: Preference[];
  usingSnapshot: boolean;
  feedback: Feedback;
  known: Map<number, ReportGame>;
  locked: boolean;
  error: string;
  onSave: (next: Feedback, message: string) => boolean;
  notice: string;
  onUndo?: () => void;
};
type Panel = { kind: 'ledger' } | { kind: 'skip' | 'played' | 'detail'; entry: DiscoveryEntry };
function labelFor(group: ProfileGroup, label: string) {
  if (group === 'styles') return playstyles.find(style => style.id === label)?.label ?? label;
  return group === 'categories' || group === 'mechanics' ? analyzerBggLabel(group, label).bilingual : label;
}
function reasonText(reason: RecommendationReason) {
  const name = labelFor(reason.group, reason.label);
  if (reason.kind === 'explicit') return `你喜歡的特色：${name}`;
  if (reason.kind === 'rating') return `有「${name}」的遊戲，你的平均評分比沒有這項特色的遊戲${(reason.gap ?? 0) >= 0 ? '高' : '低'} ${Math.abs(reason.gap ?? 0).toFixed(2)} 分`;
  return `你的收藏有 ${reason.owned} 款具備這項特色：${name}`;
}
function tagsText(tags: AnalyzerTags | null) {
  if (!tags) return '資料不足，尚無法確認';
  return (['categories', 'mechanics'] as const).flatMap(group => tags[group].map(label => labelFor(group, label))).join('、') || '沒有其他已知標籤';
}
function metadata(game: ReportGame) {
  const players = positiveInteger(game.minPlayers) && positiveInteger(game.maxPlayers) && game.minPlayers <= game.maxPlayers ? `${game.minPlayers}–${game.maxPlayers} 人` : '人數未知';
  return `${players} · ${positiveInteger(game.playTime) ? `BGG 最長 ${game.playTime} 分鐘` : '時間未知'} · ${weightGroup(game) === 'unknown' ? '重度未知' : `重度 ${game.weight?.toFixed(2)}`}`;
}
function caution(entry: DiscoveryEntry) {
  const item = entry.recommendation;
  if (item?.cautions.length) return `你可能沒那麼喜歡：${item.cautions.map(reasonText).join('；')}`;
  if (item?.unknownStyles.length) return `這些玩法還沒確認：${item.unknownStyles.map(pref => `${labelFor(pref.group, pref.label)}（${pref.value === 'like' ? '喜歡' : '不喜歡'}）`).join('、')}`;
  if (!positiveInteger(entry.game.playTime)) return '遊戲時間未知，建議先確認一局要多久。';
  if (weightGroup(entry.game) === 'unknown') return '重度未知，建議先了解規則難度。';
  return '支援人數不代表最佳人數，建議先確認同桌玩家的需求。';
}
function GameLink({ game }: { game: ReportGame }) {
  return <a href={`https://boardgamegeek.com/boardgame/${game.id}`} target="_blank" rel="noopener noreferrer">{displayTitle(game)}{game.english !== displayTitle(game) && <small lang="en">{game.english}</small>}<span className="an-bgg"> BGG ↗</span></a>;
}
function Comparison({ entry, profile, ratings, constraints }: { entry: DiscoveryEntry; profile: Profile; ratings: RatingMap; constraints: ProfileConstraints }) {
  const { game, recommendation } = entry;
  const result = compareBuyCandidate(game, profile.games, ratings, constraints);
  return <>
    <p>{fullTitle(game)} · {metadata(game)}</p>
    <div className="an-compare"><h3>和你已有的遊戲相比</h3>
      <p>依共同 BGG 主題與機制占全部不重複標籤的比例排序，同分時先列共同玩法較多的遊戲。</p>
      {result.matches.length < 2 && <p>符合條件且有共同特色的收藏只有 {result.matches.length} 款，資料不足以列出兩款。</p>}
      {result.matches.map(match => <div className="an-match" key={match.game.id}><b>{fullTitle(match.game)}</b>
        <p>共同特色：{tagsText(match.shared)}</p>
        {match.sharedStyles.length > 0 && <p>共同玩法：{match.sharedStyles.map(style => style.label).join('、')}</p>}
        <p>候選遊戲多出的特色：{tagsText(match.extra)}</p>
        <p>BGG 標籤相似度 {match.jaccard === null ? '未知' : `${(match.jaccard * 100).toFixed(1)}%`} · 我的評分 {match.score === null ? '未評分' : `${match.score}/10`}</p>
      </div>)}
      <p>其他收藏 {result.total} 款，符合條件 {result.feasible} 款，條件未知 {result.unknown} 款。符合條件中有 {result.unknownTags} 款 BGG 標籤未知。</p>
    </div>
    <div className="an-compare"><h3>為什麼推薦？</h3>
      {recommendation ? <ul>{recommendation.reasons.map(reason => <li key={facetKey(reason)}>{reasonText(reason)}</li>)}</ul> : <p>這款符合搜尋條件，目前沒有足夠的推薦理由。</p>}
      <b>買之前留意</b><p>{caution(entry)}</p>
      {recommendation?.unknownStyles.length ? <p>尚未查核的玩法：{recommendation.unknownStyles.map(pref => labelFor(pref.group, pref.label)).join('、')}</p> : null}
      <p>你選了{constraints.players ? ` ${constraints.players} 人` : '不限人數'}、{constraints.minutes ? ` ${constraints.minutes} 分鐘以內` : '不限時間'}。最佳人數尚未確認。</p>
      <p>相似度只比較分類和機制，無法保證實際玩起來一樣。</p>
    </div>
    <a className="an-source" href={`https://boardgamegeek.com/boardgame/${game.id}`} target="_blank" rel="noopener noreferrer">查看遊戲資料</a>
  </>;
}

export default function AnalyzerDiscovery({ profile, pool, ratings, preferences, usingSnapshot, feedback, known, locked, onSave, error, notice, onUndo }: Props) {
  const [players, setPlayers] = useState('');
  const [minutes, setMinutes] = useState('');
  const [query, setQuery] = useState('');
  const [panel, setPanel] = useState<Panel | null>(null);
  const [note, setNote] = useState('');
  const [budget, setBudget] = useState('');
  const [page, setPage] = useState<{ result: ReturnType<typeof rankRecommendations>; query: string; count: number } | null>(null);
  const playerCount = parseConstraint(players);
  const minuteCount = parseConstraint(minutes);
  const invalid = playerCount === null || minuteCount === null;
  const constraints = useMemo(() => ({ players: playerCount ?? undefined, minutes: minuteCount ?? undefined }), [playerCount, minuteCount]);
  const result = useMemo(() => rankRecommendations(profile.games, pool, ratings, preferences, constraints, profile), [profile, pool, ratings, preferences, constraints]);
  const eligible = useMemo(() => searchableCandidates(profile, pool, preferences, constraints), [profile, pool, preferences, constraints]);
  const entries = discoveryEntries(result.recommendations, eligible, query, feedback);
  const limit = page?.result === result && page.query === query ? page.count : 6;
  const excluded = result.excluded;
  const records = Object.entries(feedback.games);
  const wishes = records.filter(([, item]) => item.wish).length;
  const skips = records.filter(([, item]) => item.skip).length;
  const current = panel && panel.kind !== 'ledger' ? panel.entry : null;
  const modalTitle = panel?.kind === 'ledger' ? '我的想買清單與紀錄' : panel?.kind === 'skip' ? '為什麼先跳過？' : panel?.kind === 'played' ? '玩過這款，感覺如何？' : `${current ? displayTitle(current.game) : ''}｜買前比較`;
  function clear() { setQuery(''); setPlayers(''); setMinutes(''); setPage(null); }
  function wish(entry: DiscoveryEntry) {
    if (feedback.games[entry.game.id]?.wish) { setPanel({ kind: 'ledger' }); return; }
    if (onSave(changeFeedback(feedback, entry.game.id, { wish: true }), `${displayTitle(entry.game)}：已加入想買清單。`)) setPanel(null);
  }
  function withdraw(id: number, field: FeedbackField) {
    const game = known.get(id);
    onSave(changeFeedback(feedback, id, { [field]: undefined }), `已撤回 ${game ? displayTitle(game) : `BGG #${id}`} 的${field === 'wish' ? '想買' : field === 'skip' ? '跳過' : '玩後'}紀錄。`);
  }
  return <section id="discover" tabIndex={-1} aria-labelledby="profile-discovery" className="an-discovery">
    <button type="button" className="an-text an-mobile" onClick={() => { const target = document.getElementById('my-collection'); target?.focus({ preventScroll: true }); target?.scrollIntoView({ block: 'start' }); }}>回到我的分析</button>
    <div className="an-section-title"><h2 id="profile-discovery">找新遊戲</h2><span>候選清單 {snapshot.verifiedCandidates} 款</span></div>
    <p className="an-candidate-header">這些遊戲你還沒有。輸入遊戲名稱，或選擇人數和遊戲時間。</p>
    {usingSnapshot && <p className="an-warning" role="status">暫時無法更新收藏清單，這裡可能出現你最近已經買的遊戲。</p>}
    <div className="an-candidate-search"><input type="search" aria-label="搜尋遊戲名稱" placeholder="搜尋中文或英文遊戲名稱" value={query} onChange={event => setQuery(event.target.value)} /><button type="button" onClick={clear}>清除</button></div>
    <div className="an-context">
      <label>遊玩人數<input aria-label="遊玩人數（選填）" list="an-players" inputMode="numeric" value={players} placeholder="不限人數" aria-invalid={playerCount === null} onChange={event => setPlayers(event.target.value.trim())} /></label>
      <datalist id="an-players">{[1, 2, 3, 4, 5].map(value => <option value={value} key={value}>{value} 人</option>)}</datalist>
      <label>時間上限<input aria-label="可玩多久（分鐘，選填）" list="an-minutes" inputMode="numeric" value={minutes} placeholder="不限時間" aria-invalid={minuteCount === null} onChange={event => setMinutes(event.target.value.trim())} /></label>
      <datalist id="an-minutes">{[60, 90, 120, 240].map(value => <option value={value} key={value}>{value} 分鐘</option>)}</datalist>
    </div>
    <p className="an-caption">時間以 BGG 最長遊玩分鐘數為準。填寫條件後，只顯示能確認符合的遊戲。</p>
    <div className="an-summarybar"><button type="button" onClick={() => setPanel({ kind: 'ledger' })}>想買 <b>{wishes}</b> 款 · 跳過 <b>{skips}</b> 款｜查看清單</button></div>
    {notice && <div className="an-notice" role="status"><span>{notice}</span>{onUndo && <button type="button" disabled={locked} onClick={onUndo}>復原</button>}</div>}
    {error && <p role="alert" className="an-warning">{error}</p>}
    {invalid ? <p role="alert" className="an-warning">請輸入大於 0 的整數，或留白不限制。</p> : <>
      <div className="an-result" aria-live="polite"><h3>{result.mode === 'preference' ? '依你的喜好推薦' : '從現有收藏找相似的遊戲'}</h3>
        <p>符合條件 {result.eligible} 款，其中 {result.recommendations.length} 款有推薦理由</p>
        {(query.trim() || skips > 0) && <p>目前顯示 {entries.length} 款，已隱藏跳過的遊戲。</p>}
      </div>
      <details className="an-method"><summary>查看篩選與計算方式</summary>
        <p>來源資料共 {result.pool} 筆（{snapshot.date}）。{result.mode === 'preference' ? '依指定的喜好和評分找出有相符特色的遊戲。計算時調整各類標籤數量與評分差距的影響幅度。' : '使用收藏最常出現的 5 個主題與 8 個機制，另列已確認的指定玩法。收藏數量不代表個人喜好。'} 不依 BGG 社群評分或排名決定推薦順序。</p>
        <p>已排除收藏 {excluded.owned}、擴充 {excluded.expansion}、未驗證 {excluded.unverified}、重複 {excluded.duplicate}、資料不完整 {excluded.incomplete}、條件不符 {excluded.constraintFail}、條件資料不明 {excluded.constraintUnknown}、指定不喜歡 {excluded.disliked}。另有 {excluded.noReason} 款找不到相符特色，只在搜尋名稱時列出。</p>
        {result.blockedBy.length > 0 && <p>因為你不喜歡而排除：{result.blockedBy.map(facet => `${labelFor(facet.group, facet.label)} ${facet.count} 款`).join('、')}。同一款可能符合多項。</p>}
        <p>想買、跳過、玩後感想和三題選擇只保留原始紀錄，不會改變推薦排序。人數、時間或價格不合也不會算成負面喜好。</p>
      </details>
      {entries.length ? <div className="an-cards">{entries.slice(0, limit).map(entry => {
        const { game, recommendation: item } = entry;
        const saved = feedback.games[game.id];
        return <article key={game.id} className="an-recommend">
          <AnalyzerCover game={game} />
          <div className="an-card-body"><span className="an-role">{item ? item.reasons.some(reason => reason.kind !== 'collection') ? '符合你的喜好' : '相似的玩法' : '符合名稱搜尋'}</span>
            <h3><GameLink game={game} /></h3><p className="an-meta">{metadata(game)}</p>
            <div className="an-reason"><h4>為什麼值得看看？</h4>
              {item ? <><p>推薦理由：{reasonText(item.reasons[0])}</p>
                {item.reasons.length > 1 && <details><summary>另外 {item.reasons.length - 1} 個相似之處</summary><ul>{item.reasons.slice(1).map(reason => <li key={facetKey(reason)}>{reasonText(reason)}</li>)}</ul></details>}
              </> : <p>目前沒有足夠的推薦理由，仍可查看買前比較。</p>}
            </div>
            <p className="an-risk">買前留意：{caution(entry)}</p>
          </div>
          <div className="an-actions">
            <button type="button" className="an-primary" onClick={() => setPanel({ kind: 'detail', entry })}>看推薦理由</button>
            <button type="button" className={saved?.wish ? 'an-saved' : ''} disabled={locked && !saved?.wish} onClick={() => wish(entry)}>{saved?.wish ? '已在想買清單' : '加入想買清單'}</button>
            <button type="button" disabled={locked} onClick={() => setPanel({ kind: 'skip', entry })}>先跳過</button>
            <button type="button" disabled={locked} onClick={() => { setNote(saved?.note ?? ''); setPanel({ kind: 'played', entry }); }}>玩過？給評價</button>
          </div>
          {saved?.played && <p className="an-wide an-status">已記錄：玩過，{saved.played}{saved.note && ` · ${saved.note}`}</p>}
          <details className="an-wide an-info"><summary>完整遊戲資訊</summary>
            <p>BGG 主題：{game.tags?.categories.map(label => labelFor('categories', label)).join('、') || '未知'}</p>
            <p>BGG 機制：{game.tags?.mechanics.map(label => labelFor('mechanics', label)).join('、') || '未知'}</p>
            <p>設計師：{game.designer?.trim() || '未知'} · 美術：{game.artist?.trim() || '未知'}</p>
            {item?.closest && item.closest.jaccard > 0 ? <><p>和你收藏中哪款最像？ {fullTitle(item.closest.game)} · BGG 標籤相似度 {(item.closest.jaccard * 100).toFixed(0)}%</p><p>這款多出的主題：{item.closest.extra.categories.map(label => labelFor('categories', label)).join('、') || '無'}</p><p>這款多出的機制：{item.closest.extra.mechanics.map(label => labelFor('mechanics', label)).join('、') || '無'}</p><p>這裡比較全部有完整標籤的收藏。買前比較另依你選的人數和時間篩選。</p></> : <p>目前沒有足夠的共同標籤可確認最相似的遊戲。</p>}
          </details>
        </article>;
      })}</div> : <div className="an-empty" role="status"><h3>找不到符合條件的遊戲</h3><p>試著清除搜尋、放寬人數或遊戲時間，也可以恢復跳過的遊戲。</p><button type="button" onClick={clear}>清除搜尋與條件</button>{skips > 0 && <button type="button" onClick={() => setPanel({ kind: 'ledger' })}>查看跳過的遊戲</button>}</div>}
      {entries.length > limit && <button type="button" className="an-full" onClick={() => setPage({ result, query, count: limit + 6 })}>再看 {Math.min(6, entries.length - limit)} 款</button>}
    </>}
    <details className="an-method"><summary>怎麼判斷兩款遊戲相似？</summary><p>比較兩款遊戲的 BGG 主題與機制，共同標籤占全部不重複標籤的比例越高，就越相似。100% 只代表標籤相同，不代表遊戲完全一樣或一定值得買。重度、設計師與美術僅供參考。</p></details>
    <details className="an-method"><summary>推薦清單從哪裡來？</summary>
      <p>來源：{snapshot.source}</p><p>選取方式：{snapshot.selection}</p>
      <p>已確認可參考的未購入遊戲 {snapshot.verifiedCandidates}／{snapshot.requestedCandidates} 款，已補充收藏資料 {snapshot.verifiedOwnedMetadata}／{snapshot.requestedOwnedMetadata} 款，另有 {snapshot.missingCount} 筆資料不明。</p>
      <p>清單只收錄已確認的本體遊戲，且需要有英文名稱、主題及機制資料。中文名稱依來源提供，沒有中文名時請搜尋英文原名。這份清單只涵蓋部分 BGG 遊戲。</p>
    </details>
    <p className="an-foot">推薦依收藏、1–10 評分和指定喜好整理。想買、跳過、玩後評價和三題回答只存在這個瀏覽器，不會改變排序。遊戲時間不含教學、收納。</p>
    {panel && <AnalyzerDialog title={modalTitle} onClose={() => setPanel(null)}>
      {panel.kind === 'ledger' && <>
        {!records.length && <p>目前沒有想買、跳過或玩過的遊戲。</p>}
        {records.map(([key, item]) => {
          const id = Number(key);
          const game = known.get(id);
          return <div className="an-ledger" key={key}><b>{game ? fullTitle(game) : `BGG #${id}`}</b>
            {item.wish && <div><span>想買</span><button type="button" disabled={locked} onClick={() => withdraw(id, 'wish')}>撤回想買</button></div>}
            {item.skip && <div><span>跳過：{item.skip}</span><button type="button" disabled={locked} onClick={() => withdraw(id, 'skip')}>撤回跳過</button></div>}
            {item.played && <div><span>玩過：{item.played}{item.note && ` · ${item.note}`}</span><button type="button" disabled={locked} onClick={() => withdraw(id, 'played')}>撤回評價</button></div>}
          </div>;
        })}
        <p>紀錄保留在這個瀏覽器。跳過某款遊戲，不一定代表不喜歡它。</p>
        {notice && <p role="status">{notice}</p>}{onUndo && <button type="button" disabled={locked} onClick={onUndo}>復原</button>}
        <button type="button" className="an-full" onClick={() => setPanel(null)}>回到推薦</button>
      </>}
      {panel.kind === 'detail' && <><Comparison entry={panel.entry} profile={profile} ratings={ratings} constraints={constraints} />
        <details className="an-budget"><summary>設定預算（選填）</summary><label>我的預算上限 NT$ <input type="number" min="0" inputMode="numeric" placeholder="自行輸入" value={budget} onChange={event => setBudget(event.target.value)} /></label><small>本次比較的備忘，不提供未驗證市價或判定是否划算。重新整理後清空。</small></details>
        <div className="an-choice"><button type="button" className="an-primary" disabled={locked} onClick={() => wish(panel.entry)}>{feedback.games[panel.entry.game.id]?.wish ? '已在想買清單' : '加入想買清單'}</button><button type="button" disabled={locked} onClick={() => setPanel({ kind: 'skip', entry: panel.entry })}>先跳過</button></div>
      </>}
      {panel.kind === 'skip' && <><p>{fullTitle(panel.entry.game)}</p><p>原因會分開記錄，不把人數、價格、時間不合誤當成討厭玩法。</p>
        <div className="an-choice">{skipReasons.map(reason => <button type="button" key={reason} disabled={locked} onClick={() => { if (onSave(changeFeedback(feedback, panel.entry.game.id, { skip: reason }), `${displayTitle(panel.entry.game)}：跳過，${reason}。`)) setPanel(null); }}>{reason}</button>)}</div>
        <button type="button" className="an-full" onClick={() => setPanel(null)}>不記錄，返回</button></>}
      {panel.kind === 'played' && <><p>{fullTitle(panel.entry.game)}</p><p>只記下你的感想，不會轉成 1–10 評分，也不會移除想買紀錄。</p>
        <label>玩後感想（選填）<textarea rows={3} maxLength={500} value={note} onChange={event => setNote(event.target.value)} /></label>
        <div className="an-choice">{playedChoices.map(played => <button type="button" key={played} disabled={locked} onClick={() => { if (onSave(changeFeedback(feedback, panel.entry.game.id, { played, note: note.trim() || undefined }), `${displayTitle(panel.entry.game)}：玩過，${played}。`)) setPanel(null); }}>{played}</button>)}</div></>}
      {error && <p role="alert">{error}</p>}
    </AnalyzerDialog>}
  </section>;
}
