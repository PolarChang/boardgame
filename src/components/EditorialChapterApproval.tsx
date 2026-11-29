"use client";

import { useEffect, useRef, useState } from "react";
import type { EditorialDocument } from "@/lib/editorial";
import EditorialBlockCard from "./EditorialBlockCard";
import EditorialSources from "./EditorialSources";

type Chapter = { id: string; title: string; block_ids: string[]; approved: number; note: string; reviewed_at: string | null };

export default function EditorialChapterApproval({ gameId, version, document, password, onComplete }: {
  gameId: string; version: string; document: EditorialDocument; password: string; onComplete: (complete: boolean) => void;
}) {
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [selected, setSelected] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const base = `/api/rules/knowledge/games/${encodeURIComponent(gameId)}/editorial`;
  useEffect(() => {
    const controller = new AbortController();
    setError(""); setChapters([]); setSelected("");
    onComplete(false);
    fetch(`${base}/review/${version}`, { signal: controller.signal, cache: "no-store", headers: { "X-Knowledge-Admin": password } })
      .then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error || "無法載入章節審核"); return data; })
      .then(data => { if (!controller.signal.aborted) { setChapters(data.chapters); onComplete(data.chapters.length > 0 && data.chapters.every((chapter: Chapter) => chapter.approved)); } })
      .catch(cause => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "無法載入章節審核"); });
    return () => controller.abort();
  }, [base, version, password, onComplete, attempt]);
  const chapter = chapters.find(item => item.id === selected);
  const blocks = document.blocks.filter(block => chapter?.block_ids.includes(block.id));
  async function review(approved: boolean) {
    if (!chapter || busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`${base}/review`, { method: "POST", headers: { "Content-Type": "application/json", "X-Knowledge-Admin": password }, body: JSON.stringify({ version, chapter: chapter.id, approved, note }) });
      const data = await response.json();
      if (!mounted.current) return;
      if (!response.ok) throw new Error(data.error || "審核未儲存，請重試");
      setChapters(data.chapters);
      onComplete(data.chapters.length > 0 && data.chapters.every((item: Chapter) => item.approved));
    } catch (cause) { if (mounted.current) setError(cause instanceof Error ? cause.message : "審核未儲存，請重試"); }
    finally { if (mounted.current) setBusy(false); }
  }
  return <section className="knowledge-panel my-5 rounded-lg p-5" aria-label="逐章審核">
    <h2 className="text-xl font-semibold">逐章審核</h2>
    <p className="my-3 text-sm leading-7">{chapters.filter(item => item.approved).length}／{chapters.length} 章通過，全部通過後才可整份發布。</p>
    {error && <div><p role="alert">{error}</p><button className="btn-euro my-3 px-4" onClick={() => setAttempt(value => value + 1)} disabled={busy}>重新載入章節</button></div>}
    {!chapters.length && !error && <p role="status">正在載入章節…</p>}
    <ul className="divide-y divide-grid-line">{chapters.map(item => <li key={item.id}>
      <button className="flex min-h-11 w-full items-center justify-between gap-4 py-3 text-left" disabled={busy} onClick={() => { setSelected(item.id); setNote(item.note); }} aria-pressed={selected === item.id}><span>{item.title}</span><span className="shrink-0 text-sm">{item.approved ? "已通過" : "待審"}</span></button>
    </li>)}</ul>
    {chapter && <div className="mt-5">
      <h3 className="text-lg font-semibold">審核「{chapter.title}」</h3>
      <div className="mt-4 grid min-w-0 gap-5 lg:grid-cols-2">
        <div className="min-w-0 space-y-4" aria-label="待審內容">{blocks.map(block => <EditorialBlockCard key={block.id} block={block} />)}</div>
        <aside className="min-w-0" aria-label="原規則對照">{blocks.filter(block => block.fields.來源 || block.kind === "來源").map(block => <div key={block.id}>
          {block.fields.原文 && <blockquote className="whitespace-pre-wrap break-words border-l-4 border-brass p-4 leading-8">{block.fields.原文}</blockquote>}
          <EditorialSources document={document} block={block.kind === "來源" ? { ...block, fields: { ...block.fields, 來源: block.id } } : block} />
        </div>)}{!blocks.some(block => block.fields.來源 || block.kind === "來源") && <p className="leading-7">本章尚未提供對應來源，請先補齊來源再核對。</p>}</aside>
      </div>
      <label className="mt-5 block text-sm">審查意見<textarea className="input-euro mt-2 block min-h-24 w-full rounded-lg p-3" value={note} onChange={event => setNote(event.target.value)} maxLength={2000} disabled={busy} /></label>
      <div className="mt-3 flex flex-wrap gap-3"><button className="btn-euro-primary rounded-lg px-4" disabled={busy} onClick={() => void review(true)}>確認本章通過</button><button className="btn-euro rounded-lg px-4" disabled={busy} onClick={() => void review(false)}>標記需要修改</button></div>
      {chapter.reviewed_at && <p role="status" className="mt-3 text-sm">審核已儲存 · {new Date(chapter.reviewed_at).toLocaleString("zh-TW")}</p>}
    </div>}
  </section>;
}
