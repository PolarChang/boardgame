'use client';

import { useMemo, useState } from 'react';
import { playstyleCounts, playstyles, styleMembership, type Playstyle } from '@/lib/analyzer-playstyles';
import type { Membership } from '@/lib/collection-analyzer';
import type { Profile } from '@/lib/analyzer-profile';
import { displayTitle, fullTitle, matchesName, quizBooks, quizChoices, quizPairs, representativeGames, weightGroup, weightGroups, weightLabels, weightLists, type Feedback, type QuizAnswer, type ReportGame, type WeightGroup } from '@/lib/analyzer-report';
import AnalyzerCover from './AnalyzerCover';
import AnalyzerDialog from './AnalyzerDialog';

type Panel = { kind: 'styles' } | { kind: 'weight'; key: WeightGroup } | { kind: 'style'; key: Playstyle } | { kind: 'quiz' } | { kind: 'answers' };
type Props = {
  profile: Profile;
  feedback: Feedback;
  known: Map<number, ReportGame>;
  locked: boolean;
  onSave: (next: Feedback, message: string) => boolean;
  error: string;
};
const colors = { heavy: '#315945', other: '#c89a60', unknown: '#d5d7cf' };
const statuses: Record<Membership, string> = { yes: '符合', no: '已確認不符合', unknown: '尚未確認' };

