"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import RadarFreeParser from "@/components/RadarFreeParser";
import { getCollectionAdmin } from "@/lib/collection-admin";
import { claims, clock, excerpts, games, source } from "@/lib/overseas-radar";

type Item = { game: string; kind: string; body: string; url: string; id: string };
const storage = "boardgame.overseas.private.v1";
const field = "block w-full rounded border border-grid-line bg-parchment-light p-3";
const button = "min-h-11 rounded border border-grid-line px-3 py-2 font-medium";
const kinds = ["公開來源書籤", "私人筆記", "LINE 摘要", "買／試／觀望", "字幕摘記"];
const read = (): Item[] => {
  const rows: unknown = JSON.parse(localStorage.getItem(storage) || "[]");
  if (!Array.isArray(rows) || rows.some(r => !r || !["game","kind","body","url","id"].every(k => typeof r[k] === "string"))) throw Error("本機資料無法讀取。");
  return rows;
};

export default function Workspace({ initial, fromRadar }: {initial: string; fromRadar: boolean}) {
  const [selection, setGame] = useState(initial);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState(kinds[0]);
  const [url, setUrl] = useState("");
  const [original, setOriginal] = useState("");
  const [body, setBody] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState("");
  const [report, setReport] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    let adminCheckVersion = 0;
    function syncAdmin() {
      const version = ++adminCheckVersion;
      void getCollectionAdmin()
        .then(active => { if (version === adminCheckVersion) setIsAdmin(active); })
        .catch(() => { if (version === adminCheckVersion) setIsAdmin(false); });
    }
    function onVisibility() {
      if (document.visibilityState === "visible") syncAdmin();
    }
    syncAdmin();
    window.addEventListener("focus", syncAdmin);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      adminCheckVersion++;
      window.removeEventListener("focus", syncAdmin);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
  useEffect(() => {
    if (!isAdmin) {
      setItems([]);
      setGame(initial);
      setQuery("");
      clearDraft();
      setMessage("");
      setReport(false);
      return;
    }
    function refresh() { try { setItems(read()); } catch { setMessage("本機儲存無法讀取，公開範例仍可使用。"); } }
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [isAdmin, initial]);
  const game = isAdmin || games.some(g => g.name === selection) ? selection : initial;
  const names = [...new Set([...games.map(g => g.name), ...(isAdmin ? items.map(i => i.game) : []), game])];
  const matches = names.filter(name => name.toLowerCase().includes(query.trim().toLowerCase()));
  const evidence = claims(game);
  const local = isAdmin ? items.filter(i => i.game === game) : [];
  const linked = kind === kinds[0];
  const publicUrls = [...new Set(evidence.flatMap(c => c.links).concat(local.filter(i => i.kind === kinds[0]).map(i => i.url)))];
  const grouped = new Map<string, string[]>();
  for (const link of publicUrls) {
    const id = source(link).key;
    grouped.set(id, [...(grouped.get(id) ?? []), link]);
  }
  const text = [game, ...evidence.map(c => [c.title,c.text,...c.links].join("\n")), "來源索引", ...publicUrls].join("\n\n");
  function clearDraft() { setBody(""); setUrl(""); setOriginal(""); setPreview(""); }
  function select(name: string) { setGame(name); clearDraft(); setMessage(""); setReport(false); }
  function change(transform: (prev: Item[]) => Item[]) {
    const next = transform(read());
    localStorage.setItem(storage, JSON.stringify(next)); setItems(next);
  }
  function save() {
    try {
      const normalized = linked ? source(original.trim() || url) : null;
      if (linked) {
        const posted = source(url);
        if (posted.key.startsWith("video:") && !original.trim()) throw Error("BGG 影片轉貼請補原始影片，以便合併同一觀點。");
        if (original.trim() && !normalized?.key.startsWith("yt:")) throw Error("原始影片需為 YouTube 連結。");
        if (publicUrls.includes(normalized!.url)) throw Error("已有相同來源與時間點。");
      }
      const note = kind === "字幕摘記" ? excerpts(body) : body.trim();
      if (!linked && !note) throw Error("請輸入內容，字幕需包含時間戳。");
      const row = { id: crypto.randomUUID(), game, kind, url: normalized?.url || "", body: linked ? "" : note };
      change(prev => {
        if (linked && prev.some(i => i.game === game && i.url === row.url)) throw Error("已有相同來源與時間點。");
        return [...prev,row];
      });
      setMessage(normalized && grouped.has(normalized.key) ? "已在同一來源追加時間點。" : "已儲存在此瀏覽器。"); clearDraft();
    } catch (e) { setMessage(e instanceof Error && !(e instanceof TypeError) ? e.message : "請確認網址或本機儲存權限。"); }
  }
  function remove(id?: string) {
    try { change(prev => prev.filter(i => id ? i.id !== id : false)); clearDraft(); setMessage("已刪除。"); }
    catch { setMessage("刪除失敗，請檢查本機儲存權限。"); }
  }
  function importFreeDraft(draftText: string, canonicalUrl: string) {
    try {
      const note = excerpts(draftText);
      if (!note) throw Error("草稿未包含有效時間戳。");
      const normalized = source(canonicalUrl);
      change(prev => {
        const next = [...prev, { id: crypto.randomUUID(), game, kind: "字幕摘記", url: "", body: note }];
        if (!publicUrls.includes(normalized.url) && !prev.some(i => i.game === game && i.url === normalized.url)) {
          next.push({ id: crypto.randomUUID(), game, kind: kinds[0], url: normalized.url, body: "" });
        }
        return next;
      });
      setMessage("已將草稿存成本機字幕摘記（未自動公開，玩法仍待人工核對）。");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "無法儲存草稿。");
    }
  }
  return <main className="mx-auto max-w-3xl space-y-6 px-5 py-8">
    <Link href="/radar" className="underline">海外桌遊雷達</Link>
    <h1 className="font-heading text-3xl font-bold">特定遊戲深挖</h1>
    <label className="block">搜尋遊戲<input className={field} value={query} onChange={e => setQuery(e.target.value)} /></label>
    <div className="flex flex-wrap gap-2">{matches.map(name => <button key={name} className={button} aria-pressed={name === game} onClick={() => select(name)}>{name}</button>)}
    {isAdmin && query.trim() && !names.some(name => name.toLowerCase() === query.trim().toLowerCase()) && <button className={button} onClick={() => select(query.trim())}>建立本機深挖 · {query.trim()}</button>}</div>
    {!isAdmin && !matches.length && <p role="status">沒有符合的公開報告。</p>}
    <h2 className="font-heading text-3xl">{game}</h2>
    {fromRadar && game === initial && <p>已帶入展後影片與此遊戲的時間點。</p>}
    {evidence.map(c => <section key={c.title} className="space-y-2 border-b border-grid-line pb-4"><h3 className="font-bold">{c.title}</h3><p>{c.text}</p>
      {c.links.map(link => <a className="mr-3 inline-block py-1 underline" key={link} href={link}>{link.includes("boardgamegeek") ? "BGG 遊戲頁" : "影片 "+clock(source(link).at)}</a>)}</section>)}
    <section><h3 className="font-bold">待確認</h3><p>{game === "Timespan" ? "試玩時，並行行動會讓自己的團更投入嗎？" : "尚缺可核對的規則、評測與適團證據。"}</p></section>
    <details><summary>來源索引（{grouped.size} 個獨立來源）</summary>{Array.from(grouped, ([id, links]) => <p key={id} className="break-words">{id} {links.map(l => <a className="mr-2 underline" key={l} href={l}>開啟{source(l).at ? " "+clock(source(l).at) : "來源"}</a>)}</p>)}</details>
    {isAdmin && <RadarFreeParser onImportDraft={importFreeDraft} />}
    {isAdmin && <section className="space-y-3 rounded-lg border border-grid-line p-4">
      <h3 className="text-xl font-bold">我的資料</h3><p>只存在此瀏覽器，不跨裝置。公開輸出只含公開範例與來源書籤。</p>
      <label className="block">新增類別<select className={field} value={kind} onChange={e => { setKind(e.target.value); clearDraft(); setMessage(""); }}>{kinds.map(k => <option key={k}>{k}</option>)}</select></label>
      {linked ? <><label className="block">BGG 或影片網址<input type="url" className={field} value={url} onChange={e => setUrl(e.target.value)} /></label>
      <label className="block">轉貼對應的原始影片（BGG 影片轉貼必填）<input className={field} type="url" value={original} onChange={e => setOriginal(e.target.value)} /></label></> :
      <><label className="block">{kind}內容<textarea rows={4} className={field} value={body} onChange={e => {setBody(e.target.value); setPreview("");}} /></label>
      {kind === "字幕摘記" && <label className="block">選擇有權使用的 SRT、VTT 或帶時間戳文字<input className={field} type="file" accept=".srt,.vtt,.txt" onChange={async e => {
        const f = e.target.files?.[0]; if (!f) return;
        if (f.size > 1000000) { setMessage("檔案請小於 1 MB。"); return; }
        try { setBody(await f.text()); setPreview(""); } catch { setMessage("無法讀取檔案。"); }
      }} /></label>}</>}
      <div className="flex gap-2"><button className={button} onClick={() => setPreview(linked ? original || url : kind === "字幕摘記" ? excerpts(body) : body)}>預覽</button>
      <button className={button} onClick={save}>儲存</button></div>
      {preview && <pre className="whitespace-pre-wrap break-words">{preview}</pre>}
      <p role="status">{message}</p>
      {local.map(i => <details key={i.id}><summary>{i.kind} · {i.url || "使用者筆記"}</summary><p className="whitespace-pre-wrap break-words">{i.body || i.url}</p><button className={button} onClick={() => remove(i.id)}>刪除此筆</button></details>)}
      {items.length > 0 && <button className={button} onClick={() => { if (confirm("清除所有遊戲在此瀏覽器的書籤與私人筆記？")) remove(); }}>清除所有本機資料</button>}
    </section>}
    {isAdmin && <details><summary>本機模型與手動整理</summary><p>本頁採手動整理，不呼叫模型或付費服務。已安裝本機模型的編輯者，可執行 scripts/radar-edit.py，將結果匯入「字幕摘記」。模型未啟動時仍可直接貼入內容。</p></details>}
    <button className={button} onClick={() => setReport(!report)}>預覽公開報告</button>
    {report && <section><pre className="whitespace-pre-wrap break-words">{text}</pre><button className={button} onClick={() => {
      const href = URL.createObjectURL(new Blob([text], {type:"text/plain;charset=utf-8"}));
      const a = document.createElement("a"); a.href = href; a.download = game+"-公開報告.txt"; a.click(); setTimeout(() => URL.revokeObjectURL(href), 1000);
    }}>下載公開報告</button></section>}
    {!isAdmin && (
      <section className="space-y-2">
        <h2 className="font-heading text-xl font-bold">想玩清單（Wantlist）</h2>
        <p>想玩清單只儲存在目前的瀏覽器，不會上傳，也不會跨裝置同步。換裝置或換瀏覽器就看不到原本的清單。</p>
        <p>管理者可回<Link href="/" className="underline">收藏首頁</Link>登入後使用。</p>
      </section>
    )}
  </main>;
}
