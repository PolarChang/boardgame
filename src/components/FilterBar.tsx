"use client";

import type { CollectionSortBy, SmartFilterTag } from "@/lib/types";
import SmartFilterTags from "./SmartFilterTags";

const PLAYER_OPTIONS = [
  { label: "1人", value: 1 },
  { label: "2人", value: 2 },
  { label: "3人", value: 3 },
  { label: "4人", value: 4 },
  { label: "5+人", value: 5 },
] as const;

interface FilterBarProps {
  playerCount: number | null;
  maxPlayTime: number;
  maxPlayTimeLimit: number;
  minWeight: number;
  maxWeight: number;
  sortBy: CollectionSortBy;
  showExpansions: boolean;
  ownershipFilter: 'Owned' | 'All';
  bestPlayerCountOnly: boolean;
  smartFilterTags: SmartFilterTag[];
  activeSmartFilterId: string | null;
  onSmartFilterClick: (tag: SmartFilterTag | null) => void;
  onPlayerCountChange: (value: number | null) => void;
  onMaxPlayTimeChange: (value: number) => void;
  onMinWeightChange: (value: number) => void;
  onMaxWeightChange: (value: number) => void;
  onSortByChange: (value: CollectionSortBy) => void;
  onShowExpansionsChange: (value: boolean) => void;
  onOwnershipFilterChange: (value: 'Owned' | 'All') => void;
  onBestPlayerCountOnlyChange: (value: boolean) => void;
}

