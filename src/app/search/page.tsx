"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { EditorialDocument } from "@/lib/editorial";
import { readKnowledgeRecords } from "@/lib/knowledge-records";
import { matchesRecord, readReadingNotes } from "@/lib/reading-notes";
import { readDecisions } from "@/lib/collection-comparison";

type Entry = {title:string; topic:string; kind:string; content:string; href:string};
type Game = {id:string; name:string; chineseName?:string; aliases?:string[]};

function localEntries(storage:Storage) {
  const answers = readKnowledgeRecords(storage);
  const notes = readReadingNotes(storage);
  const {decisions,results,invalid} = readDecisions(storage);
  const entries:Entry[] = [
    ...answers.records.map(item=>({title:item.message.question,topic:item.gameName,kind:"已保存答案",content:item.message.answer.answer,href:`/knowledge/records?id=${item.id}`})),
    ...notes.notes.map(note=>({title:note.text,topic:note.gameName,kind:"閱讀筆記",content:note.version,href:`/knowledge/records#note-${note.id}`})),
    ...decisions.map(item=>({title:item.reason,topic:item.games.map(game=>game.name).join("、"),kind:"比較決定",content:[...item.games.flatMap(game=>Object.values(game.values)),...results.filter(outcome=>outcome.decision===item.id).map(outcome=>outcome.text)].join(" "),href:`/knowledge/records#${item.id}`})),
  ];
  return {entries,invalid:Boolean(answers.invalid || notes.invalid || invalid)};
}

export default function SearchPage() {
  const [query,setQuery]=useState("");
  const [catalog,setCatalog]=useState<Entry[]>([]);
  const [personal,setPersonal]=useState<Entry[]>([]);
  const [localError,setLocalError]=useState("");
  const [problems,setProblems]=useState<string[]>([]);
  const [busy,setBusy]=useState(false);
  const [attempt,retry]=useState(0);
  const searching=Boolean(query.trim());
  useEffect(()=>{
    try {setQuery(sessionStorage.getItem("site-search-query") || "");} catch {}
  },[]);
  function search(value:string) {
    setQuery(value);
    try {sessionStorage.setItem("site-search-query",value);} catch {}
  }
  useEffect(()=>{
    if (!searching) return;
    function loadPersonal() {
      try {
        const data=localEntries(localStorage);
        setPersonal(data.entries);
        setLocalError(data.invalid ? "部分本機紀錄格式無法辨識。" : "");
      } catch {setPersonal([]);setLocalError("無法讀取本機紀錄。");}
    }
    loadPersonal();
    window.addEventListener("storage",loadPersonal);
    return ()=>window.removeEventListener("storage",loadPersonal);
  },[searching,attempt]);
  useEffect(()=>{
    if (!searching) return;
    const controller=new AbortController();
    const signal=controller.signal;
    async function read(url:string) {
      const response=await fetch(url,{signal,cache:"no-store"});
      if (!response.ok) throw Error();
      return response.json();
    }
    async function load() {
      setBusy(true);setProblems([]);setCatalog([]);
      const entries:Entry[]=[];
      const errors:string[]=[];
      await Promise.all([
        (async()=>{
          try {
            const games:{pageId:string;name:string;chineseName?:string;description?:string;comment?:string}[]=await read("/api/games");
            for(const game of games) entries.push({title:game.chineseName || game.name,topic:"收藏",kind:"遊戲",content:[game.name,game.description,game.comment].filter(Boolean).join(" "),href:`/games/${encodeURIComponent(game.pageId)}`});
          } catch {errors.push("收藏");}
        })(),
        (async()=>{
          try {
            const {games}:{games:Game[]}=await read("/api/rules/knowledge/games?public=1");
            let index=0;
            async function nextGame() {
              while(index<games.length && !signal.aborted) {
                const game=games[index++];
                const topic=game.chineseName || game.name;
                const href=`/knowledge/${encodeURIComponent(game.id)}/reader`;
                entries.push({title:topic,topic,kind:"規則書",content:[game.name,...(game.aliases ?? [])].join(" "),href});
                try {
                  const {document}:{document:EditorialDocument}=await read(`/api/rules/knowledge/games/${encodeURIComponent(game.id)}/editorial?public=1`);
                  for(const block of document.blocks) {
                    if (block.kind!=="規則" && block.kind!=="FAQ") continue;
                    entries.push({title:block.fields.標題 || block.fields.問題 || block.id,topic,kind:block.kind,content:Object.values(block.fields).join(" "),href:href+"?"+new URLSearchParams({block:block.id})});
                  }
                } catch {errors.push(topic);}
              }
            }
            await Promise.all([nextGame(),nextGame()]);
          } catch {errors.push("公開規則庫");}
        })(),
      ]);
      if (!signal.aborted) {setCatalog(entries);setProblems(errors);setBusy(false);}
    }
    void load();
    return ()=>controller.abort();
  },[searching,attempt]);
  const results=searching ? [...personal,...catalog].filter(item=>matchesRecord(query,[item.title,item.topic,item.content])).sort((a,b)=>a.topic.localeCompare(b.topic,"zh-TW") || a.title.localeCompare(b.title,"zh-TW")) : [];
  return <main className="mx-auto max-w-4xl px-5 py-8"><h1 className="text-3xl font-semibold">全站搜尋</h1>
    <label className="my-5 block">搜尋遊戲、規則內文與本機紀錄<input type="search" className="input-euro mt-2 block min-h-11 w-full rounded border p-3" value={query} onChange={e=>search(e.target.value)}/></label>
    {searching && <>
      {(localError || problems.length>0) && <div role="status">{localError} {problems.length>0 && `部分資料無法讀取：${problems.join("、")}`} <button className="min-h-11 underline" onClick={()=>retry(n=>n+1)}>重新讀取</button></div>}
      <p role="status">{busy ? "正在讀取搜尋資料…" : results.length ? `找到 ${results.length} 筆` : "已讀取的資料中沒有符合的結果。"}</p>
      <ul>{results.map(item=><li key={item.href} className="border-b border-grid-line py-3"><p className="text-sm text-ink-light">{item.kind} · {item.topic}</p><Link className="inline-block min-h-11 break-words py-2 underline" href={item.href}>{item.title}</Link></li>)}</ul>
    </>}
  </main>;
}
