'use client';

import Image from 'next/image';
import { useEffect, useMemo, useRef, useState } from 'react';
import AnalyzerPlaystyles from './AnalyzerPlaystyles';
import AnalyzerBuyComparison from './AnalyzerBuyComparison';
import AnalyzerProfile, { discoveryPool } from './AnalyzerProfile';
import { playstyles, styleMembership } from '@/lib/analyzer-playstyles';
import { analyzerBggLabel } from '@/lib/analyzer-labels';
import { analyzePreference, isScore, parseRatingBackup, RATING_KEY, tagIndex, type RatingMap } from '@/lib/collection-analyzer';
import { buildProfile, parsePreferenceBackup, PREFERENCE_STORAGE_KEY, profileMembership } from '@/lib/analyzer-profile';
import { emptyFeedback, FEEDBACK_KEY, fullTitle, matchesName, MAX_BACKUP_BYTES, parseAnalyzerBackup, validateFeedback, writeAnalyzerStorage, type AnalyzerBackup, type Feedback, type ReportGame } from '@/lib/analyzer-report';
import './analyzer-v3.css';

const groups = { categories: 'BGG 主題', mechanics: 'BGG 機制', custom: '自訂玩法' } as const;
type Group = keyof typeof groups;
type Props = { games: ReportGame[]; snapshotDate: string; usingSnapshot: boolean; newIds?: number[]; supplementFailed?: boolean };
const ratingJSON = (ratings: RatingMap) => JSON.stringify({ version: 1, ratings });

