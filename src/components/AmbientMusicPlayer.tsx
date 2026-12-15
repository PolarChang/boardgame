"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, Music, Pause, Play, Volume2, VolumeX } from "lucide-react";
import {
  AMBIENT_PAUSE_EVENT,
  AMBIENT_STORAGE_KEYS,
  AMBIENT_TRACKS,
  MedievalAmbientEngine,
  clampVolume,
  getAmbientTrackById,
} from "@/lib/ambient-audio";

export default function AmbientMusicPlayer() {
  const engineRef = useRef<MedievalAmbientEngine | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [playing, setPlaying] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [trackId, setTrackId] = useState<string>(AMBIENT_TRACKS[0].id);
  const [volume, setVolume] = useState<number>(0.35);
  const [unsupported, setUnsupported] = useState(false);

  const currentTrack = getAmbientTrackById(trackId);

  // Restore saved volume & track preference (never auto-play)
  useEffect(() => {
    try {
      const savedVol = localStorage.getItem(AMBIENT_STORAGE_KEYS.volume);
      if (savedVol !== null) {
        setVolume(clampVolume(Number(savedVol)));
      }
      const savedTrack = localStorage.getItem(AMBIENT_STORAGE_KEYS.trackId);
      if (savedTrack) {
        setTrackId(getAmbientTrackById(savedTrack).id);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const stopPlayback = useCallback(() => {
    engineRef.current?.stop();
    setPlaying(false);
  }, []);

  // Pause automatically when Spotify recommendation is opened/expanded
  useEffect(() => {
    const onExternalPause = () => stopPlayback();
    window.addEventListener(AMBIENT_PAUSE_EVENT, onExternalPause);
    return () => {
      window.removeEventListener(AMBIENT_PAUSE_EVENT, onExternalPause);
    };
  }, [stopPlayback]);

  // Cleanup audio engine only on full layout unmount
  useEffect(() => {
    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  // Close popover on outside click or Escape
  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const togglePlay = () => {
    if (playing) {
      stopPlayback();
      return;
    }
    if (!engineRef.current) {
      engineRef.current = new MedievalAmbientEngine();
    }
    const ok = engineRef.current.start(currentTrack, volume);
    if (!ok) {
      setUnsupported(true);
      setPlaying(false);
      return;
    }
    setUnsupported(false);
    setPlaying(true);
  };

  const handleVolumeChange = (nextVolume: number) => {
    const clamped = clampVolume(nextVolume);
    setVolume(clamped);
    engineRef.current?.setVolume(clamped);
    try {
      localStorage.setItem(AMBIENT_STORAGE_KEYS.volume, String(clamped));
    } catch {}
  };

  const handleTrackSelect = (nextTrackId: string) => {
    const nextTrack = getAmbientTrackById(nextTrackId);
    setTrackId(nextTrack.id);
    try {
      localStorage.setItem(AMBIENT_STORAGE_KEYS.trackId, nextTrack.id);
    } catch {}
    if (playing) {
      engineRef.current?.switchTrack(nextTrack);
    }
  };

  return (
    <div ref={containerRef} className="relative flex items-center">
      <div className="inline-flex min-h-11 items-center overflow-hidden rounded-lg border border-grid-line bg-parchment/60 transition-colors hover:border-brass">
        <button
          type="button"
          onClick={togglePlay}
          aria-pressed={playing}
          aria-label={playing ? "暫停歐式背景音樂" : "播放歐式專注背景音樂"}
          title={playing ? `播放中：${currentTrack.label}` : "開啟歐式中古專注背景音樂"}
          className={`inline-flex min-h-11 items-center gap-1.5 px-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brass sm:px-2.5 ${
            playing
              ? "bg-brass/15 text-ink"
              : "text-ink-light hover:bg-brass/10 hover:text-ink"
          }`}
        >
          {playing ? (
            <Volume2 size={16} className="text-brass" aria-hidden="true" />
          ) : (
            <Music size={16} aria-hidden="true" />
          )}
          <span className="hidden md:inline">{playing ? "播放中" : "專注音樂"}</span>
        </button>
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-controls="ambient-music-panel"
          aria-label="背景音樂設定"
          className="inline-flex min-h-11 items-center border-l border-grid-line px-1.5 text-ink-muted transition-colors hover:bg-brass/10 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brass sm:px-2"
        >
          <ChevronDown
            size={14}
            aria-hidden="true"
            className={`transition-transform ${menuOpen ? "rotate-180" : ""}`}
          />
        </button>
      </div>

      {menuOpen && (
        <div
          id="ambient-music-panel"
          role="region"
          aria-label="歐式中古背景音樂控制面板"
          className="card-euro absolute right-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-lg border border-grid-line bg-parchment-light p-4 shadow-euro-lg"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-heading text-xs font-bold tracking-wider text-ink">
                歐式中古專注配樂
              </p>
              <p className="text-[11px] text-ink-muted">
                {playing ? `播放中 · ${currentTrack.label}` : "已暫停（預設不自動播放）"}
              </p>
            </div>
            <button
              type="button"
              onClick={togglePlay}
              className="btn-euro-primary inline-flex min-h-9 items-center gap-1 rounded-md px-3 text-xs"
            >
              {playing ? (
                <>
                  <Pause size={13} aria-hidden="true" />
                  暫停
                </>
              ) : (
                <>
                  <Play size={13} aria-hidden="true" />
                  播放
                </>
              )}
            </button>
          </div>

          {unsupported && (
            <p role="alert" className="mt-2 text-xs text-wax-red">
              此瀏覽器環境不支援 Web Audio 播放。
            </p>
          )}

          {/* Track selection */}
          <div className="mt-3">
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-light">
              氛圍曲目
            </p>
            <div className="flex flex-col gap-1.5">
              {AMBIENT_TRACKS.map((track) => {
                const active = track.id === currentTrack.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleTrackSelect(track.id)}
                    className={`flex flex-col items-start rounded-md border px-2.5 py-2 text-left transition-colors ${
                      active
                        ? "border-brass bg-brass/10 text-ink"
                        : "border-grid-line bg-parchment/50 text-ink-light hover:border-brass/60 hover:text-ink"
                    }`}
                  >
                    <span className="text-xs font-semibold">{track.label}</span>
                    <span className="text-[11px] text-ink-muted">{track.subtitle}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Volume control */}
          <div className="mt-3">
            <label className="flex items-center justify-between text-[11px] font-semibold text-ink-light">
              <span className="inline-flex items-center gap-1">
                {volume === 0 ? (
                  <VolumeX size={13} aria-hidden="true" />
                ) : (
                  <Volume2 size={13} aria-hidden="true" />
                )}
                音量
              </span>
              <span>{Math.round(volume * 100)}%</span>
            </label>
            <input
              type="range"
              aria-label="背景音樂音量"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => handleVolumeChange(Number(e.target.value))}
              className="mt-1.5 w-full accent-euro-blue"
            />
          </div>
        </div>
      )}
    </div>
  );
}
