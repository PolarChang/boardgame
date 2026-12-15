"use client";

import Link from "next/link";
import Image from "next/image";
import type { NotionGame } from "@/lib/types";
import type { ViewMode } from "./ViewToggle";

interface GameCardProps {
  game: NotionGame;
  mode?: ViewMode;
  collectionSearch?: string;
}

/** Format bestPlayers for display, e.g. "2,3" → "2–3人", "4" → "4人" */
function formatBestPlayers(raw: string): string | null {
  if (!raw || raw.trim() === "") return null;
  const trimmed = raw.trim();
  // Check if it's a range like "2-4"
  if (/^\d+-\d+$/.test(trimmed)) {
    return trimmed.replace("-", "–") + "人";
  }
  // Comma-separated list like "2,3,4"
  if (trimmed.includes(",")) {
    const parts = trimmed.split(",").map(s => s.trim()).filter(Boolean);
    if (parts.length === 0) return null;
    // For consecutive ranges like "2,3,4" compact to "2–4人"
    const nums = parts.map(Number).sort((a, b) => a - b);
    const isConsecutive = nums.every((n, i, arr) => i === 0 || n === arr[i - 1] + 1);
    if (isConsecutive && nums.length > 1) {
      return `${nums[0]}–${nums[nums.length - 1]}人`;
    }
    // For non-consecutive like "2,4" show as individual
    return parts.join("、") + "人";
  }
  // Single number
  return trimmed + "人";
}

