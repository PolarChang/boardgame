"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { PenLine } from "lucide-react";
import { saveReadingNote } from "@/lib/reading-notes";

export default function ReadingNoteEditor({
  gameId,
  gameName,
  version,
  displayVersion,
}: {
  gameId: string;
  gameName: string;
  version: string;
  displayVersion?: string;
}) {
  const draftKey = "reading-note-draft:" + JSON.stringify([gameId, version]);
  const [text, setText] = useState("");
  const [saved, setSaved] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    try {
      setText(sessionStorage.getItem(draftKey) || "");
    } catch {}
  }, [draftKey]);

  function change(value: string) {
    setText(value);
    setSaved("");
    setFailed(false);
    try {
      sessionStorage.setItem(draftKey, value);
    } catch {}
  }

  function save() {
    try {
      const id = crypto.randomUUID();
      saveReadingNote(localStorage, {
        id,
        gameId,
        gameName,
        version,
        text,
        savedAt: Date.now(),
      });
      change("");
      setSaved(id);
    } catch {
      setFailed(true);
    }
  }

  return (
    <details
      id="reading-notes"
      className="knowledge-chapter-item my-6 scroll-mt-24"
    >
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 py-3 text-base font-semibold text-ink">
        <span className="flex items-center gap-2.5">
          <PenLine size={16} aria-hidden="true" className="text-brass" />
          <span>寫閱讀筆記</span>
        </span>
        <span className="knowledge-stat-pill text-xs">本機備忘</span>
      </summary>
      <div className="space-y-3 border-t border-grid-line/70 py-4">
        <label className="block text-sm font-medium text-ink">
          我的筆記
          <textarea
            rows={4}
            placeholder="記下這場開桌的教學重點、家規或容易忘記的細節…"
            className="input-euro mt-2 block w-full rounded-lg p-3 text-base leading-7"
            value={text}
            onChange={(e) => change(e.target.value)}
          />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-ink-light">
            保存於本機 · {gameName}{displayVersion ? ` · ${displayVersion}` : ""}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="btn-euro-primary min-h-11 rounded-lg px-4 text-sm"
              disabled={!text.trim()}
              onClick={save}
            >
              保存筆記
            </button>
            {saved && (
              <Link
                className="knowledge-link inline-flex min-h-11 items-center text-sm font-medium underline"
                href={`/knowledge/records#note-${saved}`}
              >
                已保存 · 查看筆記
              </Link>
            )}
          </div>
        </div>
        {failed && (
          <p
            role="alert"
            className="rounded-lg border border-wax-red/40 bg-wax-red/10 px-3 py-2 text-sm text-wax-red"
          >
            保存失敗，請確認瀏覽器允許本機儲存後重試。
          </p>
        )}
      </div>
    </details>
  );
}
