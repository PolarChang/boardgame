"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { candidateSnapshot, comparisonFields, decisionPrefix, type ComparisonField } from "@/lib/collection-comparison";
import type { NotionGame } from "@/lib/types";

export default function GameComparison({games, remove}:{games:NotionGame[]; remove:(id:string)=>void}) {
  const [fields,setFields] = useState<ComparisonField[]>([...comparisonFields]);
  const [different,setDifferent] = useState(false);
  const [alternate,setAlternate] = useState("");
  const [chosen,choose] = useState("");
  const [reason,setReason] = useState("");
  const [saved,setSaved] = useState("");
  const [error,setError] = useState("");
  const [ready,setReady] = useState(false);
  const candidateIds = games.map(game=>game.pageId).join(",");
  const [savedFor,setSavedFor] = useState("");
  const currentSave = savedFor === candidateIds ? saved : "";
  useEffect(()=>{
    try {
      const draft = JSON.parse(sessionStorage.getItem("collection-comparison-draft.v1") || "null");
      if (draft) {
        if(typeof draft.reason === "string") setReason(draft.reason);
        if(typeof draft.chosen === "string") choose(draft.chosen);
        if(Array.isArray(draft.fields)) setFields(comparisonFields.filter(field=>draft.fields.includes(field)));
        if(typeof draft.saved === "string" && typeof draft.savedFor === "string") {setSaved(draft.saved);setSavedFor(draft.savedFor);}
      }
    } catch {}
    setReady(true);
  },[]);
  useEffect(()=>{
    if (!ready) return;
    try {sessionStorage.setItem("collection-comparison-draft.v1",JSON.stringify({reason,chosen,fields,saved,savedFor}));} catch {}
  },[ready,reason,chosen,fields,saved,savedFor]);
  const candidates = games.map(candidateSnapshot);
  const eligible = candidates.some(game=>game.id===chosen);
  const visibleFields = fields.filter(field => !different || new Set(candidates.map(game=>game.values[field])).size > 1);
  function save() {
    if (!eligible || !reason.trim() || !fields.length || currentSave) return;
    try {
      const id = crypto.randomUUID();
      localStorage.setItem(decisionPrefix+id, JSON.stringify({id,savedAt:new Date().toISOString(),selected:chosen,reason:reason.trim(),fields,games:candidates}));
      setSavedFor(candidateIds); setSaved(id); setError("");
    } catch { setError("保存失敗，請確認瀏覽器允許本機儲存後重試。"); }
  }
  const second = candidates.find(game=>game.id===alternate && game.id!==candidates[0]?.id) ?? candidates[1];
  return <section id="game-comparison" aria-label="比較候選遊戲" className="mx-auto max-w-7xl border-y border-grid-line px-6 py-5">
    <h2 className="text-xl font-semibold">比較候選遊戲</h2>
    <ul className="my-3 flex flex-wrap gap-3">{candidates.map(game=><li key={game.id}>{game.name} <button className="min-h-11 underline" onClick={()=>{remove(game.id);setSaved("");}}>移除<span className="sr-only">{game.name}</span></button></li>)}</ul>
    {games.length < 2 ? <p>再加入一款遊戲即可比較。</p> : <>
      <details><summary className="min-h-11 cursor-pointer">調整比較欄位</summary>{comparisonFields.map(field=><label key={field} className="mr-4 inline-flex min-h-11 items-center gap-1"><input type="checkbox" checked={fields.includes(field)} onChange={()=>{setSaved("");setFields(current=>comparisonFields.filter(f=>f===field ? !current.includes(f) : current.includes(f)));}}/>{field}</label>)}</details>
      <label className="inline-flex min-h-11 items-center gap-2"><input type="checkbox" checked={different} onChange={e=>setDifferent(e.target.checked)}/>只看差異</label>
      {candidates.length===3 && <label className="block md:hidden">與{candidates[0].name}對照 <select value={second.id} onChange={e=>setAlternate(e.target.value)}>{candidates.slice(1).map(game=><option key={game.id} value={game.id}>{game.name}</option>)}</select></label>}
      <table className="my-4 w-full table-fixed text-left"><caption className="text-left text-sm">數值取自收藏資料；收藏筆記由管理者撰寫。</caption><thead><tr><th scope="col">欄位</th>{candidates.map((game,i)=><th scope="col" className={i && game!==second ? "hidden md:table-cell" : ""} key={game.id}><Link className="break-words underline" href={`/games/${encodeURIComponent(game.id)}`}>{game.name}</Link></th>)}</tr></thead><tbody>{visibleFields.map(field=><tr className="border-t border-grid-line" key={field}><th scope="row" className="py-2">{field}</th>{candidates.map((game,i)=><td key={game.id} className={`break-words p-1 ${i && game!==second ? "hidden md:table-cell" : ""}`}>{game.values[field]}</td>)}</tr>)}</tbody></table>
      {!visibleFields.length && <p>{fields.length ? "所選欄位沒有差異。" : "請選擇比較欄位。"}</p>}
      <label className="my-3 block">我的選擇 <select value={eligible ? chosen : ""} onChange={e=>{choose(e.target.value);setSaved("");}}><option value="">請選擇遊戲</option>{candidates.map(game=><option key={game.id} value={game.id}>{game.name}</option>)}</select></label>
      <label className="block">選擇理由<textarea className="block w-full rounded border border-grid-line p-2" value={reason} onChange={e=>{setReason(e.target.value);setSaved("");}}/></label>
      <button className="btn-euro-primary my-3 min-h-11 rounded px-4" disabled={!eligible || !reason.trim() || !fields.length || !!currentSave} onClick={save}>保存決定</button>
      {currentSave && <Link className="ml-3 underline" href={`/knowledge/records#${saved}`}>已保存 · 查看決定</Link>}{error && <p role="alert">{error}</p>}
    </>}
  </section>;
}
