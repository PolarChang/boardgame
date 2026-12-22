"use client";
import { useState } from "react";
import type { AnalyzerGame, Membership } from "@/lib/collection-analyzer";
import { findStyleGames, getStyleAudit, playstyleCounts, playstyles, styleMembership, type Playstyle } from "@/lib/analyzer-playstyles";

const control = "min-h-11 rounded-md border border-grid-line bg-parchment-light px-3 py-2 text-base text-ink sm:text-sm";
const PAGE_SIZE = 12;
export default function AnalyzerPlaystyles({ games, newIds, onCompare }: { games: AnalyzerGame[]; newIds: number[]; onCompare:(label:string)=>void }) {
  const [style,setStyle]=useState<Playstyle>("engine");
  const [status,setStatus]=useState<Membership>("yes");
  const [search,setSearch]=useState("");
  const [limit,setLimit]=useState(PAGE_SIZE);
  const active=playstyles.find(x=>x.id===style) ?? playstyles[3];
  const count=playstyleCounts(games,style);
  const list=findStyleGames(games,style,status,search);
  const pending=games.filter(g=>newIds.includes(g.id) && playstyles.every(s=>styleMembership(g.id,s.id)==="unknown"));
  return <section id="custom-playstyles" aria-labelledby="custom-title" className="min-w-0 scroll-mt-24 rounded-lg border border-grid-line bg-parchment-light p-4 sm:p-6">
    <h2 id="custom-title" className="text-xl font-bold">依自訂玩法找桌遊</h2>
    <p className="mt-1 text-sm">選一種玩法，直接看館藏裡哪些遊戲符合。這是查核結果，不是喜好排名。</p>
    {pending.length>0 && <details className="mt-3 text-sm">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold">新入庫玩法待核對：{pending.length} 款</summary>
      <ul className="list-inside list-disc">{pending.map(g=><li key={g.id} className="break-words">{g.title}{g.tags===null?"（BGG 標籤尚未取得）":""}</li>)}</ul>
    </details>}
    <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-3">
      <label className="min-w-0 text-sm font-medium">玩法<select aria-label="玩法" className={control+" mt-1 block w-full"} value={style} onChange={e=>{setStyle(e.target.value as Playstyle);setLimit(PAGE_SIZE);}}>
        {playstyles.map(s=><option key={s.id} value={s.id}>{s.label}（{playstyleCounts(games,s.id).yes}）</option>)}
      </select></label>
      <label className="min-w-0 text-sm font-medium">查核結果<select aria-label="查核結果" className={control+" mt-1 block w-full"} value={status} onChange={e=>{setStatus(e.target.value as Membership);setLimit(PAGE_SIZE);}}>
        <option value="yes">符合</option><option value="no">已確認不符合</option><option value="unknown">尚未確認</option>
      </select></label>
      <label className="min-w-0 text-sm font-medium">搜尋玩法清單<input className={control+" mt-1 block w-full"} type="search" aria-label="搜尋玩法清單" placeholder="中文或英文遊戲名" value={search} onChange={e=>{setSearch(e.target.value);setLimit(PAGE_SIZE);}} /></label>
    </div>
    <div className="mt-4 border-y border-grid-line py-3" aria-live="polite" data-testid="playstyle-coverage">
      <p className="font-semibold tabular-nums">{count.yes} 款符合 · 已核對 {count.yes+count.no}／{games.length} 款 · {count.unknown} 款尚未確認</p>
      <p className="mt-1 text-sm">{active.rule} 尚未確認不等於不符合。</p>
    </div>
    <p className="my-2 text-sm" aria-live="polite">顯示 {Math.min(list.length,limit)}／{list.length} 款{search.trim()?"搜尋結果":""}</p>
    {list.length===0 && <p className="py-2 text-sm">這個條件下沒有遊戲。可改查核結果或清除搜尋。</p>}
    <ul data-testid="playstyle-results" className="divide-y divide-grid-line">
      {list.slice(0,limit).map(g=>{
        const evidence=getStyleAudit(g.id);
        return <li key={g.id} className="min-w-0 break-words py-2">
          {!evidence?.note || !evidence.sources.length ? <p className="py-1">{g.title}{g.title!==g.english && <span lang="en" className="ml-2 text-sm">{g.english}</span>}</p> :
            <details>
              <summary className="min-h-11 cursor-pointer py-3 font-medium">{g.title}{g.title!==g.english && <span lang="en" className="ml-2 text-sm font-normal">{g.english}</span>}</summary>
              <p className="mb-2 text-sm">{evidence.note}</p>
              <div className="flex flex-wrap gap-x-4 text-sm">{evidence.sources.map((url,i)=><a key={url} href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center underline">查核來源 {i+1}</a>)}</div>
            </details>}
        </li>;
      })}
    </ul>
    <div className="mt-4 flex flex-wrap gap-3">
      {list.length>limit && <button className={control} type="button" onClick={()=>setLimit(limit+PAGE_SIZE)}>再顯示 {Math.min(PAGE_SIZE,list.length-limit)} 款</button>}
      <a className="inline-flex min-h-11 items-center px-1 text-sm underline" href="#rating-preference" onClick={()=>onCompare(active.label)}>用「{active.label}」比較已評遊戲</a>
    </div>
  </section>;
}
