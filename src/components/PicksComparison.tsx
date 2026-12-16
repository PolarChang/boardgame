"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import SpotifyMusicRecommendation from "@/components/SpotifyMusicRecommendation";
import {
  MAX_PICKS_COMPARISON,
  formatBestPlayersBadge,
  formatPlayerRangeOnly,
  getPicksComparisonValues,
  resolveSelectedPicks,
  togglePickComparisonSelection,
  type PicksComparisonItem,
  type PicksComparisonSection,
} from "@/lib/picks-comparison";

const OPTIMIZED_IMAGE_HOSTS = new Set(["cf.geekdo-images.com", "boardgamegeek.com"]);

function isOptimizableImage(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && OPTIMIZED_IMAGE_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

const COMPARISON_ROWS: Array<{
  key: "players" | "playTime" | "complexity" | "reason";
  label: string;
}> = [
  { key: "players", label: "人數" },
  { key: "playTime", label: "遊戲時間" },
  { key: "complexity", label: "複雜度" },
  { key: "reason", label: "推薦理由" },
];

export default function PicksComparison({
  sections,
}: {
  sections: PicksComparisonSection[];
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [limitNotice, setLimitNotice] = useState(false);

  const selectedItems = useMemo(
    () => resolveSelectedPicks(selectedIds, sections),
    [selectedIds, sections],
  );

  const selectedSet = useMemo(
    () => new Set(selectedItems.map((item) => item.bggId)),
    [selectedItems],
  );

  const selectedEntries = useMemo(
    () =>
      selectedItems.map((item) => ({
        item,
        values: getPicksComparisonValues(item),
      })),
    [selectedItems],
  );

  const isAtLimit = selectedItems.length >= MAX_PICKS_COMPARISON;

  function handleToggle(bggId: string) {
    const next = togglePickComparisonSelection(selectedIds, bggId, MAX_PICKS_COMPARISON);
    setSelectedIds(next.selectedIds);
    setLimitNotice(next.limitReached);
  }

  function handleRemove(bggId: string) {
    setSelectedIds((prev) => prev.filter((id) => id !== bggId));
    setLimitNotice(false);
  }

  function handleClear() {
    setSelectedIds([]);
    setLimitNotice(false);
  }

  return (
    <div>
      {/* Comparison Panel */}
      <section
        id="picks-comparison"
        aria-label="推薦桌遊並排比較"
        className="brass-border-thin mb-8 rounded-sm bg-parchment-light p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-heading text-lg font-bold tracking-wide text-ink">
              並排比較推薦桌遊（{selectedItems.length} / {MAX_PICKS_COMPARISON}）
            </h2>
            <p className="mt-0.5 text-xs text-ink-light">
              {selectedItems.length === 0 &&
                "勾選下方 2 至 3 款推薦遊戲，即可並排比較人數、遊戲時間、複雜度與推薦理由。"}
              {selectedItems.length === 1 &&
                "目前僅選取 1 款，可先單獨閱讀下方資訊；再選 1–2 款即可並排比較。"}
              {selectedItems.length >= 2 &&
                "數值皆取自原始推薦資料，缺失欄位標示為「未知」，不補造數值。"}
            </p>
          </div>

          {selectedItems.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="btn-euro min-h-11 rounded-sm px-3 py-2 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass focus-visible:ring-offset-2 focus-visible:ring-offset-parchment-light"
            >
              清空比較
            </button>
          )}
        </div>

        {limitNotice && (
          <p
            role="status"
            className="mt-3 rounded-sm border border-brass/40 bg-brass/10 px-3 py-2 text-xs font-medium text-ink"
          >
            最多可同時比較 {MAX_PICKS_COMPARISON} 款遊戲，請先移除其中一款再加入新遊戲。
          </p>
        )}

        {/* Selected Chips */}
        {selectedItems.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="已選取比較遊戲">
            {selectedItems.map((item) => (
              <li
                key={item.bggId}
                className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-brass/40 bg-parchment px-3 py-1 text-xs text-ink"
              >
                <span className="truncate font-medium">{item.primaryName}</span>
                <button
                  type="button"
                  onClick={() => handleRemove(item.bggId)}
                  className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-full px-1.5 text-xs font-semibold text-brass hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass"
                  aria-label={`從比較移除 ${item.primaryName}`}
                >
                  移除
                </button>
              </li>
            ))}
          </ul>
        )}

        {/* 1 Game Selected: Single-Card Reading View */}
        {selectedEntries.length === 1 && (
          <SinglePickComparisonCard
            entry={selectedEntries[0]}
            onRemove={handleRemove}
          />
        )}

        {/* 2-3 Games Selected: Side-by-Side Comparison */}
        {selectedEntries.length >= 2 && (
          <div className="mt-4">
            {/* Desktop Table */}
            <table
              className="hidden w-full table-fixed border-collapse text-left md:table"
              data-testid="picks-comparison-table"
            >
              <caption className="sr-only">
                已選取的推薦桌遊並排比較表，包含人數、遊戲時間、複雜度與推薦理由
              </caption>
              <thead>
                <tr className="border-b border-grid-line">
                  <th
                    scope="col"
                    className="w-28 py-3 pr-3 text-xs font-semibold uppercase tracking-wider text-ink-muted"
                  >
                    比較欄位
                  </th>
                  {selectedEntries.map(({ item }) => (
                    <th
                      key={item.bggId}
                      scope="col"
                      className="px-3 py-3 align-top text-sm font-bold text-ink"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="break-words">{item.primaryName}</div>
                          {item.chineseName && (
                            <div className="mt-0.5 break-words text-[11px] font-normal text-ink-light">
                              {item.englishName}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemove(item.bggId)}
                          className="shrink-0 rounded-sm border border-grid-line bg-parchment px-2 py-1 text-[11px] font-medium text-ink-light hover:border-brass/50 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass"
                          aria-label={`移除 ${item.primaryName}`}
                        >
                          移除
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.key} className="border-b border-grid-line/70">
                    <th
                      scope="row"
                      className="py-3 pr-3 align-top text-xs font-semibold text-ink-muted"
                    >
                      {row.label}
                    </th>
                    {selectedEntries.map(({ item, values }) => (
                      <td
                        key={`${row.key}-${item.bggId}`}
                        className="break-words px-3 py-3 align-top text-sm text-ink"
                      >
                        {values[row.key]}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <th
                    scope="row"
                    className="py-3 pr-3 align-top text-xs font-semibold text-ink-muted"
                  >
                    快速連結
                  </th>
                  {selectedEntries.map(({ item }) => (
                    <td key={`links-${item.bggId}`} className="px-3 py-3 align-top">
                      <div className="flex flex-wrap gap-2">
                        {item.ownedPageId && (
                          <Link
                            href={`/games/${encodeURIComponent(item.ownedPageId)}`}
                            className="btn-euro-primary rounded-sm px-2.5 py-1.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass"
                          >
                            查看館藏
                          </Link>
                        )}
                        <Link
                          href={`https://boardgamegeek.com/boardgame/${item.bggId}`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-euro rounded-sm px-2.5 py-1.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass"
                        >
                          BGG
                        </Link>
                      </div>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>

            {/* Mobile Side-by-Side Comparison (No Horizontal Overflow) */}
            <div
              className="space-y-3 md:hidden"
              data-testid="picks-comparison-mobile"
            >
              {COMPARISON_ROWS.map((row) => (
                <div
                  key={row.key}
                  className="rounded-sm border border-grid-line bg-parchment p-3"
                >
                  <h3 className="mb-2 text-xs font-semibold text-ink-muted">
                    {row.label}
                  </h3>
                  <div
                    className={`grid gap-2 ${
                      selectedEntries.length === 3 ? "grid-cols-3" : "grid-cols-2"
                    }`}
                  >
                    {selectedEntries.map(({ item, values }) => (
                      <div
                        key={`mobile-${row.key}-${item.bggId}`}
                        className="min-w-0 rounded-sm border border-grid-line/70 bg-parchment-light p-2"
                      >
                        <div className="truncate text-[11px] font-semibold text-brass">
                          {item.primaryName}
                        </div>
                        <div className="mt-1 break-words text-xs text-ink">
                          {values[row.key]}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Original Player-Count Sections (Order Preserved) */}
      {sections.map((section) => (
        <section key={section.count} className="mb-12">
          <div className="mb-4 flex items-center gap-3">
            <h2 className="font-heading text-xl font-bold tracking-wide text-ink">
              {section.count} 人遊戲
            </h2>
            <span className="rounded-full border border-brass/40 bg-brass/10 px-2.5 py-0.5 text-xs font-semibold text-brass">
              BEST {section.count}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {section.games.map((game) => {
              const isSelected = selectedSet.has(game.bggId);
              const isDisabled = !isSelected && isAtLimit;
              const rangeText = formatPlayerRangeOnly(game.minPlayers, game.maxPlayers);
              const bestText = formatBestPlayersBadge(
                game.bestFor,
                game.bestPlayersSummary,
                game.minPlayers,
                game.maxPlayers,
              );

              return (
                <article
                  key={`${section.count}-${game.bggId}`}
                  data-pick-bgg-id={game.bggId}
                  className={`card-euro flex flex-col overflow-hidden rounded-sm transition-colors ${
                    isSelected ? "ring-2 ring-brass" : ""
                  }`}
                >
                  <div className="relative h-44 bg-parchment-dark">
                    {game.image ? (
                      isOptimizableImage(game.image) ? (
                        <Image
                          src={game.image}
                          alt={game.primaryName}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                          className="object-contain p-3"
                        />
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={game.image}
                          alt={game.primaryName}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-contain p-3"
                        />
                      )
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-ink-muted">
                        No cover image
                      </div>
                    )}

                    <div className="absolute left-2 top-2 flex items-center gap-1">
                      <span className="rounded-full bg-[#1a1512]/85 px-2 py-1 text-[10px] font-bold text-[#f2d797]">
                        {game.bggRank > 0 ? `#${game.bggRank}` : "未知"}
                      </span>
                      {game.ownedPageId && (
                        <span className="rounded-full bg-emerald-800/90 px-2 py-1 text-[10px] font-bold text-[#f4efe6]">
                          已收藏
                        </span>
                      )}
                    </div>

                    <div className="absolute right-2 top-2 rounded-full bg-[#1a1512]/85 px-2 py-1">
                      <span className="text-[10px] font-bold text-[#f2d797]">
                        {game.weight > 0 && game.weight <= 5
                          ? `★${game.weight.toFixed(1)}`
                          : "未知"}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col gap-2 p-4">
                    <div>
                      <h3 className="truncate text-sm font-bold text-ink">
                        {game.primaryName}
                      </h3>
                      <p className="mt-0.5 truncate text-[11px] text-ink-light">
                        {game.chineseName
                          ? `${game.englishName} · ${game.year || "未知"}`
                          : game.year || "未知"}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full border border-grid-line bg-parchment px-2 py-0.5 text-[10px] font-medium text-ink-light">
                        {rangeText}
                      </span>
                      <span className="rounded-full border border-brass/30 bg-brass/10 px-2 py-0.5 text-[10px] font-semibold text-brass">
                        {bestText}
                      </span>
                      <span className="rounded-full border border-grid-line bg-parchment px-2 py-0.5 text-[10px] font-medium text-ink-light">
                        {game.playTime > 0 ? `${game.playTime}分` : "未知"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-1 text-[11px] text-ink-light">
                      <span>
                        {game.rating > 0 ? `BGG ${game.rating.toFixed(2)}` : "BGG 未知"}
                      </span>
                      <span>
                        {game.usersRated > 0
                          ? `${game.usersRated.toLocaleString()} 人評價`
                          : "評價數未知"}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1 pt-1">
                      {game.categories.slice(0, 3).map((category) => (
                        <span
                          key={category}
                          className="rounded-full border border-grid-line bg-parchment-light px-2 py-0.5 text-[10px] text-ink-light"
                        >
                          {category}
                        </span>
                      ))}
                    </div>

                    <div className="mt-auto space-y-2 pt-2">
                      <button
                        type="button"
                        aria-pressed={isSelected}
                        disabled={isDisabled}
                        onClick={() => handleToggle(game.bggId)}
                        className={`min-h-11 w-full rounded-sm border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass focus-visible:ring-offset-2 focus-visible:ring-offset-parchment-light ${
                          isSelected
                            ? "border-brass bg-brass/15 text-ink"
                            : isDisabled
                              ? "cursor-not-allowed border-grid-line bg-parchment text-ink-muted opacity-60"
                              : "border-euro-border bg-parchment text-ink hover:border-brass/60 hover:bg-brass/10"
                        }`}
                      >
                        {isSelected
                          ? "✓ 已加入比較（點擊取消）"
                          : isDisabled
                            ? `已達 ${MAX_PICKS_COMPARISON} 款上限`
                            : "+ 加入比較"}
                      </button>

                      <div className="flex gap-2">
                        {game.ownedPageId && (
                          <Link
                            href={`/games/${encodeURIComponent(game.ownedPageId)}`}
                            className="btn-euro-primary flex-1 rounded-sm text-center text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass"
                          >
                            查看館藏
                          </Link>
                        )}
                        <Link
                          href={`https://boardgamegeek.com/boardgame/${game.bggId}`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-euro flex-1 rounded-sm text-center text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass"
                        >
                          在 BGG 查看
                        </Link>
                      </div>
                    </div>

                    <SpotifyMusicRecommendation
                      compact
                      game={{
                        name: game.englishName,
                        chineseName: game.chineseName,
                        mechanics: game.mechanics,
                        complexity: game.weight,
                      }}
                    />
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

function SinglePickComparisonCard({
  entry,
  onRemove,
}: {
  entry: {
    item: PicksComparisonItem;
    values: ReturnType<typeof getPicksComparisonValues>;
  };
  onRemove: (bggId: string) => void;
}) {
  const { item, values } = entry;
  return (
    <div
      className="mt-4 rounded-sm border border-grid-line bg-parchment p-4"
      data-testid="picks-comparison-single"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="break-words text-base font-bold text-ink">
            {item.primaryName}
          </h3>
          {item.chineseName && (
            <p className="text-xs text-ink-light">{item.englishName}</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => onRemove(item.bggId)}
          className="btn-euro min-h-11 rounded-sm px-3 py-1.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass"
        >
          移除
        </button>
      </div>

      <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {COMPARISON_ROWS.map((row) => (
          <div
            key={row.key}
            className="rounded-sm border border-grid-line/70 bg-parchment-light p-3"
          >
            <dt className="text-xs font-semibold text-ink-muted">{row.label}</dt>
            <dd className="mt-1 break-words text-sm text-ink">{values[row.key]}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
