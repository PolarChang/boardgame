"use client";

import { stageEditorialUpload } from "@/lib/editorial-upload";
import { useState } from "react";
import type { EditorialDocument } from "@/lib/editorial";

type Status = { generation: number; version: string };
type Reviewed = { version: string; document: EditorialDocument | null };

export default function EditorialPublicRelease({ base }: { base: string }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [reviewed, setReviewed] = useState<Reviewed | null>(null);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<Record<string, File | undefined>>({});
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function request(path: string, body?: object) {
    const response = await fetch(base + path, {
      cache: "no-store",
      ...(body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "無法完成公開發布操作");
    return data;
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "無法完成公開發布操作");
    } finally {
      setBusy(false);
    }
  }

  function refresh() {
    return run(async () => {
      const [published, current] = await Promise.all([request("/public-release"), request("")]);
      setStatus(published);
      setReviewed(current);
      setLinks({});
      setFiles({});
      setConfirmed(false);
    });
  }

  function mutate(operation: "publish" | "withdraw") {
    if (!status) return;
    return run(async () => {
      const digests: Record<string, string> = {};
      if (operation === "publish") {
        for (const id of Object.keys(links)) {
          const file = files[id];
          if (!file || !file.size || file.size > 50_000_000) throw new Error("請選取對應的規則書 PDF（最多 50 MB）。");
          digests[id] = await stageEditorialUpload(base + "/imports", file, "");
        }
      }
      const result = await request("/public-release", {
        operation, expected_generation: status.generation,
        ...(operation === "publish" ? { version: reviewed?.version, source_links: links, source_pdfs: digests } : {}),
      });
      setStatus(result);
      setConfirmed(false);
      setNotice(operation === "publish" ? "公開站已更新。" : "已撤回公開版本。");
    });
  }

  const sources = reviewed?.document?.blocks.filter(block => block.kind === "來源" && block.fields.網址) ?? [];

  return <section className="card-euro mt-6 space-y-3 rounded-lg p-5" aria-label="公開站發布">
    <h2 className="text-xl font-semibold">公開站發布</h2>
    <button className="btn-euro min-h-11 rounded-lg px-4" disabled={busy} onClick={() => void refresh()}>讀取公開狀態</button>
    {status && <p className="text-sm">{status.version ? `公開版本 ${status.version.slice(0, 10)}` : "目前沒有公開版本。"}</p>}
    {status && !reviewed?.version && <p className="text-sm">請先完成管理端版本的審核與發布。</p>}
    {status && reviewed?.version && <fieldset className="space-y-3" disabled={busy}>
      <legend className="mb-2 text-sm">待同步的管理端版本 {reviewed.version.slice(0, 10)}</legend>
      {sources.map(source => <label className="flex items-start gap-3 text-sm" key={source.id}>
        <input className="mt-1 h-5 w-5" type="checkbox" checked={Boolean(links[source.id])}
          onChange={event => {
            const checked = event.target.checked;
            setLinks(previous => {
              const next = { ...previous };
              if (checked) next[source.id] = source.fields.網址;
              else delete next[source.id];
              return next;
            });
            setConfirmed(false);
          }} />
        <span className="min-w-0 break-all">公開原文連結 {source.fields.名稱 || source.id}<br />{source.fields.網址}</span>
      </label>)}
      {sources.filter(source => links[source.id]).map(source => <label key={source.id} className="block text-sm">
        {source.fields.名稱}的核對原件（PDF）
        <input type="file" accept="application/pdf,.pdf" onChange={event => {
          const file = event.target.files?.[0];
          setFiles(previous => ({ ...previous, [source.id]: file }));
          setConfirmed(false);
        }} />
      </label>)}
      <label className="flex items-start gap-3 text-sm"><input className="mt-1 h-5 w-5" type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />我已確認所選 PDF 是此版本的原件，其引用頁面、來源連結與核准裁圖可供訪客閱讀。</label>
      <button className="btn-euro-primary min-h-11 rounded-lg px-4 disabled:opacity-50" disabled={!confirmed || Object.keys(links).some(id => !files[id])} onClick={() => void mutate("publish")}>同步到公開站</button>
    </fieldset>}
    {status?.version && <button className="btn-euro min-h-11 rounded-lg px-4" disabled={busy} onClick={() => {
      if (window.confirm("撤回後訪客將無法閱讀此版本。確定撤回？")) void mutate("withdraw");
    }}>撤回公開版本</button>}
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
