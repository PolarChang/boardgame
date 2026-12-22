"use client";

import Image from "next/image";
import AnalyzerPlaystyles from "./AnalyzerPlaystyles";
import AnalyzerBuyComparison from "./AnalyzerBuyComparison";
import AnalyzerProfile from "./AnalyzerProfile";
import { eligibleStyleGames, playstyles, styleMembership } from "@/lib/analyzer-playstyles";
import { analyzerBggLabel } from "@/lib/analyzer-labels";

import { useEffect, useMemo, useState } from "react";
import { analyzePreference, bggMembership, isScore, parseRatingBackup, RATING_KEY, tagIndex,
  type AnalyzerGame, type AnalyzerTags, type RatingMap } from "@/lib/collection-analyzer";

const groups = { categories: "BGG 主題", mechanics: "BGG 機制", custom: "自訂玩法" } as const;
type Group = keyof typeof groups;
const card = "min-w-0 rounded-xl border border-grid-line bg-parchment-light p-4 sm:p-6";
const control = "min-h-11 rounded-md border border-grid-line bg-parchment-light px-3 py-2 text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-brass disabled:opacity-50";
const gameTitle = (game: AnalyzerGame) => game.english !== game.title ? game.title + " · " + game.english : game.title;
export default function AnalyzerClient({ games, snapshotDate, usingSnapshot, newIds = [] }: { games: AnalyzerGame[]; snapshotDate: string; usingSnapshot: boolean; newIds?: number[] }) {
  const [ratings, setRatings] = useState<RatingMap>({});
  const [ready, setReady] = useState(false);
  const [canStore, setCanStore] = useState(false);
  const [corrupt, setCorrupt] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [choice, setChoice] = useState("");
  const [group, setGroup] = useState<Group>("mechanics");
  const [label, setLabel] = useState("");
  useEffect(() => {
    try {
      const raw = localStorage.getItem(RATING_KEY);
      setCanStore(true);
      if (raw !== null) {
        try { setRatings(parseRatingBackup(raw)); }
        catch {
          setCorrupt(true);
          setFeedback("本機評分資料損毀，沒有覆寫。請匯入有效備份，或選擇重設後重新評分。");
        }
      }
    } catch { setFeedback("這個瀏覽器不允許讀取本機儲存，評分沒有變更。"); }
    finally { setReady(true); }
  }, []);
  const counts = useMemo(() => ({ categories: tagIndex(games,"categories"), mechanics: tagIndex(games,"mechanics") }), [games]);
  const known = games.filter(g=>g.tags!==null).length;
  const styleGames = useMemo(() => eligibleStyleGames(games), [games]);
  const missingTags = games.filter(g => g.tags === null).length;
  const rated = games.filter(g=>isScore(ratings[g.id])).length;
  const options = group === "custom" ? playstyles.map(x => x.label) : counts[group].map(x => x.label);
  const active = options.includes(label) ? label : options[0] ?? "";
  const custom = playstyles.find(c=>c.label===active);
  const result = active ? analyzePreference(group === "custom" ? styleGames : games, ratings, g => {
    if(group !== "custom") return bggMembership(g, group, active);
    return custom ? styleMembership(g.id, custom.id) : "unknown";
  }) : null;
  const visible = games.filter(g=>gameTitle(g).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const selected = games.find(g=>g.id===selectedId);
  function persist(next: RatingMap, message: string) {
    try {
      localStorage.setItem(RATING_KEY,JSON.stringify({version:1,ratings:next}));
      setRatings(next); setCorrupt(false); setFeedback(message);
    } catch { setFeedback("這個瀏覽器未能儲存評分；原評分沒有變更。"); }
  }
  function download() {
    const href = URL.createObjectURL(new Blob([JSON.stringify({version:1,ratings},null,2)],{type:"application/json"}));
    const link = document.createElement("a"); link.href=href; link.download="桌遊拾間-評分備份.json"; link.click();
    window.setTimeout(()=>URL.revokeObjectURL(href),1000);
  }
  return <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-8">
    <header className={card}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-brass">桌遊拾間 · 館藏</p>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">桌遊喜好分析</h1>
          <p className="mt-2 text-sm text-ink-muted">了解自己的桌遊喜好，找找下一款想入手的遊戲。</p>
        </div>
        <a href="https://boardgamegeek.com/" className="inline-flex max-w-full rounded bg-white p-1.5" aria-label="分類來源：Powered by BGG">
          <Image src="/powered-by-bgg.png" width={128} height={38} alt="Powered by BGG" unoptimized className="h-auto max-w-full" />
        </a>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-0 text-sm font-medium">
        <a href="#profile-discovery" className="inline-flex min-h-10 items-center rounded-md bg-brass/15 px-2 underline">查看未購入推薦</a>
        <a href="/" className="inline-flex min-h-10 items-center underline">回到找遊戲</a>
        <a href="#custom-playstyles" className="inline-flex min-h-10 items-center underline">依自訂玩法找桌遊</a>
        <a href="#buy-comparison" className="inline-flex min-h-10 items-center underline">買前比較</a>
      </div>
      {usingSnapshot && <p className="mt-2 rounded border border-brass/40 px-3 py-2 text-sm" role="status">暫時顯示上次的收藏清單，可能還沒更新。</p>}
      <details className="mt-1 text-sm text-ink-muted">
        <summary className="cursor-pointer">收藏資料從哪裡來？</summary>
        <p>收藏共 {games.length} 筆，{known} 筆已有 BGG 分類，你已評分 {rated} 款。</p>
        <p>館藏告訴我們買了什麼，評分才用來看偏好。兩者分開，不把買得多的類型當作最喜歡。</p>
        <p>BGG 分類資料更新日期：{snapshotDate}；新購入的遊戲會另查分類。{missingTags > 0 && `另有 ${missingTags} 款尚未取得 BGG 標籤。`} 一款可有多個標籤；例如單人標籤只代表支援單人。分析表會排除已知誤列擴充。</p>
        <p>分類來源：BoardGameGeek</p>
      </details>
    </header>
    <AnalyzerProfile games={games} ratings={ratings} usingSnapshot={usingSnapshot} ready={ready} />
    <div className="grid gap-4 sm:grid-cols-2">
      {(["categories","mechanics"] as const).map(key=><section key={key} className={card}>
        <h2 className="text-xl font-bold">{groups[key]}</h2>
        <ul className="mt-3 space-y-2">{counts[key].slice(0,6).map(({label:tag,count})=><li key={tag}>
          <button type="button" onClick={()=>{setGroup(key);setLabel(tag);}} className="flex w-full items-start justify-between gap-3 rounded border border-grid-line px-3 py-2 text-left hover:border-brass">
            <span className="min-w-0 break-words">{analyzerBggLabel(key, tag).zh ? <><span className="block font-medium">{analyzerBggLabel(key, tag).zh}</span><span lang="en" className="block text-sm">{tag}</span></> : <span lang="en">{tag}</span>}</span><span className="shrink-0 tabular-nums">{count} 款</span>
          </button>
        </li>)}</ul>
        {counts[key].length===0 && <p>尚無可用標籤。</p>}
      </section>)}
    </div>
    <AnalyzerPlaystyles games={styleGames} newIds={newIds} onCompare={name=>{setGroup("custom");setLabel(name);}} />
    <AnalyzerBuyComparison games={styleGames} ratings={ratings} />
    <section className={card}>
      <h2 id="rating-preference" className="scroll-mt-24 text-xl font-bold">我們的評分偏好</h2>
      <p className="my-2 text-sm">比較已評分的「有這個標籤」與「確認沒有」兩組，兩邊各至少 5 款才顯示平均差。這是觀察，不是因果。</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>比較分類<select aria-label="比較分類" className={control+" mt-1 block w-full"} value={group} onChange={e=>{setGroup(e.target.value as Group);setLabel("");}}>
          {(Object.keys(groups) as Group[]).map(key=><option key={key} value={key}>{groups[key]}</option>)}
        </select></label>
        <label>比較標籤<select aria-label="比較標籤" className={control+" mt-1 block w-full"} value={active} disabled={!options.length} onChange={e=>setLabel(e.target.value)}>
          {!options.length && <option value="">暫無資料</option>}
          {options.map(tag=><option key={tag} value={tag}>{group === "custom" ? tag : analyzerBggLabel(group, tag).bilingual}</option>)}
        </select></label>
      </div>
      {result && <div className="mt-3" aria-live="polite">
        <p>有標籤 {result.yes.length} 款／確認沒有 {result.no.length} 款／已評但未確認 {result.unknown} 款</p>
        <output className="block font-bold" data-testid="preference-gap">{result.gap===null?"樣本不足":`平均分差 ${result.gap.toFixed(1)}（${result.yesMean?.toFixed(1)} 對 ${result.noMean?.toFixed(1)}）`}</output>
        {[["有標籤",result.yes],["確認沒有",result.no]].map(([title,list])=>{
          const items=list as typeof result.yes;
          return items.length>0 && <details className="mt-2" key={title as string}><summary>{title as string}的已評遊戲</summary>
            <ul className="space-y-1 pl-4">{items.map(({game,score})=><li key={game.id}>{gameTitle(game)}：{score}</li>)}</ul></details>;
        })}
      </div>}
    </section>
    <section className={card}>
      <h2 className="text-xl font-bold">記下我們的評分</h2>
      <p className="my-2 text-sm">每款一個 1 至 10 整數分數。只存在目前瀏覽器，不會同步手機或寫回 Notion；可匯出備份。</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>搜尋館藏<input className={control+" mt-1 block w-full"} value={query} onChange={e=>setQuery(e.target.value)} /></label>
        <label>選擇遊戲<select aria-label="選擇遊戲" className={control+" mt-1 block w-full"} value={selectedId??""} onChange={e=>{const id=Number(e.target.value);setSelectedId(id||null);setChoice(id&&ratings[id]?String(ratings[id]):"");}}>
          <option value="">{visible.length ? "請選擇一款" : "查無遊戲"}</option>
          {selected&&!visible.some(g=>g.id===selectedId)&&<option value={selected.id}>{gameTitle(selected)}</option>}
          {visible.map(g=><option key={g.id} value={g.id}>{gameTitle(g)}{ratings[g.id] ? " · "+ratings[g.id]+" 分" : ""}</option>)}
        </select></label>
      </div>
      <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={e=>{
        e.preventDefault(); const score=Number(choice);
        if(selectedId===null||!isScore(score)) {setFeedback("請選擇遊戲並輸入 1 至 10 的整數。"); return;}
        persist({...ratings,[selectedId]:score},"已儲存評分，分析已更新。");
      }}>
        <label>評分<input className={control+" mt-1 block w-24"} type="number" min={1} max={10} step={1} value={choice} onChange={e=>setChoice(e.target.value)} /></label>
        <button className={control} disabled={!ready||!canStore||corrupt||!selected}>儲存評分</button>
        <button className={control} type="button" disabled={!canStore||!selectedId||!ratings[selectedId]} onClick={()=>{
          if(!selectedId)return; const next={...ratings}; delete next[selectedId]; persist(next,"已清除評分，分析已更新。"); setChoice("");
        }}>清除評分</button>
      </form>
      <div className="mt-4 flex flex-wrap items-start gap-3">
        <button className={control} type="button" disabled={!ready||!canStore||corrupt} onClick={download}>匯出備份</button>
        <label className="max-w-full text-sm">匯入備份（合併；同款以檔案為準）
          <input aria-label="匯入評分備份" className="mt-1 block max-w-full" type="file" accept=".json,application/json" disabled={!ready || !canStore} onChange={async e=>{
            const file=e.currentTarget.files?.[0]; e.currentTarget.value=""; if(!file)return;
            try {
              if(file.size>200_000)throw new Error();
              persist({...ratings,...parseRatingBackup(await file.text())},"已匯入評分，分析已更新。");
            } catch { setFeedback("備份無法讀取，原有評分未變更。"); }
          }} />
        </label>
      </div>
      {corrupt && <button type="button" className={control+" mt-3"} onClick={()=>{
        if (window.confirm("要清除損毀的本機評分並重新開始嗎？")) persist({},"已清除損毀的本機資料。");
      }}>重設損毀的評分</button>}
      <p className="mt-3 min-h-6 text-sm" role="status">{feedback}</p>
    </section>
  </main>;
}