export default function AnalyzerReport({ profile, feedback, known, locked, onSave, error }: Props) {
  const [panel, setPanel] = useState<Panel | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<Membership>('yes');
  const games = profile.games as ReportGame[];
  const lists = useMemo(() => weightLists(games), [games]);
  const representatives = useMemo(() => representativeGames(games), [games]);
  const books = quizBooks(representatives, feedback.quiz, known);
  const styles = playstyles.map(style => ({ ...style, counts: playstyleCounts(games, style.id) }));
  const count = (id: Playstyle) => styles.find(style => style.id === id)?.counts.yes ?? 0;
  const total = games.length;
  const heavy = total ? lists.heavy.length * 360 / total : 0;
  const other = total ? (lists.heavy.length + lists.other.length) * 360 / total : 0;
  const background = total ? `conic-gradient(${colors.heavy} 0deg ${heavy}deg, ${colors.other} ${heavy}deg ${other}deg, ${colors.unknown} ${other}deg 360deg)` : colors.unknown;
  const selectedStyle = panel?.kind === 'style' ? styles.find(style => style.id === panel.key) : undefined;
  const current = panel?.kind === 'weight' ? lists[panel.key] : selectedStyle ? games.filter(game => styleMembership(game.id, selectedStyle.id) === status) : [];
  const filtered = current.filter(game => matchesName(game, search));
  const step = feedback.quiz.length;
  const pair = quizPairs[step];
  const title = panel?.kind === 'weight' ? `${weightLabels[panel.key]}｜${current.length} 款` : selectedStyle ? `${selectedStyle.label}｜${current.length} 款` : panel?.kind === 'styles' ? '收藏裡的玩法' : panel?.kind === 'quiz' ? '你比較想玩哪一盒？' : '我的回答';
  function open(next: Panel) { setSearch(''); setStatus('yes'); setPanel(next); }
  function answer(value: QuizAnswer['value']) {
    if (!pair || books.length < 3) return;
    const entry: QuizAnswer = { pair: [books[pair[0]].id, books[pair[1]].id], value };
    if (onSave({ ...feedback, quiz: [...feedback.quiz, entry] }, `已記下第 ${step + 1} 題的回答。`) && step + 1 === quizPairs.length) open({ kind: 'answers' });
  }
  function styleButton(id: Playstyle) {
    const style = styles.find(item => item.id === id);
    if (!style) return null;
    return <button type="button" className="an-chartrow" key={id} onClick={() => open({ kind: 'style', key: id })}>
      <span>{style.label}{id === 'engine' && panel?.kind === 'styles' ? '（Engine Building）' : ''}</span><span>{style.counts.yes} 款</span>
      <span className="an-bar"><i style={{ width: `${total ? style.counts.yes / total * 100 : 0}%` }} /></span>
    </button>;
  }
  return <section className="an-profile" id="my-collection" aria-labelledby="report-title" tabIndex={-1}>
    <h1 id="report-title">我的桌遊分析</h1>
    {total ? <p className="an-intro">你的收藏中，有 {count('engine')} 款引擎構築、{count('space')} 款空間配置遊戲（玩法可重疊）。{profile.rated ? `已使用你的 ${profile.rated} 筆評分。` : '還未使用你的評分。'}</p> : <p className="an-intro" role="status">目前沒有可分析的收藏。加入基本遊戲後，就能查看重度和玩法分布。</p>}
    <div className="an-profilebuttons">
      <button type="button" className="an-primary" onClick={() => { const target = document.getElementById('discover'); target?.focus({ preventScroll: true }); target?.scrollIntoView({ block: 'start' }); }}>找新遊戲</button>
      <button type="button" disabled={locked || (books.length < 3 && !step)} onClick={() => open({ kind: step === 3 || books.length < 3 ? 'answers' : 'quiz' })}>選出喜歡的遊戲</button>
    </div>
    <p className="an-caption">{step ? `已回答 ${step}/3 題，查看你的選擇。` : books.length < 3 ? '收藏至少有 3 款，才能進行兩兩比較。' : '回答 3 題，記下你喜歡的遊戲。'}</p>
    {step > 0 && <div className="an-review"><button type="button" className="an-text" onClick={() => open({ kind: 'answers' })}>看我的回答</button></div>}
    {representatives.length > 0 && <><div className="an-shelfhead">你的收藏代表作</div>
      <div className="an-books">{representatives.map(game => <div className="an-book" key={game.id}>
        <AnalyzerCover game={game} link /><span title={fullTitle(game)}>{displayTitle(game)}</span>
        {displayTitle(game) !== game.english && <small lang="en">{game.english}</small>}
      </div>)}</div><p className="an-caption">從收藏中選出，優先顯示有盒面的遊戲。收藏數量不代表喜好。</p></>}
    <div className="an-chartblock">
      <h3>收藏的遊戲重度</h3>
      <div className="an-chartlayout">
        <div className="an-donut" style={{ background }} role="img" aria-label={`${total} 款收藏：${lists.heavy.length} 款重度超過 3，${lists.other.length} 款重度不超過 3，${lists.unknown.length} 款重度未知`}>
          <span><strong>{total}</strong><small>款遊戲</small></span>
        </div>
        <div className="an-legend">{weightGroups.map(key => <button type="button" key={key} onClick={() => open({ kind: 'weight', key })}>
          <span className="an-swatch" style={{ background: colors[key] }} /><span>{weightLabels[key]}</span><b>{lists[key].length} 款</b>
        </button>)}</div>
      </div>
      <p className="an-caption">點分類就能查看遊戲。重度（1–5）是 BGG 社群對遊戲複雜程度的評價。數字越高，通常越複雜。</p>
    </div>
    <div className="an-charts"><h3>收藏裡常見的玩法</h3>
      {(['actions', 'engine', 'space'] as const).map(styleButton)}
      <p className="an-caption">一款遊戲可能同時有多種玩法，數量不等於喜好。</p>
      <button type="button" className="an-showall" onClick={() => open({ kind: 'styles' })}>查看全部 {styles.length} 種玩法</button>
    </div>
    <button type="button" className="an-showall an-mobile" onClick={() => open({ kind: 'styles' })}>看看收藏中的玩法（{styles.length} 種）</button>
    {panel && <AnalyzerDialog title={title} onClose={() => setPanel(null)}>
      {panel.kind === 'styles' && <><p>點分類查看收藏中的實際遊戲。分類可重疊，不代表你喜歡。</p>
        <p>例如行動資源競爭，別人先選走骰子或行動，會影響你能做的事。</p>
        {[...styles].sort((a, b) => b.counts.yes - a.counts.yes).map(style => styleButton(style.id))}</>}
      {(panel.kind === 'weight' || selectedStyle) && <>
        {selectedStyle && <><p>{selectedStyle.rule}</p><label>查核結果<select value={status} onChange={event => { setStatus(event.target.value as Membership); setSearch(''); }}>
          {(Object.keys(statuses) as Membership[]).map(key => <option key={key} value={key}>{statuses[key]}（{selectedStyle.counts[key]} 款）</option>)}
        </select></label><p className="an-caption">尚未確認的遊戲不算在不符合的遊戲裡。</p></>}
        <input className="an-search" type="search" aria-label="搜尋收藏中的遊戲" placeholder="搜尋收藏中的遊戲" value={search} onChange={event => setSearch(event.target.value)} />
        <p className="an-caption" aria-live="polite">顯示 {filtered.length} / {current.length} 款</p>
        <ul className="an-collection-list">{filtered.map(game => <li key={game.id}><span>{game.pageId ? <a href={`/games/${encodeURIComponent(game.pageId)}`}>{fullTitle(game)}</a> : fullTitle(game)}</span><small>{weightGroup(game) === 'unknown' ? '未確認' : `重度 ${game.weight?.toFixed(2)}`}</small></li>)}
          {!filtered.length && <li>找不到符合名稱的遊戲</li>}</ul>
        {selectedStyle && <button type="button" className="an-full" onClick={() => open({ kind: 'styles' })}>回到全部玩法</button>}
        <button type="button" className="an-full" onClick={() => setPanel(null)}>返回</button>
      </>}
      {panel.kind === 'quiz' && pair && books.length >= 3 && <><p>假設人數和時間都合適，選一款比較想玩的遊戲。 {step + 1} / 3</p>
        <div className="an-choice" key={step}>{pair.map(index => <button type="button" key={books[index].id} aria-label={displayTitle(books[index])} disabled={locked} onClick={() => answer(books[index].id)}><AnalyzerCover game={books[index]} />{fullTitle(books[index])}</button>)}
          {quizChoices.map(choice => <button type="button" key={choice} disabled={locked} onClick={() => answer(choice)}>{choice}</button>)}
          <button type="button" onClick={() => setPanel(null)}>稍後再答</button></div></>}
      {panel.kind === 'answers' && <><p>以下是你直接選的遊戲，不推論成整類玩法的分數。</p>
        <ol className="an-answers">{feedback.quiz.map((entry, index) => <li key={index}>{entry.pair.map(id => known.get(id)).map(game => game ? displayTitle(game) : '名稱未知').join(' / ')}：<b>{typeof entry.value === 'number' ? known.get(entry.value)?.title || `BGG #${entry.value}` : entry.value}</b></li>)}</ol>
        <p>回答不會轉成評分，也不會改變推薦順序。</p>
        <div className="an-choice"><button type="button" className="an-primary" onClick={() => setPanel(null)}>回到分析</button>
          <button type="button" disabled={locked || representatives.length < 3} onClick={() => { if (onSave({ ...feedback, quiz: [] }, '已撤回先前的回答。')) open({ kind: 'quiz' }); }}>重新回答</button>
          {step > 0 && <button type="button" disabled={locked} onClick={() => { if (onSave({ ...feedback, quiz: feedback.quiz.slice(0, -1) }, '已撤回最後一題。')) setPanel(null); }}>撤回最後一題</button>}
        </div></>}
      {error && <p role="alert">{error}</p>}
    </AnalyzerDialog>}
  </section>;
}
