"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { MeetingSummary } from "@/lib/meeting-summary";

interface PublicShowcaseEvent {
  id: string;
  title: string;
  start: string;
  area?: string;
  featuredGame?: string;
  count: number;
  capacity: number;
  fee?: number;
}

export default function CollectionMeetings({ admin }: { admin: boolean }) {
  const [result, setResult] = useState<MeetingSummary | "invite" | "failed" | null>(null);
  const [showcase, setShowcase] = useState<PublicShowcaseEvent[]>([]);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/meet?summary=1", {
      cache: "no-store", signal: controller.signal,
      headers: admin ? {"X-Boardgame-Admin-Session": "1"} : {},
    }).then(async response => {
      if (response.status === 401 && !admin) return "invite" as const;
      if (!response.ok) throw Error();
      const summary = await response.json();
      if (!Array.isArray(summary.events)) throw Error();
      return summary as MeetingSummary;
    }).then(summary => { if (!controller.signal.aborted) setResult(summary); })
      .catch(() => { if (!controller.signal.aborted) setResult("failed"); });
    return () => controller.abort();
  }, [admin, attempt]);
  useEffect(() => {
    if (result !== "invite") return;
    const controller = new AbortController();
    fetch("/api/meet?public=1", { cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (!response.ok) return [];
        const data = await response.json();
        return Array.isArray(data.events) ? (data.events.slice(0, 3) as PublicShowcaseEvent[]) : [];
      })
      .then(events => { if (!controller.signal.aborted) setShowcase(events); })
      .catch(() => { if (!controller.signal.aborted) setShowcase([]); });
    return () => controller.abort();
  }, [result]);
  const title = admin ? "團務待辦" : result && typeof result === "object" && result.kind === "registered" ? "我的近期聚會" : "近期聚會";
  return <section aria-label={title} className="mx-auto max-w-7xl border-t border-grid-line px-6 py-5">
    <h2 className="mb-2 text-lg font-semibold">{title}</h2>
    {!result ? <p>正在讀取場次…</p> : result === "invite" ? <div>
        <Link className="underline" href="/meet/index.html">使用個人邀請查看場次</Link>
        {showcase.length > 0 && (
          <ul className="mt-2 divide-y divide-grid-line">
            {showcase.map(event => (
              <li key={event.id} className="flex flex-wrap items-center gap-x-4 py-2 text-sm">
                <strong>{event.title}</strong>
                <time>{event.start.replace("T", " ")}（台灣時間）</time>
                {event.featuredGame && <span>主打：{event.featuredGame}</span>}
                <span>{event.count}/{event.capacity} 席 · NT${event.fee ?? 300}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      : result === "failed" ? <p>暫時無法讀取場次。 <button className="underline" onClick={() => {setResult(null); retry(n => n + 1);}}>重試</button></p>
      : !result.events.length ? <p>{admin ? "目前沒有近期場次。" : "目前沒有開放報名的場次。"}</p>
      : <ul className="divide-y divide-grid-line">{result.events.map(event => <li key={event.id}>
        <Link className="flex min-h-11 flex-wrap items-center gap-x-4 py-2" href={`/meet/index.html?${new URLSearchParams(admin ? {manage:"1",event:event.id} : {event:event.id})}`}>
          <strong className="underline">{event.title}</strong><time>{event.start.replace("T"," ")}（台灣時間）</time><span>{event.status}</span>
        </Link></li>)}</ul>}
  </section>;
}
