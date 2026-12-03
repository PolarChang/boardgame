"use client";

import { useRef, useState } from "react";
import { collectionThemes, spotlightCandidates, type SpotlightItem, type SpotlightSettings } from "@/lib/collection-spotlight";
import type { NotionGame } from "@/lib/types";

const endpoint = "/api/collection/spotlight";

export default function CollectionSpotlightEditor({ games, onSave }: {
  games: NotionGame[];
  onSave: (items: SpotlightItem[]) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [settings, setSettings] = useState<SpotlightSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(endpoint, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setSettings(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "暫時無法讀取精選設定。");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!settings || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      onSave(result.items);
      setNotice("精選設定已儲存。");
      dialog.current?.close();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "暫時無法儲存精選設定。");
    } finally {
      setBusy(false);
    }
  }

  const update = (items: SpotlightItem[]) => setSettings(current => current && { ...current, items });
  const items = settings?.items ?? [];
  const orderedThemes = [
    ...items.flatMap(item => collectionThemes.filter(theme => theme.id === item.themeId)),
    ...collectionThemes.filter(theme => !items.some(item => item.themeId === theme.id)),
  ];

  return (
    <>
      <button type="button" className="collection-admin px-3 text-sm" onClick={() => {
        setSettings(null);
        dialog.current?.showModal();
        void load();
      }}>編輯精選</button>
      <p className="text-sm" role="status">{notice}</p>
      <dialog ref={dialog} aria-labelledby="spotlight-editor-title"
        className="card-euro m-auto max-h-[85dvh] w-[min(92vw,30rem)] overflow-y-auto rounded-lg p-5 backdrop:bg-black/40"
        onCancel={event => { if (busy) event.preventDefault(); }}>
        <form onSubmit={event => { event.preventDefault(); void save(); }}>
          <h2 id="spotlight-editor-title" className="text-xl font-semibold">編輯精選</h2>
          <p className="mt-2 text-sm">勾選要展示的固定主題（系統也會依館藏自動補充熱門機制、感受與作者專題）。全部取消會隱藏精選區。</p>
          {busy && <p className="mt-3 text-sm" role="status">{settings ? "處理中…" : "載入設定中…"}</p>}
          {error && <div className="mt-3">
            <p role="alert" className="text-sm text-wax-red">{error}</p>
            <button type="button" disabled={busy} className="btn-euro mt-2 min-h-11 px-3 text-sm" onClick={() => void load()}>重新載入設定</button>
          </div>}
          {settings && <fieldset disabled={busy} className="mt-4 space-y-3">
            <legend className="sr-only">輪播主題與順序</legend>
            {orderedThemes.map(theme => {
              const position = items.findIndex(item => item.themeId === theme.id);
              const selected = items[position];
              const candidates = spotlightCandidates(games, theme).sort((a, b) => (a.chineseName || a.name).localeCompare(b.chineseName || b.name, "zh-Hant"));
              return (
                <div key={theme.id} className="rounded-lg border border-grid-line p-3">
                  <label className="flex min-h-11 items-center gap-2 font-semibold">
                    <input type="checkbox" checked={!!selected} onChange={event => update(event.target.checked
                      ? [...items, { themeId: theme.id, gameId: null }]
                      : items.filter(item => item.themeId !== theme.id))} />
                    {theme.title}
                  </label>
                  {selected && <>
                    <label className="block text-sm">
                      {theme.title}封面桌遊
                      <select className="input-euro mt-1 min-h-11 w-full rounded-lg px-2" value={selected.gameId ?? ""}
                        onChange={event => update(items.map(item => item.themeId === theme.id
                          ? { ...item, gameId: event.target.value || null } : item))}>
                        <option value="">自動選擇</option>
                        {selected.gameId && !candidates.some(game => game.pageId === selected.gameId) &&
                          <option value={selected.gameId} disabled>原封面已無法使用，請重新選擇</option>}
                        {candidates.map(game => <option key={game.pageId} value={game.pageId}>{game.chineseName?.trim() || game.name}</option>)}
                      </select>
                    </label>
                    {position > 0 && <button type="button" className="btn-euro mt-2 min-h-11 px-3 text-sm"
                      onClick={() => update([...items.slice(0, position - 1), selected, items[position - 1], ...items.slice(position + 1)])}>
                      將{theme.title}往前移
                    </button>}
                  </>}
                </div>
              );
            })}
          </fieldset>}
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" disabled={busy} className="btn-euro min-h-11 rounded-lg px-3" onClick={() => dialog.current?.close()}>取消</button>
            <button type="submit" disabled={!settings || busy} className="btn-euro-primary min-h-11 rounded-lg px-3">儲存精選</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
