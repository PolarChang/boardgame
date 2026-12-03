"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown,
  Award,
  Brain,
  ChevronLeft,
  ChevronRight,
  Compass,
  Dices,
  Feather,
  Hourglass,
  Pause,
  PenTool,
  Play,
  Sparkles,
  Users,
} from "lucide-react";
import type { NotionGame } from "@/lib/types";
import {
  buildSpotlightSlides,
  type SpotlightFilterTarget,
  type SpotlightItem,
  type SpotlightSlide,
  type SpotlightTone,
} from "@/lib/collection-spotlight";

const toneIcons: Record<SpotlightTone, typeof Dices> = {
  heavy: Brain,
  light: Feather,
  top_rated: Award,
  four: Users,
  quick: Hourglass,
  mechanic: Compass,
  feel: Sparkles,
  designer: PenTool,
};

function SpotlightCover({ game, size = "card" }: { game?: NotionGame; size?: "card" | "tab" }) {
  const [failed, setFailed] = useState(false);
  if (game?.image && !failed) {
    return (
      <Image
        src={game.image}
        alt=""
        fill
        sizes={size === "tab" ? "28px" : "(max-width: 767px) 44vw, 180px"}
        className="object-contain"
        onError={() => setFailed(true)}
        unoptimized
      />
    );
  }
  return <Dices size={size === "tab" ? 16 : 36} strokeWidth={1.3} />;
}

function formatGameMeta(game: NotionGame, tone: SpotlightTone): string[] {
  const stats: string[] = [];
  const rating = game.rating > 0 ? `★ ${game.rating.toFixed(1)}` : "";
  const weight = game.complexity > 0 ? `重度 ${game.complexity.toFixed(1)}` : "";
  const time = game.playTime > 0 ? `${game.playTime}分` : "";
  const players =
    game.minPlayers > 0 && game.maxPlayers > 0
      ? game.minPlayers === game.maxPlayers
        ? `${game.minPlayers}人`
        : `${game.minPlayers}-${game.maxPlayers}人`
      : "";

  const ordered =
    tone === "heavy" || tone === "light"
      ? [weight, rating, time]
      : tone === "quick"
        ? [time, rating, players]
        : tone === "four"
          ? [players, time, rating]
          : [rating, weight, time];

  for (const entry of ordered) {
    if (entry && stats.length < 2) stats.push(entry);
  }
  return stats;
}

export default function CollectionSpotlight({
  games,
  items,
  collectionSearch,
  onApply,
}: {
  games: NotionGame[];
  items: SpotlightItem[];
  collectionSearch?: string;
  onApply: (target: SpotlightFilterTarget) => void;
}) {
  const slides: SpotlightSlide[] = useMemo(() => buildSpotlightSlides(games, items, 4), [games, items]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState<boolean | null>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
  const isPaused = paused ?? prefersReducedMotion;
  const slideCount = slides.length;

  useEffect(() => {
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const updateMotion = () => setPrefersReducedMotion(motion?.matches ?? true);
    const updateVisibility = () => setPageVisible(!document.hidden);
    updateMotion();
    updateVisibility();
    motion?.addEventListener("change", updateMotion);
    document.addEventListener("visibilitychange", updateVisibility);
    return () => {
      motion?.removeEventListener("change", updateMotion);
      document.removeEventListener("visibilitychange", updateVisibility);
    };
  }, []);

  useEffect(() => {
    if (isPaused || hovered || focused || !pageVisible || slideCount < 2) return;
    const timer = window.setInterval(() => setIndex(current => (current + 1) % slideCount), 7000);
    return () => window.clearInterval(timer);
  }, [focused, hovered, isPaused, pageVisible, slideCount]);

  const safeIndex = slideCount > 0 ? index % slideCount : 0;
  const slide = slides[safeIndex];
  if (!slide) return null;

  const SlideIcon = toneIcons[slide.tone];
  const gameHref = (pageId: string) =>
    collectionSearch ? `/games/${pageId}?from=${encodeURIComponent(`/?${collectionSearch}`)}` : `/games/${pageId}`;

  return (
    <section
      aria-label="精選桌遊"
      className="collection-spotlight mx-auto max-w-7xl px-5 pb-4 pt-5 sm:px-6"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={event => {
        setFocused(!(event.target instanceof Element && event.target.closest("[data-rotation-control]")));
      }}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-ink">精選桌遊</h2>
          {slideCount > 1 && (
            <span className="text-xs text-ink-muted" aria-live="polite">
              {safeIndex + 1} / {slideCount}
            </span>
          )}
        </div>
        {slideCount > 1 && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-rotation-control
              aria-label="上一組精選"
              className="collection-spotlight-control collection-spotlight-nav"
              onClick={() => setIndex(current => (current - 1 + slideCount) % slideCount)}
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              data-rotation-control
              aria-label="下一組精選"
              className="collection-spotlight-control collection-spotlight-nav"
              onClick={() => setIndex(current => (current + 1) % slideCount)}
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              data-rotation-control
              className="collection-spotlight-control"
              onClick={() => {
                if (isPaused) setFocused(false);
                setPaused(!isPaused);
              }}
            >
              {isPaused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
              {isPaused ? "播放輪播" : "暫停輪播"}
            </button>
          </div>
        )}
      </div>

      <div className="collection-spotlight-stage" data-theme={slide.tone}>
        <div key={slide.id} className="collection-spotlight-copy">
          <span className="collection-spotlight-badge">
            <SlideIcon size={14} aria-hidden="true" />
            {slide.category}・共 {slide.totalCount} 款
          </span>
          <h3>{slide.title}</h3>
          <p>{slide.description}</p>
          <button
            type="button"
            className="collection-spotlight-action"
            onClick={() => onApply(slide.target)}
          >
            {slide.action}
            <ArrowDown size={16} aria-hidden="true" />
          </button>
        </div>

        <div
          key={`${slide.id}-games`}
          className="collection-spotlight-shelf"
          aria-label={`${slide.title}代表桌遊`}
        >
          {slide.games.map(game => {
            const meta = formatGameMeta(game, slide.tone);
            const displayTitle = game.chineseName?.trim() || game.name;
            return (
              <Link
                key={game.pageId}
                href={gameHref(game.pageId)}
                className="collection-spotlight-card"
              >
                <div className="collection-spotlight-thumb" aria-hidden="true">
                  <SpotlightCover game={game} size="card" />
                </div>
                <div className="collection-spotlight-card-body">
                  <span className="collection-spotlight-card-title">{displayTitle}</span>
                  {meta.length > 0 && (
                    <span className="collection-spotlight-card-meta">{meta.join(" · ")}</span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {slideCount > 1 && (
        <div role="group" aria-label="切換精選" className="collection-spotlight-tabs mt-2.5">
          {slides.map((item, slideIndex) => {
            const TabIcon = toneIcons[item.tone];
            const leadGame = item.games[0];
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={item.id === slide.id}
                className="collection-spotlight-tab"
                onClick={() => setIndex(slideIndex)}
              >
                <span
                  className="relative grid h-7 w-7 shrink-0 place-items-center overflow-hidden rounded"
                  aria-hidden="true"
                >
                  {leadGame?.image ? <SpotlightCover game={leadGame} size="tab" /> : <TabIcon size={16} />}
                </span>
                <span className="min-w-0 truncate">
                  <span className="block truncate text-[11px] opacity-75">{item.category}</span>
                  <span className="block truncate font-semibold leading-tight">{item.tabLabel}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
