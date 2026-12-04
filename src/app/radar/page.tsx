import Link from "next/link";
import { clock, expo, games } from "@/lib/overseas-radar";

export default function Radar() {
  return <main className="mx-auto max-w-3xl space-y-6 px-5 py-8">
    <h1 className="font-heading text-3xl font-bold">海外桌遊雷達</h1>
    <a className="underline" href={expo}>影片來源 · The Dice Tower 展後回顧 ↗</a>
    <section className="rounded-lg border border-grid-line p-5"><h2 className="text-xl font-bold">60 秒快讀</h2>
      <p>想看展場熱度，可從 Queen Alice 的排隊與 Timespan 的關注度開始。想聽玩法，直接跳到 Dice Arcana。</p>
      <details><summary className="cursor-pointer py-2">展開影片分段</summary>{games.map(g => <p key={g.name}><a className="underline" href={expo+"&t="+g.at+"s"}>{clock(g.at)} · {g.name}</a></p>)}</details>
    </section>
    {games.map(g => <article key={g.name} className="space-y-2 border-b border-grid-line pb-4">
      <p>{g.kind} · <a className="underline" href={expo+"&t="+g.at+"s"}>{clock(g.at)}</a></p>
      <h2 className="font-heading text-2xl">{g.name}</h2><p>{g.summary}</p>
      <Link className="inline-block py-2 font-bold underline" href={"/deep-dive?game="+encodeURIComponent(g.name)+"&at="+g.at}>深挖這款 · {g.name}</Link>
    </article>)}
    <Link href="/deep-dive" className="underline">直接選擇遊戲深挖</Link>
  </main>;
}