export default function AnalyzerClient({ games: supplied, snapshotDate, usingSnapshot, newIds = [], supplementFailed = false }: Props) {
  const [ratings, setRatings] = useState<RatingMap>({});
  const [ready, setReady] = useState(false);
  const [canStore, setCanStore] = useState(false);
  const [corrupt, setCorrupt] = useState(false);
  const [message, setMessage] = useState('');
  const [feedback, setFeedback] = useState<Feedback>(emptyFeedback);
  const [feedbackCorrupt, setFeedbackCorrupt] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');
  const [notice, setNotice] = useState('');
  const [undo, setUndo] = useState<Feedback | null>(null);
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [choice, setChoice] = useState('');
  const [group, setGroup] = useState<Group>('mechanics');
  const [label, setLabel] = useState('');
  const [importing, setImporting] = useState(false);
  const ratingRaw = useRef<string | null>(null);
  const feedbackRaw = useRef<string | null>(null);
  const profile = useMemo(() => buildProfile(supplied, ratings, discoveryPool), [supplied, ratings]);
  const games = profile.games as ReportGame[];
  const known = useMemo(() => {
    const map = new Map<number, ReportGame>();
    for (const game of discoveryPool) if (game.baseVerified && game.sourceType === 'boardgame' && game.id !== 280885) map.set(game.id, game);
    for (const game of supplied) if (Number.isSafeInteger(game.id) && game.id > 0 && game.id !== 280885) map.set(game.id, game);
    return map;
  }, [supplied]);
  const ids = useMemo(() => new Set(known.keys()), [known]);
  useEffect(() => {
    function read() {
      try {
        const raw = window.localStorage.getItem(RATING_KEY);
        const saved = window.localStorage.getItem(FEEDBACK_KEY);
        ratingRaw.current = raw; feedbackRaw.current = saved;
        setCanStore(true);
        try { setRatings(raw === null ? {} : parseRatingBackup(raw)); setCorrupt(false); }
        catch { setRatings({}); setCorrupt(true); setMessage('本機評分資料損毀，沒有覆寫。請匯入有效備份，或選擇重設後重新評分。'); }
        try {
          setFeedback(saved === null ? emptyFeedback() : validateFeedback(JSON.parse(saved), ids));
          setFeedbackCorrupt(false); setFeedbackError('');
        } catch {
          setFeedback(emptyFeedback()); setFeedbackCorrupt(true);
          setFeedbackError('本機回饋格式不符或包含目前無法辨識的遊戲，原資料仍保留。請先核對備份，或只清除本功能紀錄。');
        }
        setUndo(null); setNotice('');
      } catch {
        setCanStore(false); setMessage('這個瀏覽器不允許讀取本機儲存，評分沒有變更。');
        setFeedbackError('目前無法讀取本機紀錄，暫時不能儲存回饋。');
      } finally { setReady(true); }
    }
    read();
    function changed(event: StorageEvent) {
      if (event.key === null || event.key === RATING_KEY || event.key === FEEDBACK_KEY) {
        read(); setSelectedId(null); setChoice('');
      }
    }
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, [ids]);
  const counts = useMemo(() => ({ categories: tagIndex(games, 'categories'), mechanics: tagIndex(games, 'mechanics') }), [games]);
  const missingTags = games.filter(game => game.tags === null).length;
  const options = group === 'custom' ? playstyles.map(style => style.label) : counts[group].map(row => row.label);
  const active = options.includes(label) ? label : options[0] ?? '';
  const custom = playstyles.find(style => style.label === active);
  const result = active ? analyzePreference(games, ratings, game => group === 'custom' ? custom ? styleMembership(game.id, custom.id) : 'unknown' : profileMembership(game, group, active)) : null;
  const visible = games.filter(game => matchesName(game, query));
  const selected = games.find(game => game.id === selectedId);
  const locked = !ready || !canStore || feedbackCorrupt || importing;
  function persist(next: RatingMap, success: string) {
    try {
      if (window.localStorage.getItem(RATING_KEY) !== ratingRaw.current) { setMessage('另一個分頁已更新評分，請重新整理後再操作。'); return false; }
      const encoded = ratingJSON(next);
      parseRatingBackup(encoded);
      writeAnalyzerStorage(window.localStorage, [[RATING_KEY, encoded]]);
      ratingRaw.current = encoded; setRatings(next); setCorrupt(false); setMessage(success);
      return true;
    } catch (error) { setMessage(error instanceof Error && error.message.startsWith('儲存失敗') ? error.message : '這個瀏覽器未能儲存評分；原評分沒有變更。'); return false; }
  }
  function saveFeedback(next: Feedback, success: string, remember = true) {
    if (locked) return false;
    try {
      if (window.localStorage.getItem(FEEDBACK_KEY) !== feedbackRaw.current) { setFeedbackError('另一個分頁已更新回饋，請重新整理後再操作。'); return false; }
      const checked = validateFeedback(next, ids);
      const encoded = JSON.stringify(checked);
      writeAnalyzerStorage(window.localStorage, [[FEEDBACK_KEY, encoded]]);
      feedbackRaw.current = encoded;
      setUndo(remember ? feedback : null); setFeedback(checked); setNotice(success); setFeedbackError('');
      return true;
    } catch (error) { setFeedbackError(error instanceof Error && error.message.startsWith('儲存失敗') ? error.message : '無法儲存本次回饋，請確認瀏覽器允許本機儲存。'); return false; }
  }
  function clearFeedback() {
    if (!window.confirm('確定只清除想買、跳過、玩後評價和三題回答？評分與指定喜好都會保留。')) return;
    try {
      if (window.localStorage.getItem(FEEDBACK_KEY) !== feedbackRaw.current) { setFeedbackError('另一個分頁已更新回饋，請重新整理後再操作。'); return; }
      writeAnalyzerStorage(window.localStorage, [[FEEDBACK_KEY, null]]);
      feedbackRaw.current = null; setFeedback(emptyFeedback()); setFeedbackCorrupt(false); setFeedbackError(''); setUndo(null); setNotice('已清除本功能紀錄，原評分與指定喜好都保留。');
    } catch { setFeedbackError('無法清除本機回饋，請核對瀏覽器儲存設定。'); }
  }
  function download() {
    try {
      const preferencesRaw = window.localStorage.getItem(PREFERENCE_STORAGE_KEY);
      const preferences = preferencesRaw === null ? { version: 1 as const, preferences: [] } : parsePreferenceBackup(preferencesRaw, profile.facets);
      if (!preferences || window.localStorage.getItem(RATING_KEY) !== ratingRaw.current || window.localStorage.getItem(FEEDBACK_KEY) !== feedbackRaw.current) throw new Error();
      const backup: AnalyzerBackup = { version: 2, ratings, preferences, feedback };
      const text = JSON.stringify(backup, null, 2);
      parseAnalyzerBackup(text, profile.facets, ids);
      const href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const link = document.createElement('a'); link.href = href; link.download = '桌遊拾間-評分備份.json'; link.click();
      window.setTimeout(() => URL.revokeObjectURL(href), 1000);
      setMessage('已匯出評分、指定喜好和本機回饋。');
    } catch { setMessage('無法建立完整備份。請核對本機評分、指定喜好及回饋，或重新整理後再試。'); }
  }
  async function importBackup(file: File) {
    setImporting(true);
    try {
      if (file.size > MAX_BACKUP_BYTES) throw new Error();
      const backup = parseAnalyzerBackup(await file.text(), profile.facets, ids);
      const beforeRatings = window.localStorage.getItem(RATING_KEY);
      if (beforeRatings !== ratingRaw.current) { setMessage('評分已在其他分頁變更，請重新整理後再匯入。'); return; }
      let currentRatings: RatingMap = {};
      if (beforeRatings !== null) {
        try { currentRatings = parseRatingBackup(beforeRatings); }
        catch { /* A valid backup can repair corrupt local ratings. */ }
      }
      const merged = { ...currentRatings, ...backup.ratings };
      const encodedRatings = ratingJSON(merged);
      parseRatingBackup(encodedRatings);
      if (backup.version === 1) {
        if (persist(merged, '已匯入評分，分析已更新。')) { setSelectedId(null); setChoice(''); }
        return;
      }
      const beforePreferences = window.localStorage.getItem(PREFERENCE_STORAGE_KEY);
      const beforeFeedback = window.localStorage.getItem(FEEDBACK_KEY);
      if (beforeFeedback !== feedbackRaw.current) { setMessage('回饋已在其他分頁變更，請重新整理後再匯入。'); return; }
      const encodedPreferences = JSON.stringify(backup.preferences);
      const encodedFeedback = JSON.stringify(backup.feedback);
      if (!window.confirm('新版備份會合併評分，同款以檔案為準，並以檔案取代指定喜好與本機回饋。確定匯入？')) return;
      // Let storage updates queued while the native dialog was open reach this tab.
      await new Promise<void>(resolve => window.setTimeout(resolve, 0));
      const currentRatingRaw = window.localStorage.getItem(RATING_KEY);
      const currentPreferenceRaw = window.localStorage.getItem(PREFERENCE_STORAGE_KEY);
      const currentFeedbackRaw = window.localStorage.getItem(FEEDBACK_KEY);
      if (currentRatingRaw !== beforeRatings || currentPreferenceRaw !== beforePreferences || currentFeedbackRaw !== beforeFeedback) {
        setMessage('確認匯入期間，其他分頁已更新本機資料。已取消匯入，請重新整理後再試。');
        return;
      }
      writeAnalyzerStorage(window.localStorage, [[RATING_KEY, encodedRatings], [PREFERENCE_STORAGE_KEY, encodedPreferences], [FEEDBACK_KEY, encodedFeedback]]);
      ratingRaw.current = encodedRatings; feedbackRaw.current = encodedFeedback;
      setRatings(merged); setFeedback(backup.feedback); setCorrupt(false); setFeedbackCorrupt(false); setFeedbackError(''); setNotice(''); setUndo(null); setRevision(value => value + 1); setSelectedId(null); setChoice('');
      setMessage('已匯入評分、指定喜好和本機回饋，分析已更新。');
    } catch (error) { setMessage(error instanceof Error && error.message.startsWith('儲存失敗') ? error.message : '備份無法讀取，原有評分未變更。'); }
    finally { setImporting(false); }
  }
  return <main className="analyzer-v3">
    <div className="an-shell">
      {usingSnapshot && <p className="an-warning" role="status">暫時顯示上次的收藏清單，可能還沒更新。</p>}
      {supplementFailed && <p className="an-warning" role="status">部分新遊戲的 BGG 分類暫時無法取得，未確認的資料不列入比較。</p>}
      <AnalyzerProfile games={games} prepared={profile} ratings={ratings} usingSnapshot={usingSnapshot} ready={ready} known={known} feedback={feedback} feedbackLocked={locked} feedbackError={feedbackError} notice={notice} onSave={saveFeedback} onUndo={undo ? () => saveFeedback(undo, '已復原上一筆變更。', false) : undefined} importRevision={revision} />
      <div className="an-footerline"><small>本機回饋：{Object.keys(feedback.games).length} 款遊戲、{feedback.quiz.length} 題回答</small><button type="button" className="an-text" disabled={!ready || !canStore || importing} onClick={clearFeedback}>只清除本功能紀錄</button></div>
      <section className="an-panel an-source-panel">
        <div className="an-brandline"><h2>館藏資料與分析工具</h2><a href="https://boardgamegeek.com/" aria-label="分類來源：Powered by BGG"><Image src="/powered-by-bgg.png" width={128} height={38} alt="Powered by BGG" unoptimized /></a></div>
        <nav className="an-flex" aria-label="分析工具"><a href="#profile-discovery">查看未購入推薦</a><a href="/">回到找遊戲</a><a href="#custom-playstyles">依自訂玩法找桌遊</a><a href="#buy-comparison" onClick={() => { const element = document.getElementById('buy-comparison'); if (element instanceof HTMLDetailsElement) element.open = true; }}>買前比較</a><a href="#rating-tools">評分與備份</a></nav>
        <details><summary>收藏資料從哪裡來？</summary>
          <p>收藏共 {games.length} 筆，{games.length - missingTags} 筆已有 BGG 分類，你已評分 {profile.rated} 款。</p>
          <p>館藏告訴我們買了什麼，評分才用來看偏好。兩者分開，不把買得多的類型當作最喜歡。</p>
          <p>BGG 分類資料更新日期：{snapshotDate}。新購入的遊戲會另查分類。{missingTags > 0 && `另有 ${missingTags} 款尚未取得 BGG 標籤。`}一款可有多個標籤，例如單人標籤只代表支援單人。分析排除已知誤列的擴充，依 BGG ID 去重。</p>
          <p>分類來源：BoardGameGeek</p>
        </details>
        <div className="an-pair">{(['categories', 'mechanics'] as const).map(key => <section key={key}><h2>{groups[key]}</h2>
          <ul className="an-tags">{counts[key].slice(0, 6).map(({ label: tag, count }) => <li key={tag}><button type="button" onClick={() => { setGroup(key); setLabel(tag); document.getElementById('rating-preference')?.scrollIntoView({ block: 'start' }); }}>
            <span>{analyzerBggLabel(key, tag).zh && <strong>{analyzerBggLabel(key, tag).zh}</strong>}<span lang="en">{tag}</span></span><span>{count} 款</span>
          </button></li>)}</ul>{!counts[key].length && <p>尚無可用標籤。</p>}
        </section>)}</div>
      </section>
      <AnalyzerPlaystyles games={games} newIds={newIds} onCompare={name => { setGroup('custom'); setLabel(name); }} />
      <AnalyzerBuyComparison games={games} ratings={ratings} />
      <section className="an-panel">
        <h2 id="rating-preference">我們的評分偏好</h2>
        <p>比較已評分的「有這個標籤」與「確認沒有」兩組，兩邊各至少 5 款才顯示平均差。這是觀察，不是因果。</p>
        <div className="an-pair"><label>比較分類<select aria-label="比較分類" value={group} onChange={event => { setGroup(event.target.value as Group); setLabel(''); }}>{(Object.keys(groups) as Group[]).map(key => <option key={key} value={key}>{groups[key]}</option>)}</select></label>
          <label>比較標籤<select aria-label="比較標籤" value={active} disabled={!options.length} onChange={event => setLabel(event.target.value)}>{!options.length && <option value="">暫無資料</option>}{options.map(tag => <option key={tag} value={tag}>{group === 'custom' ? tag : analyzerBggLabel(group, tag).bilingual}</option>)}</select></label></div>
        {result && <div aria-live="polite"><p>有標籤 {result.yes.length} 款／確認沒有 {result.no.length} 款／已評但未確認 {result.unknown} 款</p>
          <output data-testid="preference-gap">{result.gap === null ? '樣本不足' : `平均分差 ${result.gap.toFixed(1)}（${result.yesMean?.toFixed(1)} 對 ${result.noMean?.toFixed(1)}）`}</output>
          {([['有標籤', result.yes], ['確認沒有', result.no]] as const).map(([title, list]) => list.length > 0 && <details key={title}><summary>{title}的已評遊戲</summary><ul>{list.map(({ game, score }) => <li key={game.id}>{fullTitle(game)}：{score}</li>)}</ul></details>)}
        </div>}
      </section>
      <section className="an-panel" id="rating-tools">
        <h2>記下我們的評分</h2><p>每款一個 1 至 10 整數分數。只存在目前瀏覽器，不會同步手機或寫回 Notion；可匯出備份。</p>
        <div className="an-pair"><label>搜尋館藏<input value={query} onChange={event => setQuery(event.target.value)} /></label>
          <label>選擇遊戲<select aria-label="選擇遊戲" value={selectedId ?? ''} onChange={event => { const id = Number(event.target.value); setSelectedId(id || null); setChoice(id && ratings[id] ? String(ratings[id]) : ''); }}>
            <option value="">{visible.length ? '請選擇一款' : '查無遊戲'}</option>
            {selected && !visible.some(game => game.id === selectedId) && <option value={selected.id}>{fullTitle(selected)}</option>}
            {visible.map(game => <option key={game.id} value={game.id}>{fullTitle(game)}{ratings[game.id] ? ` · ${ratings[game.id]} 分` : ''}</option>)}
          </select></label></div>
        <form className="an-flex" onSubmit={event => { event.preventDefault(); const score = Number(choice); if (selectedId === null || !isScore(score) || !selected || corrupt || importing) { setMessage('請選擇遊戲並輸入 1 至 10 的整數。'); return; } persist({ ...ratings, [selectedId]: score }, '已儲存評分，分析已更新。'); }}>
          <label>評分<input className="an-score" type="number" min={1} max={10} step={1} value={choice} onChange={event => setChoice(event.target.value)} /></label>
          <button className="an-primary" disabled={!ready || !canStore || corrupt || !selected || importing}>儲存評分</button>
          <button type="button" disabled={!canStore || !selectedId || !ratings[selectedId] || importing} onClick={() => { if (!selectedId) return; const next = { ...ratings }; delete next[selectedId]; if (persist(next, '已清除評分，分析已更新。')) setChoice(''); }}>清除評分</button>
        </form>
        <p>新版備份包含評分、指定喜好、想買清單、跳過原因、玩後評價和三題回答。舊版只合併評分，同款以檔案為準，保留原有喜好和回饋。新版另會取代指定喜好與回饋。</p>
        <div className="an-flex"><button type="button" disabled={!ready || !canStore || corrupt || feedbackCorrupt || importing} onClick={download}>匯出備份</button>
          <label>匯入備份（合併；同款以檔案為準）<input aria-label="匯入評分備份" type="file" accept=".json,application/json" disabled={!ready || !canStore || importing} onChange={event => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; if (file) void importBackup(file); }} /></label></div>
        {corrupt && <button type="button" disabled={importing} onClick={() => { if (window.confirm('要清除損毀的本機評分並重新開始嗎？')) persist({}, '已清除損毀的本機資料。'); }}>重設損毀的評分</button>}
        <p role="status">{importing ? '正在檢查備份…' : message}</p>
      </section>
    </div>
  </main>;
}
