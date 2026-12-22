"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { analyzerBggLabel } from "../../lib/analyzer-labels";
import type { AnalyzerBggGroup } from "../../lib/analyzer-labels";
import glossary from "../../lib/analyzer-labels.zh-TW.json";
import { eligibleStyleGames, playstyles, styleMembership } from "../../lib/analyzer-playstyles";
import type { Playstyle } from "../../lib/analyzer-playstyles";
import { buyPreference, buyRatingSignals, compareBuyCandidate, completeBuyTags, parseBuyId, positiveInteger, searchBuyGames } from "../../lib/analyzer-buy-comparison";
import type { AnalyzerGame, AnalyzerTags, RatingMap } from "../../lib/collection-analyzer";
import { isScore } from "../../lib/collection-analyzer";

type Props = { games: AnalyzerGame[]; ratings: RatingMap };
const fitText = { pass: "符合", fail: "不符合", unknown: "未知" };
const preferenceText = { yes: "符合", no: "不符合", unknown: "未知" };
const groups = Object.keys(glossary) as AnalyzerBggGroup[];
const labelGroups = {
  categories: groups.find(key => /categor/i.test(key)),
  mechanics: groups.find(key => /mechan/i.test(key)),
};

function label(key: keyof AnalyzerTags, value: string) {
  const group = labelGroups[key];
  const entry = group ? analyzerBggLabel(group, value) : null; return entry?.zh ? entry.bilingual : value + "（待中文對照）";
}

function Tags({ tags }: { tags: AnalyzerTags | null }) {
  if (!tags) return <span>未知（BGG 分類或機制資料不足）</span>;
  const parts = (["categories", "mechanics"] as const).filter(key => tags[key].length);
  if (!parts.length) return <span>無</span>;
  return <span>{parts.map(key => <span key={key} className="block">
    {key === "categories" ? "分類" : "機制"}：{tags[key].map(value => label(key, value)).join("、")}
  </span>)}</span>;
}

function GameName({ game }: { game: AnalyzerGame }) {
  return <a className="font-semibold underline underline-offset-4" href={`https://boardgamegeek.com/boardgame/${game.id}`} target="_blank" rel="noopener noreferrer">
    {game.title}{game.english && game.english !== game.title ? `（${game.english}）` : ""} · BGG #{game.id}
  </a>;
}

function Metadata({ game }: { game: AnalyzerGame }) {
  const { minPlayers, maxPlayers, playTime } = game;
  return <div className="space-y-1 text-sm">
    <p>人數：{positiveInteger(minPlayers) && positiveInteger(maxPlayers) && minPlayers <= maxPlayers
      ? `${minPlayers}–${maxPlayers} 人` : "未知"}　資料時間：{positiveInteger(playTime) ? `${playTime} 分鐘` : "未知"}</p>
    <p>設計師：{game.designer?.trim() || "未知"}　美術：{game.artist?.trim() || "未知"}</p>
  </div>;
}

function constraintValue(text: string) {
  if (!text.trim()) return undefined;
  const normalized = text.trim();
  const value = Number(normalized);
  return /^[1-9]\d*$/.test(normalized) && positiveInteger(value) ? value : null;
}

const fieldClass = "min-h-11 w-full min-w-0 max-w-full rounded-md border border-grid-line bg-parchment-light px-3 py-2 text-base text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-brass";
const buttonClass = "min-h-11 rounded-md border border-grid-line bg-parchment-light px-4 py-2 text-sm font-semibold text-ink hover:border-brass focus-visible:outline focus-visible:outline-2 focus-visible:outline-brass disabled:opacity-50";

