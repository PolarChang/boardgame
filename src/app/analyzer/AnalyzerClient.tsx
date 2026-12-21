"use client";

import Image from "next/image";
import { analyzerBggLabel } from "@/lib/analyzer-labels";

import { useEffect, useMemo, useState } from "react";
import { analyzePreference, bggMembership, isScore, parseRatingBackup, RATING_KEY, tagIndex,
  type AnalyzerGame, type AnalyzerTags, type RatingMap } from "@/lib/collection-analyzer";

const customs = [{
  label: "空間拼圖", rule: "版塊放在哪裡、如何填滿自己的版面是核心決策；只在公共地圖連線不算。",
  evidence: {
    177736: { yes: true, detail: "把形狀不同的貨物排進個人板，取捨覆蓋位置。", source: "https://www.feuerland-spiele.de/en/games/ein-fest-fuer-odin/" },
    163412: { yes: true, detail: "選不同形狀的布料拼在自己的版面，空格影響得分。", source: "https://www.lookout-spiele.de/en/games/patchwork.html" },
    224517: { yes: false, detail: "在公共地圖建立運輸網，並非在個人板拼填版塊。", source: "https://roxley.com/products/brass-birmingham" },
  },
}, {
  label: "行動卡位", rule: "行動的強度因卡所在的位置改變；只是手上有多張行動卡不算。",
  evidence: { 342942: { yes: true, detail: "五張行動卡各占一個位置，卡所在的格子決定行動強度。", source: "https://www.feuerland-spiele.de/en/games/arche-nova/" } },
}, {
  label: "共享網路競爭", rule: "玩家在同一地圖鋪設連線，連線或共享資源會影響對手可做的事；個人板各玩各的不算。",
  evidence: {
    224517: { yes: true, detail: "在同一地圖鋪設運河或鐵路，並圍繞可連通的產業與貨源做選擇。", source: "https://roxley.com/products/brass-birmingham" },
    163412: { yes: false, detail: "布片各自拼在個人板上，沒有共同施工的運輸網。", source: "https://www.lookout-spiele.de/en/games/patchwork.html" },
  },
}];
type Example = { yes: boolean; detail: string; source: string };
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
  const newIdsSet = new Set(newIds);
  const pending = games.filter(g => newIdsSet.has(g.id) && customs.some(c =>
    !(c.evidence as Partial<Record<number, Example>>)[g.id]));
  const missingTags = games.filter(g => g.tags === null).length;
  const rated = games.filter(g=>isScore(ratings[g.id])).length;
  const options = group === "custom" ? customs.map(x => x.label) : counts[group].map(x => x.label);
  const active = options.includes(label) ? label : options[0] ?? "";
  const custom = customs.find(c=>c.label===active);
  const evidence: Partial<Record<number, Example>> = custom?.evidence ?? {};
  const result = active ? analyzePreference(games, ratings, g => {
    if(group !== "custom") return bggMembership(g, group, active);
    return evidence[g.id] === undefined ? "unknown" : evidence[g.id]?.yes ? "yes" : "no";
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
      <p className="text-sm font-bold text-brass">桌遊拾間 · 館藏與偏好</p>
      <h1 className="my-2 text-3xl font-bold sm:text-4xl">我們喜歡怎樣的桌遊？</h1>
      <p className="max-w-3xl">館藏告訴我們買了什麼，評分才用來看偏好。兩者分開，不把買得多的類型當作最喜歡。</p>
      <p className="mt-4 font-semibold">{games.length} 款已擁有本體 · BGG 標籤涵蓋 {known} 款 · 已評 {rated} 款</p>
      <p className="mt-1 text-sm">BGG 基礎快照：{snapshotDate}；新入庫標籤另補。{missingTags > 0 && `另有 ${missingTags} 款尚未取得 BGG 標籤。`} 一款可有多個標籤；例如單人標籤只代表支援單人。</p>
      {usingSnapshot && <p className="mt-2 rounded border border-brass/40 px-3 py-2 text-sm" role="status">即時館藏沒有可用資料，目前顯示同日擷取的公開館藏快照；新增或移除的遊戲可能尚未反映。</p>}
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <span>分類來源：BoardGameGeek</span>
        <a href="https://boardgamegeek.com/" className="inline-flex max-w-full rounded bg-white p-1.5">
          <Image src="/powered-by-bgg.png" width={200} height={59} alt="Powered by BGG" unoptimized className="h-auto max-w-full" />
        </a>
      </div>
      <a href="/" className="mt-2 inline-flex items-center underline">回到找遊戲</a>
    </header>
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
    <section className={card}>
      <h2 className="text-xl font-bold">自訂玩法與判斷依據</h2>
      <p className="my-2 text-sm">只看能用原始來源說明的玩法，沒核對的不當作「沒有」。固定收入本身也不算引擎養成。</p>
      {pending.length > 0 && <details className="my-3 rounded border border-grid-line p-3 text-sm">
        <summary className="cursor-pointer font-semibold">新入庫玩法待核對：{pending.length} 款</summary>
        <ul className="mt-2 list-inside list-disc">{pending.map(g => <li key={g.id} className="break-words">
          {gameTitle(g)}（自訂玩法待核對{g.tags === null ? "；BGG 標籤尚未取得" : ""}）
        </li>)}</ul>
      </details>}
      {customs.map(item=>{
        const examples=games.flatMap(game=>{
          const x=(item.evidence as Partial<Record<number,Example>>)[game.id];
          return x ? [{game,...x}] : [];
        });
        return <details key={item.label} className="border-b border-grid-line py-3">
          <summary className="cursor-pointer font-semibold">{item.label} · 已核對 {examples.length}/{games.length} 款</summary>
          <p className="my-2">{item.rule}</p>
          {examples.map(x=><p key={x.game.id} className="mb-2 break-words text-sm">{x.game.title}（{x.yes?"符合":"不符合"}）：{x.detail} <a href={x.source} className="underline">出版社來源</a></p>)}
          <button type="button" className={control} onClick={()=>{setGroup("custom");setLabel(item.label);}}>比較這種玩法的評分</button>
        </details>;
      })}
    </section>
    <section className={card}>
      <h2 className="text-xl font-bold">我們的評分偏好</h2>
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