export default function FilterBar({
  playerCount,
  maxPlayTime,
  maxPlayTimeLimit,
  minWeight,
  maxWeight,
  sortBy,
  showExpansions,
  ownershipFilter,
  bestPlayerCountOnly,
  smartFilterTags,
  activeSmartFilterId,
  onSmartFilterClick,
  onPlayerCountChange,
  onMaxPlayTimeChange,
  onMinWeightChange,
  onMaxWeightChange,
  onSortByChange,
  onShowExpansionsChange,
  onOwnershipFilterChange,
  onBestPlayerCountOnlyChange,
}: FilterBarProps) {
  return (
    <div className="border-b border-grid-line bg-parchment-light px-6 py-4 sm:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:gap-8">
          {/* Player Count */}
          <div className="flex-[2]">
            <p className="mb-2 font-heading text-xs font-semibold uppercase tracking-widest text-ink-light">
              玩家人數
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onPlayerCountChange(null)}
                className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  playerCount === null
                    ? "bg-ink text-parchment dark:bg-[#5e6ad2]/20 dark:text-[#d6dbfb] dark:border dark:border-[#5e6ad2]/50"
                    : "border border-grid-line bg-transparent text-ink-light hover:border-brass hover:bg-brass/5 hover:text-ink"
                }`}
              >
                全部
              </button>
              {PLAYER_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() =>
                    onPlayerCountChange(
                      playerCount === option.value ? null : option.value
                    )
                  }
                  className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                    playerCount === option.value
                      ? "bg-ink text-parchment dark:bg-[#5e6ad2]/20 dark:text-[#d6dbfb] dark:border dark:border-[#5e6ad2]/50"
                      : "border border-grid-line bg-transparent text-ink-light hover:border-brass hover:bg-brass/5 hover:text-ink"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            {/* Best Player Count Toggle — always visible; auto-checked when a player count is selected */}
            <label
              className={`mt-2 flex items-center gap-2 text-xs transition-colors ${
                playerCount === null
                  ? "cursor-not-allowed text-ink-muted opacity-70"
                  : "cursor-pointer text-ink-light hover:text-ink"
              }`}
            >
              <input
                type="checkbox"
                className="accent-brass h-3.5 w-3.5"
                checked={playerCount !== null && bestPlayerCountOnly}
                disabled={playerCount === null}
                onChange={(e) => onBestPlayerCountOnlyChange(e.target.checked)}
              />
              <span>
                ★ 只顯示最佳人數
                {playerCount === null && (
                  <span className="ml-1 text-[11px] text-ink-muted">（選人數後自動套用）</span>
                )}
              </span>
            </label>
          </div>

          {/* Max Play Time Slider */}
          <label className="flex-1 text-sm">
            <span className="mb-2 block font-heading text-xs font-semibold uppercase tracking-widest text-ink-light">
              最長時間：{maxPlayTime >= 9999 ? "不限時間" : `${maxPlayTime} 分鐘`}
            </span>
            <input
              type="range"
              min={15}
              max={maxPlayTimeLimit}
              step={15}
              value={Math.min(maxPlayTime, maxPlayTimeLimit)}
              onChange={(e) => onMaxPlayTimeChange(Number(e.target.value))}
              className="w-full accent-euro-blue"
              style={
                {
                  "--range-progress": `${
                    (Math.min(maxPlayTime, maxPlayTimeLimit) / maxPlayTimeLimit) * 100
                  }%`,
                } as React.CSSProperties
              }
            />
            <button
              type="button"
              onClick={() => onMaxPlayTimeChange(9999)}
              className={`mt-2 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                maxPlayTime >= 9999
                  ? "bg-ink text-parchment dark:bg-[#5e6ad2]/20 dark:text-[#d6dbfb] dark:border dark:border-[#5e6ad2]/50"
                  : "border border-grid-line bg-transparent text-ink-light hover:border-brass hover:bg-brass/5 hover:text-ink"
              }`}
            >
              不限時間
            </button>
          </label>

          {/* Complexity Range Sliders */}
          <div className="flex-1 text-sm">
            <span className="mb-2 block font-heading text-xs font-semibold uppercase tracking-widest text-ink-light">
              複雜度區間：{minWeight.toFixed(1)} – {maxWeight.toFixed(1)}
            </span>
            <div className="flex flex-col gap-1.5">
              <label className="flex items-center gap-2 text-xs text-ink-muted">
                <span className="w-8 shrink-0">最低</span>
                <input
                  type="range"
                  aria-label="最低複雜度"
                  min={1}
                  max={5}
                  step={0.1}
                  value={minWeight}
                  onChange={(e) => onMinWeightChange(Math.min(Number(e.target.value), maxWeight))}
                  className="w-full accent-euro-blue"
                  style={
                    {
                      "--range-progress": `${((minWeight - 1) / 4) * 100}%`,
                    } as React.CSSProperties
                  }
                />
              </label>
              <label className="flex items-center gap-2 text-xs text-ink-muted">
                <span className="w-8 shrink-0">最高</span>
                <input
                  type="range"
                  aria-label="最高複雜度"
                  min={1}
                  max={5}
                  step={0.1}
                  value={maxWeight}
                  onChange={(e) => onMaxWeightChange(Math.max(Number(e.target.value), minWeight))}
                  className="w-full accent-euro-blue"
                  style={
                    {
                      "--range-progress": `${((maxWeight - 1) / 4) * 100}%`,
                    } as React.CSSProperties
                  }
                />
              </label>
            </div>
          </div>

          {/* Sort */}
          <label className="flex-1 text-sm">
            <span className="mb-2 block font-heading text-xs font-semibold uppercase tracking-widest text-ink-light">
              排序方式
            </span>
            <select
              value={sortBy}
              onChange={(e) => onSortByChange(e.target.value as CollectionSortBy)}
              className="input-euro w-full rounded-lg"
            >
              <option value="rating_desc">BGG 評分（高 → 低）</option>
              <option value="weight_desc">複雜度（重 → 輕）</option>
              <option value="weight_asc">複雜度（輕 → 重）</option>
              <option value="playtime_asc">遊玩時間（短 → 長）</option>
              <option value="name_asc">名稱（A → Z）</option>
              <option value="least_played">最久沒開</option>
            </select>
          </label>

          {/* Toggles */}
          <div className="flex flex-col gap-3 text-sm">
            <label className="flex cursor-pointer items-center gap-2 text-ink-light hover:text-ink transition-colors">
              <input
                type="checkbox"
                className="accent-euro-blue h-4 w-4"
                checked={showExpansions}
                onChange={(e) => onShowExpansionsChange(e.target.checked)}
              />
              <span>🧩 包含擴充</span>
            </label>
            <select
              value={ownershipFilter}
              onChange={(e) =>
                onOwnershipFilterChange(e.target.value as 'Owned' | 'All')
              }
              className="input-euro rounded-lg text-sm"
            >
              <option value="Owned">🏠 我的收藏</option>
              <option value="All">🌍 全部紀錄</option>
            </select>
          </div>
        </div>
        {/* Smart Filter Tags - Curated Shortcuts */}
        <div>
          <p className="mb-2 font-heading text-xs font-semibold uppercase tracking-widest text-ink-light">
            策劃精選
          </p>
          <SmartFilterTags
            tags={smartFilterTags}
            activeTagId={activeSmartFilterId}
            onTagClick={onSmartFilterClick}
          />
        </div>

      </div>
    </div>
  );
}