"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {readRecentReading,readingViewNames,type RecentReading} from "@/lib/recent-reading";

export default function ResumeReading() {
  const [recent,setRecent]=useState<RecentReading | null>(null);
  useEffect(()=>{
    function restore() {
      try {setRecent(readRecentReading(sessionStorage));} catch {setRecent(null);}
    }
    restore();
    window.addEventListener("pageshow",restore);
    return ()=>window.removeEventListener("pageshow",restore);
  },[]);
  if (!recent) return null;
  const path = `/knowledge/${encodeURIComponent(recent.gameId)}/reader`;
  const href = recent.view === "rules" ? path : `${path}/${recent.view}`;
  return <section aria-label="繼續上次閱讀" className="mx-auto max-w-7xl px-6 py-4">
    <Link href={href} className="inline-flex min-h-11 flex-wrap items-center gap-x-3 underline">
      繼續上次閱讀 · {recent.title} · {readingViewNames[recent.view]}
    </Link><p className="text-sm text-ink-light">上次閱讀版本 · {recent.version}</p>
  </section>;
}
