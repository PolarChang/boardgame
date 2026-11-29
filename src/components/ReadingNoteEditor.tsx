"use client";
import Link from "next/link";
import {useState,useEffect} from "react";
import {saveReadingNote} from "@/lib/reading-notes";

export default function ReadingNoteEditor({gameId,gameName,version}:{gameId:string;gameName:string;version:string}) {
  const draftKey="reading-note-draft:"+JSON.stringify([gameId,version]);
  const [text,setText]=useState("");
  const [saved,setSaved]=useState("");
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    try {setText(sessionStorage.getItem(draftKey) || "");} catch {}
  },[draftKey]);
  function change(value:string) {
    setText(value);setSaved("");setFailed(false);
    try {sessionStorage.setItem(draftKey,value);} catch {}
  }
  function save() {
    try {
      const id=crypto.randomUUID();
      saveReadingNote(localStorage,{id,gameId,gameName,version,text,savedAt:Date.now()});
      change("");setSaved(id);
    } catch {setFailed(true);}
  }
  return <details className="my-5 border-y border-grid-line py-2"><summary className="min-h-11 cursor-pointer py-2">寫閱讀筆記</summary>
    <label>我的筆記<textarea className="my-2 block w-full rounded border p-2" value={text} onChange={e=>change(e.target.value)}/></label>
    <p className="text-sm">保存於本機 · {gameName} · {version}</p>
    <button className="min-h-11 underline" disabled={!text.trim()} onClick={save}>保存筆記</button>
    {failed && <p role="alert">保存失敗，請確認瀏覽器允許本機儲存後重試。</p>}
    {saved && <Link className="ml-3 underline" href={`/knowledge/records#note-${saved}`}>已保存 · 查看筆記</Link>}
  </details>;
}
