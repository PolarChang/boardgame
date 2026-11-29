"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ArrowDown, Dices, Hourglass, Pause, Play, Users } from "lucide-react";
import type { NotionGame } from "@/lib/types";
import { collectionThemes, spotlightCandidates, type CollectionTheme, type SpotlightItem } from "@/lib/collection-spotlight";

const themeIcons = { four: Users, quick: Hourglass };

function SpotlightCover({ game }: { game?: NotionGame }) {
  const [failed, setFailed] = useState(false);
  return game?.image && !failed ? (
    <Image src={game.image} alt="" fill sizes="(max-width: 767px) 34vw, 330px" className="object-contain" onError={() => setFailed(true)} unoptimized />
  ) : <Dices size={76} strokeWidth={1} />;
}

export default function CollectionSpotlight({ games, items, onApply }: {
  games: NotionGame[];
  items: SpotlightItem[];
  onApply: (theme: CollectionTheme) => void;
}) {
  const slides = items.flatMap(item => {
    const theme = collectionThemes.find(candidate => candidate.id === item.themeId);
    if (!theme) return [];
    const matches = spotlightCandidates(games, theme);
    if (!matches.length) return [];
    const game = matches.find(game => game.pageId === item.gameId) ?? matches.find(game => game.image) ?? matches[0];
    return [{ theme, game, Icon: themeIcons[theme.id] }];
  });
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
    const timer = window.setInterval(() => setIndex(current => (current + 1) % slideCount), 6000);
    return () => window.clearInterval(timer);
  }, [focused, hovered, isPaused, pageVisible, slideCount]);

  const slide = slides[index] ?? slides[0];
  if (!slide) return null;

  return (
    <section
      aria-label="精選桌遊"
      className="collection-spotlight mx-auto max-w-7xl px-5 pb-6 pt-4 sm:px-6"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={event => {
        setFocused(!(event.target instanceof Element && event.target.closest("[data-rotation-control]")));
      }}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-ink">精選桌遊</h2>
        {slideCount > 1 && (
          <button type="button" data-rotation-control className="collection-spotlight-control" onClick={() => {
            if (isPaused) setFocused(false);
            setPaused(!isPaused);
          }}>
            {isPaused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
            {isPaused ? "播放輪播" : "暫停輪播"}
          </button>
        )}
      </div>
      <div className="collection-spotlight-stage" data-theme={slide.theme.id}>
        <div key={slide.theme.id} className="collection-spotlight-copy">
          <h3>{slide.theme.title}</h3>
          <p>{slide.theme.description}</p>
        </div>
        <div key={slide.game.pageId} className="collection-spotlight-cover" aria-hidden="true">
          <SpotlightCover game={slide.game} />
        </div>
        <button type="button" className="collection-spotlight-action" onClick={() => onApply(slide.theme)}>
          {slide.theme.action}<ArrowDown size={16} aria-hidden="true" />
        </button>
      </div>
      {slideCount > 1 && (
        <div role="group" aria-label="切換精選" className="mt-2 grid grid-cols-2 gap-2">
          {slides.map(({ theme, game, Icon }, slideIndex) => (
            <button key={theme.id} type="button" aria-pressed={theme.id === slide.theme.id} className="collection-spotlight-tab" onClick={() => setIndex(slideIndex)}>
              <span className="relative grid h-7 w-7 shrink-0 place-items-center overflow-hidden" aria-hidden="true">
                {game.image ? <SpotlightCover game={game} /> : <Icon size={18} />}
              </span>
              {theme.title}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
