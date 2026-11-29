"use client";
import { matchesRecord } from "@/lib/reading-notes";
import Link from "next/link";
import { useEffect, useState } from "react";
import { readDecisions, outcomePrefix, type Outcome, type Decision } from "@/lib/collection-comparison";

export default function DecisionRecords({query=""}:{query?:string}) {
  const [records,setRecords] = useState<Decision[]>([]);
  const [outcomes,setOutcomes] = useState<Outcome[]>([]);
  const [notes,setNotes] = useState<Record<string,string>>({});
  const [message,setMessage] = useState("");
  const [active,setActive] = useState("");
  const [attempt,refresh] = useState(0);
  useEffect(()=>{
    function load() {
      try {
        const {decisions,results,invalid}=readDecisions(localStorage);
        setRecords(decisions.sort((a,b)=>b.savedAt.localeCompare(a.savedAt)));
        setOutcomes(results.sort((a,b)=>a.savedAt.localeCompare(b.savedAt)));
        setMessage(invalid ? "部分比較紀錄無法讀取，已保留原始資料。" : "");
      } catch { setMessage("無法讀取本機比較紀錄。"); }
    }
    const locate=()=>setActive(window.location.hash.slice(1));
    load();locate();
    window.addEventListener("storage",load);window.addEventListener("hashchange",locate);
    return ()=>{window.removeEventListener("storage",load);window.removeEventListener("hashchange",locate);};
  },[attempt]);
  function append(id:string) {
    const text=notes[id]?.trim();
    if(!text) return;
    try {
      localStorage.setItem(outcomePrefix+crypto.randomUUID(),JSON.stringify({decision:id,savedAt:new Date().toISOString(),text}));
      setNotes(current=>({...current,[id]:""}));refresh(n=>n+1);
    } catch { setMessage("結果保存失敗，請保留輸入後重試。"); }
  }
  const visible = records.filter(record=>matchesRecord(query,[record.reason,...record.games.flatMap(game=>[game.name,...Object.values(game.values)]),...outcomes.filter(outcome=>outcome.decision===record.id).map(outcome=>outcome.text)]));
  return <section id="comparison-records" className="my-8 border-t border-grid-line pt-5" aria-label="比較決定"><h2 className="text-xl font-semibold">比較決定</h2>
    {message && <p role="status">{message} <button className="underline" onClick={()=>refresh(n=>n+1)}>重新讀取</button></p>}
    {!records.length && <p>這個瀏覽器尚無比較決定。<Link href="/" className="underline">從收藏加入比較</Link></p>}
    {query && !visible.length && <p>沒有符合搜尋的決定。</p>}
    {visible.map(record=><details key={record.id} id={record.id} open={active===record.id} onToggle={e=>{if(e.currentTarget.open)setActive(record.id);else setActive(current=>current===record.id ? "" : current);}} className="border-b border-grid-line py-3">
      <summary className="min-h-11 cursor-pointer">{record.games.find(game=>game.id===record.selected)?.name} · {new Date(record.savedAt).toLocaleString("zh-TW")}</summary>
      <p className="whitespace-pre-wrap">選擇理由 · {record.reason}</p>
      {record.games.map(game=><div key={game.id} className="my-3"><h3 className="font-semibold"><Link href={`/games/${encodeURIComponent(game.id)}`} className="underline">{game.name}</Link></h3>
        <p className="text-sm">收藏資料版本 · {game.revision || "未提供"}</p>
        <dl>{record.fields.map(field=><div className="flex gap-3" key={field}><dt>{field}</dt><dd>{game.values[field]}</dd></div>)}</dl></div>)}
      <h3 className="font-semibold">後續結果</h3>
      {outcomes.filter(outcome=>outcome.decision===record.id).map((outcome,index)=><p key={index} className="whitespace-pre-wrap">{new Date(outcome.savedAt).toLocaleString("zh-TW")} · {outcome.text}</p>)}
      <label>補記結果<textarea className="block w-full border p-2" value={notes[record.id] || ""} onChange={e=>setNotes(current=>({...current,[record.id]:e.target.value}))}/></label>
      <button className="min-h-11 underline" disabled={!notes[record.id]?.trim()} onClick={()=>append(record.id)}>保存結果</button>
    </details>)}
  </section>;
}
