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

const ROTATION_INTERVAL_MS = 5000;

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
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const slideCount = slides.length;
  const safeIndex = slideCount > 0 ? index % slideCount : 0;
  const [collapsed, setCollapsed] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(true);
  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduceMotion(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 768px)");
    const expandDesktop = () => { if (desktop.matches) setCollapsed(false); };
    desktop.addEventListener("change", expandDesktop);
    return () => desktop.removeEventListener("change", expandDesktop);
  }, []);
  const rotationHeld = collapsed || reduceMotion || paused || hovered || focused || !pageVisible;

  useEffect(() => {
    const updateVisibility = () => setPageVisible(!document.hidden);
    updateVisibility();
    document.addEventListener("visibilitychange", updateVisibility);
    return () => {
      document.removeEventListener("visibilitychange", updateVisibility);
    };
  }, []);

  useEffect(() => {
    if (rotationHeld || slideCount < 2) return;
    const timer = window.setTimeout(() => setIndex(current => (current + 1) % slideCount), ROTATION_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [rotationHeld, safeIndex, slideCount]);

  const slide = slides[safeIndex];
  if (!slide) return null;

  const SlideIcon = toneIcons[slide.tone];
  const gameHref = (pageId: string) =>
    collectionSearch ? `/games/${pageId}?from=${encodeURIComponent(`/?${collectionSearch}`)}` : `/games/${pageId}`;

  return (
    <section
      aria-label="精選桌遊"
      className="collection-spotlight mx-auto max-w-7xl px-5 pb-4 pt-5 sm:px-6"
      onPointerEnter={event => {
        if (event.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={event => {
        if (event.pointerType === "mouse") setHovered(false);
      }}
      onFocus={event => {
        const target = event.target instanceof Element ? event.target : null;
        if (!target || target.closest("[data-rotation-control]")) {
          setFocused(false);
          return;
        }
        try {
          setFocused(target.matches(":focus-visible"));
        } catch {
          setFocused(false);
        }
      }}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-ink">精選桌遊</h2>
          <button type="button" className="min-h-11 min-w-11 text-xs underline md:hidden" aria-expanded={!collapsed}
            aria-controls="featured-games" onClick={() => setCollapsed(!collapsed)}>
            {collapsed ? "展開" : "收合"}
          </button>
          {slideCount > 1 && (
            <span className={collapsed ? "hidden" : "hidden text-xs text-ink-muted min-[420px]:inline"} aria-live="polite">
              {safeIndex + 1} / {slideCount}
            </span>
          )}
        </div>
        {slideCount > 1 && (
          <div className={collapsed ? "hidden md:flex md:gap-1.5" : "flex items-center gap-1.5"}>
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
              disabled={reduceMotion}
              className="collection-spotlight-control"
              onClick={() => {
                if (paused) setFocused(false);
                setPaused(!paused);
              }}
            >
              {!reduceMotion && (paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />)}
              {reduceMotion ? "手動輪播" : paused ? "播放輪播" : "暫停輪播"}
            </button>
          </div>
        )}
      </div>

      <div id="featured-games" className={collapsed ? "hidden md:block" : undefined}>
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

        {slideCount > 1 && (
          <div className="collection-spotlight-progress" aria-hidden="true">
            <span
              key={`${slide.id}-${safeIndex}`}
              className="collection-spotlight-progress-bar"
              data-paused={rotationHeld ? "true" : "false"}
            />
          </div>
        )}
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
                data-rotation-control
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
      </div>
    </section>
  );
}
