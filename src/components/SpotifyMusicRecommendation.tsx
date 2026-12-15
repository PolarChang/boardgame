"use client";

import { useState } from "react";
import { ExternalLink, Headphones, Music2, Search } from "lucide-react";
import { requestAmbientPause } from "@/lib/ambient-audio";
import {
  buildSpotifyRecommendation,
  type GameMusicContext,
} from "@/lib/spotify-music";

interface SpotifyMusicRecommendationProps {
  game: GameMusicContext;
  compact?: boolean;
}

export default function SpotifyMusicRecommendation({
  game,
  compact = false,
}: SpotifyMusicRecommendationProps) {
  const [showPreview, setShowPreview] = useState(false);
  const rec = buildSpotifyRecommendation(game);

  if (compact) {
    return (
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-grid-line/70 pt-2 text-[11px]">
        <span className="inline-flex items-center gap-1 text-ink-muted">
          <Headphones size={12} className="text-brass" aria-hidden="true" />
          <span>{rec.mood.label}</span>
        </span>
        <a
          href={rec.playlistUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => requestAmbientPause()}
          className="inline-flex items-center gap-1 font-semibold text-euro-blue hover:underline"
        >
          <span>Spotify 配樂</span>
          <ExternalLink size={11} aria-hidden="true" />
        </a>
      </div>
    );
  }

  return (
    <section
      aria-label="Spotify 配樂推薦"
      className="mt-4 rounded-lg border border-grid-line bg-parchment/70 p-3.5 text-left"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 font-heading text-xs font-bold tracking-wide text-ink">
            <Headphones size={14} className="text-brass shrink-0" aria-hidden="true" />
            <span>推薦配樂 · {rec.mood.label}</span>
          </p>
          <p className="mt-1 text-xs text-ink-muted">{rec.mood.description}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <a
          href={rec.playlistUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => requestAmbientPause()}
          className="btn-euro-primary inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold"
        >
          <Music2 size={14} aria-hidden="true" />
          <span>在 Spotify App 開啟推薦歌單</span>
          <ExternalLink size={12} aria-hidden="true" />
        </a>

        <a
          href={rec.searchUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => requestAmbientPause()}
          className="btn-euro inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 py-2 text-xs text-ink dark:text-[#e5e8ef]"
        >
          <Search size={13} aria-hidden="true" />
          <span>{rec.searchLabel}</span>
        </a>

        <button
          type="button"
          aria-expanded={showPreview}
          onClick={() => {
            const next = !showPreview;
            setShowPreview(next);
            if (next) requestAmbientPause();
          }}
          className="inline-flex min-h-10 items-center rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-light underline underline-offset-2 hover:text-ink"
        >
          {showPreview ? "收合網頁預覽" : "展開網頁預覽（30秒試聽）"}
        </button>
      </div>

      {showPreview && (
        <div className="mt-3 overflow-hidden rounded-lg border border-grid-line">
          <iframe
            title={`Spotify 推薦歌單：${rec.mood.playlistTitle}`}
            src={rec.embedUrl}
            width="100%"
            height="152"
            loading="lazy"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            className="block w-full border-0"
          />
        </div>
      )}
    </section>
  );
}
