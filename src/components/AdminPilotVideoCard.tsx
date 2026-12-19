"use client";

import { useEffect, useState } from "react";
import { Play, RotateCcw, Video } from "lucide-react";

const PILOT_GAME_ID = "bgg-281442";

type PlayerState = "idle" | "playing" | "error";

export default function AdminPilotVideoCard({ gameId }: { gameId: string }) {
  const [visible, setVisible] = useState(false);
  const [playerState, setPlayerState] = useState<PlayerState>("idle");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (gameId !== PILOT_GAME_ID) {
      setVisible(false);
      return;
    }

    const controller = new AbortController();

    async function checkAvailability() {
      try {
        const sessionRes = await fetch("/api/collection/session", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!sessionRes.ok) return;
        const sessionData = (await sessionRes.json()) as { authenticated?: unknown };
        if (sessionData.authenticated !== true) return;

        const statusRes = await fetch(
          `/api/rules/knowledge/games/${encodeURIComponent(gameId)}/video/status`,
          { cache: "no-store", signal: controller.signal }
        );
        if (!statusRes.ok) return;
        const statusData = (await statusRes.json()) as { available?: unknown };
        if (!controller.signal.aborted && statusData.available === true) {
          setVisible(true);
        }
      } catch {
        // Keep the public rules page unaffected if session or status check fails.
      }
    }

    void checkAvailability();
    return () => controller.abort();
  }, [gameId]);

  if (!visible) return null;

  const streamUrl = `/api/rules/knowledge/games/${encodeURIComponent(gameId)}/video`;

  return (
    <section
      id="admin-pilot-video"
      data-testid="admin-pilot-video-card"
      aria-labelledby="admin-pilot-video-heading"
      className="knowledge-dossier my-6 scroll-mt-24"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="knowledge-eyebrow flex items-center gap-1.5">
            <Video size={13} aria-hidden="true" />
            <span>ADMIN PREVIEW · VIDEO PILOT</span>
          </p>
          <h2
            id="admin-pilot-video-heading"
            className="mt-1 font-heading text-lg font-bold text-ink"
          >
            教學影片（管理員預覽）
          </h2>
        </div>
        <span className="knowledge-stat-pill text-xs">原頁播放 · 僅管理員可見</span>
      </div>

      {playerState === "idle" && (
        <div className="mt-4 flex flex-col items-start gap-3 rounded-lg border border-grid-line bg-parchment-light/70 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm leading-6 text-ink-light">
            點擊播放後才從伺服器串流載入測試影片，可直接拖拉進度條跳播。
          </p>
          <button
            type="button"
            data-testid="admin-pilot-video-play-btn"
            onClick={() => setPlayerState("playing")}
            className="btn-euro-primary inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold"
          >
            <Play size={16} aria-hidden="true" />
            <span>播放教學影片</span>
          </button>
        </div>
      )}

      {playerState === "playing" && (
        <div className="mt-4 overflow-hidden rounded-lg border border-grid-line bg-black">
          <video
            key={attempt}
            data-testid="admin-pilot-video-player"
            controls
            playsInline
            autoPlay
            preload="metadata"
            controlsList="nodownload"
            className="aspect-video w-full max-w-full bg-black"
            src={streamUrl}
            onError={() => setPlayerState("error")}
          />
        </div>
      )}

      {playerState === "error" && (
        <div
          role="alert"
          data-testid="admin-pilot-video-error"
          className="mt-4 flex flex-col items-start gap-3 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-900 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="font-medium">暫時無法播放，請稍後再試</p>
          <button
            type="button"
            onClick={() => {
              setAttempt((prev) => prev + 1);
              setPlayerState("playing");
            }}
            className="btn-euro inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold"
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>重新嘗試</span>
          </button>
        </div>
      )}
    </section>
  );
}