export function AnalyzerBuyComparison({ games, ratings }: Props) {
  const uid = useId();
  const requestVersion = useRef(0);
  const [mode, setMode] = useState<"id" | "title">("id");
  const [query, setQuery] = useState("");
  const [choices, setChoices] = useState<AnalyzerGame[]>([]);
  const [candidate, setCandidate] = useState<AnalyzerGame | null>(null);
  const confirmedHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (candidate) confirmedHeading.current?.focus(); }, [candidate]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [players, setPlayers] = useState("");
  const [minutes, setMinutes] = useState("");
  const [mechanic, setMechanic] = useState("");
  const [style, setStyle] = useState<Playstyle | "">("");
  const collection = eligibleStyleGames(games);
  const ownedIds = new Set(collection.map(game => game.id));
  const playerCount = constraintValue(players);
  const timeLimit = constraintValue(minutes);
  const validConstraints = playerCount !== null && timeLimit !== null;
  const result = candidate && validConstraints ? compareBuyCandidate(candidate, collection, ratings, {
    ...(playerCount !== undefined ? { players: playerCount } : {}),
    ...(timeLimit !== undefined ? { minutes: timeLimit } : {}),
  }) : null;
  const preferences = candidate ? buyPreference(candidate, {
    ...(mechanic ? { mechanic } : {}), ...(style ? { style } : {}),
  }) : null;
  const ratingSignals = candidate ? buyRatingSignals(candidate, collection, ratings) : null;
  const mechanicOptions = new Set<string>();
  for (const game of candidate ? [...collection, candidate] : collection) {
    for (const value of completeBuyTags(game)?.mechanics ?? []) mechanicOptions.add(value);
  }
  if (mechanic) mechanicOptions.add(mechanic);

  function resetLookup() {
    requestVersion.current++;
    setChoices([]);
    setCandidate(null);
    setMessage("");
    setBusy(false);
  }

  async function lookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    resetLookup();
    const version = requestVersion.current;
    if (mode === "title") {
      const found = searchBuyGames(collection, query);
      setChoices(found);
      setMessage(found.length ? `找到 ${found.length} 款館藏，請確認遊戲。` : "館藏沒有相符名稱。非館藏遊戲請使用確切的 BGG ID。");
      return;
    }
    const id = parseBuyId(query);
    if (id === null) {
      setMessage(query === "280885" ? "這是擴充，買前比較僅支援基本遊戲。" : "請輸入有效的正整數 BGG ID，不含空格或前導零。");
      return;
    }
    const local = collection.find(game => game.id === id);
    if (local) {
      setChoices([local]);
      setMessage("已在館藏中。請確認是否以此遊戲比較其他館藏。");
      return;
    }
    setBusy(true);
    setMessage("正在確認 BGG 基本遊戲資料…");
    try {
      const response = await fetch(`/api/analyzer/buy-candidate?id=${id}`, { cache: "no-store", redirect: "error" });
      if (!response.ok) throw new Error();
      const data = await response.json() as { game?: AnalyzerGame | null };
      if (!data.game || data.game.id !== id || !data.game.title) throw new Error();
      if (version !== requestVersion.current) return;
      setChoices([data.game]);
      setMessage("請核對名稱與 BGG ID，再開始比較。");
    } catch {
      if (version === requestVersion.current) setMessage("無法確認這款基本遊戲，資料未知。請核對 ID，或稍後再試。");
    } finally {
      if (version === requestVersion.current) setBusy(false);
    }
  }

  return <details id="buy-comparison" className="scroll-mt-24 min-w-0 max-w-full rounded-xl border border-grid-line bg-parchment-light p-4 [overflow-wrap:anywhere] sm:p-6">
    <summary className="cursor-pointer min-h-11 text-xl font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-brass"><h2 className="inline">買前比較</h2></summary>
    <div className="mt-4 min-w-0 space-y-5">
      <p className="text-sm">核對基本遊戲與館藏的共同特色。名稱搜尋只查目前載入的館藏，非館藏遊戲須提供確切的 BGG ID。比較條件只在本次使用。非館藏以 BGG 最長時間為準；館藏採入庫時的遊玩時間，未記錄則未知。</p>
      <form onSubmit={lookup} className="space-y-3">
        <fieldset className="min-w-0">
          <legend className="mb-2 font-medium">查找方式</legend>
          <div className="flex flex-wrap gap-4">
            {(["id", "title"] as const).map(value => <label key={value} className="flex items-center gap-2">
              <input type="radio" name={`${uid}-mode`} checked={mode === value} onChange={() => { resetLookup(); setMode(value); setQuery(""); }} />
              {value === "id" ? "BGG ID" : "館藏名稱"}
            </label>)}
          </div>
        </fieldset>
        <label className="block space-y-1">
          <span>{mode === "id" ? "確切的 BGG ID" : "中文或英文遊戲名稱"}</span>
          <input className={fieldClass} inputMode={mode === "id" ? "numeric" : "text"} value={query} onChange={event => { resetLookup(); setQuery(event.target.value); }} autoComplete="off" required />
        </label>
        <button className="min-h-11 rounded-md border border-ink bg-ink px-4 py-2 text-sm font-semibold text-parchment-light hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brass disabled:opacity-50" type="submit" disabled={busy || !query.trim()}>{busy ? "查詢中…" : "查找遊戲"}</button>
      </form>
      <p role="status" className="text-sm">{message}</p>
      {choices.length > 0 && <ul className="max-h-96 space-y-3 overflow-y-auto">
        {choices.map(game => <li key={game.id} className="min-w-0 space-y-2 border-t border-grid-line pt-3">
          <GameName game={game} />
          <p className="text-sm">{ownedIds.has(game.id) ? "已在館藏中" : "未在目前館藏中"}</p>
          <Metadata game={game} />
          <button className={buttonClass} type="button" onClick={() => { setCandidate(game); setChoices([]); setMessage(`已確認 ${game.title}（BGG #${game.id}）`); }}>確認並比較 #{game.id}</button>
        </li>)}
      </ul>}
      {candidate && <>
        <section className="min-w-0 space-y-2" aria-label="已確認的遊戲">
          <h3 ref={confirmedHeading} tabIndex={-1} className="focus-visible:outline focus-visible:outline-2 focus-visible:outline-brass"><GameName game={candidate} /></h3>
          <p className="text-sm">{ownedIds.has(candidate.id) ? "已在館藏中，已排除遊戲本身。" : "未在目前館藏中。"}
            {ownedIds.has(candidate.id) && ` 我的評分：${isScore(ratings[candidate.id]) ? `${ratings[candidate.id]} / 10` : "未評分"}`}</p>
          <Metadata game={candidate} />
          <div className="text-sm"><Tags tags={completeBuyTags(candidate)} /></div>
        </section>
        <fieldset className="min-w-0 space-y-3">
          <legend className="font-semibold">遊玩條件（選填）</legend>
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <label className="min-w-0 space-y-1"><span>人數</span><input className={fieldClass} inputMode="numeric" value={players} onChange={event => setPlayers(event.target.value)} aria-invalid={playerCount === null} placeholder="不限" /></label>
            <label className="min-w-0 space-y-1"><span>可用時間（分鐘）</span><input className={fieldClass} inputMode="numeric" value={minutes} onChange={event => setMinutes(event.target.value)} aria-invalid={timeLimit === null} placeholder="不限" /></label>
          </div>
          {!validConstraints && <p role="alert">人數與時間請填正整數，或留空。</p>}
        </fieldset>
        <fieldset className="min-w-0 space-y-3">
          <legend className="font-semibold">想要的特色（選填，不影響排序）</legend>
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <label className="min-w-0 space-y-1"><span>BGG 機制</span>
              <select className={fieldClass} value={mechanic} onChange={event => setMechanic(event.target.value)}>
                <option value="">未指定</option>
                {[...mechanicOptions].sort().map(value => <option key={value} value={value}>{label("mechanics", value)}</option>)}
              </select>
            </label>
            <label className="min-w-0 space-y-1"><span>自訂玩法偏好</span>
              <select className={fieldClass} value={style} onChange={event => setStyle(event.target.value as Playstyle | "")}>
                <option value="">未指定</option>
                {playstyles.map(value => <option key={value.id} value={value.id}>{value.label}</option>)}
              </select>
            </label>
          </div>
          <div aria-live="polite" className="space-y-1 text-sm">
            {preferences?.mechanic && <p>{label("mechanics", mechanic)}：{preferenceText[preferences.mechanic]}</p>}
            {preferences?.style && <p>{playstyles.find(value => value.id === style)?.label}：{preferenceText[preferences.style]}。{playstyles.find(value => value.id === style)?.rule}</p>}
            {playstyles.every(value => styleMembership(candidate.id, value.id) === "unknown") && <p>這款遊戲的自訂玩法尚無可確認的資料。</p>}
          </div>
        </fieldset>
        {ratingSignals && <section aria-label="評分偏好參考" className="space-y-2 text-sm">
          <h3 className="font-semibold">我們的評分偏好參考</h3>
          <p>只比對候選遊戲已確認的標籤；有／確認沒有各至少 5 款已評遊戲才列出平均分差，未知與未評分不算反例。這不是預測分數，也不影響相似館藏排序。</p>
          {ratingSignals.signals.length === 0 ? <p>樣本不足，目前無法用既有評分推論這款遊戲是否合口味。</p> : <>
            <p>{ratingSignals.checked} 個已確認標籤中，{ratingSignals.sufficient} 個具足夠樣本；列出分差較大的最多 3 個。</p>
            <ul className="space-y-1">
              {ratingSignals.signals.map(signal => <li key={signal.group + signal.label}>
                {signal.group === "custom" ? signal.label : label(signal.group, signal.label)}：{signal.gap > 0 ? "+" : ""}{signal.gap.toFixed(1)} 分（有 {signal.yes}／沒有 {signal.no}／未知 {signal.unknown}）
              </li>)}
            </ul>
          </>}
        </section>}
        {result && <section className="min-w-0 space-y-3" aria-live="polite" aria-label="比較結果">
          <h3 className="font-semibold">遊玩條件檢查</h3>
          <p>候選遊戲：{playerCount === undefined && timeLimit === undefined ? "未設限制" : fitText[result.fit.overall]}（人數：{playerCount === undefined ? "不限" : fitText[result.fit.players]}，時間：{timeLimit === undefined ? "不限" : fitText[result.fit.minutes]}）</p>
          <p className="text-sm">其他館藏共 {result.total} 款，符合條件 {result.feasible} 款，排除 {result.excluded} 款，條件未知 {result.unknown} 款。符合條件中有 {result.unknownTags} 款 BGG 標籤未知。</p>
          {!result.eligible ? <p>候選遊戲{result.fit.overall === "fail" ? "不符合遊玩條件" : "的遊玩條件無法確認"}，暫不列出相似遊戲。</p> : <>
            <h3 className="font-semibold">相似館藏（最多 3 款）</h3>
            <p className="text-sm">依 BGG 分類與機制的交集占聯集比例排序，同分時優先顯示雙方都已確認的共同玩法較多者。設計師、美術與個人評分僅供參考。未評分不計為零。</p>
            {!result.matches.length && <p>目前沒有可確認共同特色且符合條件的館藏。資料未知不代表沒有共同特色。</p>}
            <ol className="space-y-3">
              {result.matches.map((match, index) => <li key={match.game.id} className="min-w-0 space-y-2 border-t border-grid-line pt-3">
                <h4>{index + 1}. <GameName game={match.game} /></h4>
                <Metadata game={match.game} />
                <p className="text-sm">BGG 標籤重疊：{match.jaccard === null ? "未知" : `${Math.round(match.jaccard * 1000) / 10}%`}</p>
                <div className="text-sm">共同標籤：<Tags tags={match.shared} /></div>
                <p className="text-sm">雙方已確認的共同玩法：{match.sharedStyles.map(value => value.label).join("、") || "尚無可確認的共同項目"}</p>
                <p className="text-sm">我的館藏評分：{match.score === null ? "未評分" : `${match.score} / 10`}</p>
              </li>)}
            </ol>
            {result.matches.length > 0 && <div className="space-y-1 text-sm">
              <h4 className="font-semibold">候選遊戲比最相似館藏多出的 BGG 標籤</h4>
              <Tags tags={result.matches[0].extra} />
            </div>}
            <div className="space-y-1 text-sm">
              <h4 className="font-semibold">候選遊戲在已知館藏標籤中未見的項目</h4>
              <p>其他館藏的 BGG 標籤涵蓋 {result.covered} / {result.total} 款，包含未通過遊玩條件的館藏。{result.covered < result.total && "資料不完整，無法判定是否為館藏新特色。"}</p>
              <Tags tags={result.collectionExtra} />
            </div>
          </>}
        </section>}
      </>}
    </div>
  </details>;
}

export default AnalyzerBuyComparison;