export default function GameCard({ game, collectionSearch, mode = "card" }: GameCardProps) {
  const trimmedChineseName = (game.chineseName ?? "").trim();
  const hasChineseName = trimmedChineseName.length > 0;
  const primaryName = hasChineseName ? trimmedChineseName : game.name;

  const href = `/games/${encodeURIComponent(game.pageId)}${collectionSearch ? "?" + collectionSearch : ""}`;
  const players = game.minPlayers && game.maxPlayers ? `${game.minPlayers}–${game.maxPlayers} 人` : "人數待補";
  const bestPlayersDisplay = formatBestPlayers(game.bestPlayers);

  // --- Card Mode (default, single-column large card) ---
  if (mode === "card") {
    return (
      <>
        <article className="card-euro group flex flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5">
          <Link href={href} aria-label={`查看遊戲 · ${primaryName}`} className="relative h-48 cursor-pointer bg-parchment-dark text-left"
          >
            {game.image ? (
              <Image
                src={game.image}
                alt={primaryName}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 320px"
                className="object-contain transition-transform duration-200 group-hover:scale-[1.05] p-2"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-ink-muted">
                尚無封面
              </div>
            )}
            <div className="absolute left-2 top-2 flex flex-col gap-1">
              {game.type === 'Expansion' && (
                  <span className="rounded-full bg-euro-blue px-2 py-0.5 text-[10px] font-bold text-[#f4efe6]">🧩 擴充</span>
              )}
              {game.ownership === 'Played Elsewhere' && (
                  <span className="rounded-full bg-sepia px-2 py-0.5 text-[10px] font-bold text-[#f4efe6]">☕ 外出</span>
              )}
            </div>
            <div className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-[#1a1512]/85 px-2 py-1">
              <span className="text-[10px] font-bold text-[#f2d797]">{game.complexity > 0 ? game.complexity.toFixed(1) : '-'}</span>
            </div>
          </Link>

          <div className="flex flex-1 flex-col gap-2 p-4">
            <div>
              <h2 className="font-heading text-sm font-bold leading-snug text-ink">
                <Link href={href}>{primaryName}</Link>
              </h2>
              {hasChineseName && (
                <p className="mt-0.5 text-xs text-ink-muted">{game.name}</p>
              )}
            </div>

            <div className="mt-auto flex flex-wrap gap-1.5 pt-2">
              <span className="rounded-full border border-grid-line bg-parchment px-2 py-0.5 text-[10px] font-medium text-ink-light">
                {players}
              </span>
              {bestPlayersDisplay && (
                <span className="rounded-full border border-brass/30 bg-brass/10 px-2 py-0.5 text-[10px] font-medium text-ink-light">
                  ★ {bestPlayersDisplay}
                </span>
              )}
              <span className="rounded-full border border-grid-line bg-parchment px-2 py-0.5 text-[10px] font-medium text-ink-light">
                {game.playTime > 0 ? `${game.playTime} 分鐘` : '時間未定'}
              </span>
            </div>
          </div>
        </article>

      </>
    );
  }

  // --- Grid Mode (compact 2-col card) ---
  if (mode === "grid") {
    return (
      <>
        <article className="card-euro group flex flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5">
          <Link href={href} aria-label={`查看遊戲 · ${primaryName}`} className="relative aspect-[4/3] cursor-pointer bg-parchment-dark text-left"
          >
            {game.image ? (
              <Image
                src={game.image}
                alt={primaryName}
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 320px"
                className="object-cover transition-transform duration-200 group-hover:scale-[1.05] p-1.5"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-ink-muted">
                尚無封面
              </div>
            )}
            {game.type === 'Expansion' && (
              <div className="absolute left-1.5 top-1.5">
                <span className="rounded-full bg-euro-blue px-1.5 py-0.5 text-[9px] font-bold text-[#f4efe6]">🧩 擴充</span>
              </div>
            )}
            {game.ownership === 'Played Elsewhere' && (
              <div className="absolute left-1.5 top-1.5">
                <span className="rounded-full bg-sepia px-1.5 py-0.5 text-[9px] font-bold text-[#f4efe6]">☕ 外出</span>
              </div>
            )}
            <div className="absolute right-1.5 top-1.5 flex items-center gap-1 rounded-full bg-[#1a1512]/85 px-1.5 py-0.5">
              <span className="text-[9px] font-bold text-[#f2d797]">{game.complexity > 0 ? game.complexity.toFixed(1) : '-'}</span>
            </div>
          </Link>

          <div className="flex flex-1 flex-col gap-1.5 p-3">
            <h2 className="font-heading text-xs font-bold leading-snug text-ink line-clamp-2">
              <Link href={href}>{primaryName}</Link>
            </h2>
            {hasChineseName && (
              <p className="truncate text-[10px] text-ink-muted">{game.name}</p>
            )}
            <div className="mt-auto flex flex-wrap gap-1 pt-1">
              <span className="rounded-full border border-grid-line bg-parchment px-1.5 py-0.5 text-[9px] font-medium text-ink-light">
                {players}
              </span>
              {bestPlayersDisplay && (
                <span className="rounded-full border border-brass/30 bg-brass/10 px-1.5 py-0.5 text-[9px] font-medium text-ink-light">
                  ★{bestPlayersDisplay}
                </span>
              )}
              <span className="rounded-full border border-grid-line bg-parchment px-1.5 py-0.5 text-[9px] font-medium text-ink-light">
                {game.playTime > 0 ? `${game.playTime}分` : '時間待補'}
              </span>
            </div>
          </div>
        </article>

      </>
    );
  }

  // --- List Mode (compact horizontal row) ---
  return (
    <>
      <Link href={href} aria-label={`查看遊戲 · ${primaryName}`} className="flex w-full items-center gap-3 rounded-lg border border-grid-line bg-parchment-light p-3 text-left transition-colors hover:bg-parchment-dark"
      >
        {/* Thumbnail */}
        <div className="relative h-14 w-14 flex-shrink-0 overflow-hidden rounded-md bg-parchment-dark">
          {game.image ? (
            <Image
              src={game.image}
              alt={primaryName}
              fill
              sizes="56px"
              className="object-contain p-1"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-[9px] text-ink-muted">
              尚無封面
            </div>
          )}
        </div>

        {/* Info */}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex items-center gap-1.5">
            <h2 className="truncate text-sm font-bold text-ink">{primaryName}</h2>
            {game.type === 'Expansion' && (
              <span className="flex-shrink-0 rounded-full bg-euro-blue px-1.5 py-0.5 text-[8px] font-bold text-[#f4efe6]">擴</span>
            )}
            {game.ownership === 'Played Elsewhere' && (
              <span className="flex-shrink-0 rounded-full bg-sepia px-1.5 py-0.5 text-[8px] font-bold text-[#f4efe6]">外出</span>
            )}
          </div>
          {hasChineseName && (
            <p className="truncate text-[11px] text-ink-muted">{game.name}</p>
          )}
        </div>

        <div className="text-xs text-ink-light">{game.playTime > 0 ? `${game.playTime} 分鐘` : "時間待補"}{game.mechanics?.length ? <p>{game.mechanics.join("、")}</p> : null}</div>
        {/* Stats */}
        <div className="flex flex-shrink-0 items-center gap-2 text-[10px] text-ink-light">
          <span className="whitespace-nowrap rounded-full border border-grid-line bg-parchment px-2 py-0.5">
            {players}
          </span>
          {bestPlayersDisplay && (
            <span className="whitespace-nowrap rounded-full border border-brass/30 bg-brass/10 px-2 py-0.5">
              ★{bestPlayersDisplay}
            </span>
          )}
          <span className="whitespace-nowrap rounded-full border border-grid-line bg-parchment px-2 py-0.5">
            ⚖ {game.complexity > 0 ? game.complexity.toFixed(1) : '-'}
          </span>
        </div>
      </Link>
    </>
  );
}
