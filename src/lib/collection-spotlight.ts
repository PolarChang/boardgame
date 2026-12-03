import { z } from "zod";
import { parseDesigners } from "./designer";
import type { NotionGame } from "./types";

export const collectionThemes = [
  {
    id: "heavy",
    category: "策略深度",
    title: "重策燒腦",
    description: "重度 3.5 以上的深度策略收藏，適合專心開一局。",
    action: "看重策遊戲",
    matches: (game: NotionGame) => game.complexity >= 3.5,
  },
  {
    id: "light",
    category: "輕鬆上手",
    title: "輕鬆入門",
    description: "重度 2.2 以下、規則親切的收藏，聚會暖場也合適。",
    action: "看輕鬆入門遊戲",
    matches: (game: NotionGame) => game.complexity > 0 && game.complexity <= 2.2,
  },
  {
    id: "top_rated",
    category: "高分口碑",
    title: "BGG 高分精選",
    description: "BGG 評分 7.8 以上的口碑佳作，照評分挑最穩妥。",
    action: "看高分精選遊戲",
    matches: (game: NotionGame) => game.rating >= 7.8,
  },
  {
    id: "four",
    category: "聚會人數",
    title: "四人聚會",
    description: "四個人都能一起玩的收藏。",
    action: "看適合四人的遊戲",
    matches: (game: NotionGame) => game.minPlayers > 0 && game.minPlayers <= 4 && game.maxPlayers >= 4,
  },
  {
    id: "quick",
    category: "開局時長",
    title: "半小時開一局",
    description: "從收藏找遊玩時間在 30 分鐘內的桌遊。",
    action: "看 30 分鐘內的遊戲",
    matches: (game: NotionGame) => game.playTime > 0 && game.playTime <= 30,
  },
] as const;

export type CollectionTheme = (typeof collectionThemes)[number];
export type CollectionThemeId = CollectionTheme["id"];

export const spotlightItemsSchema = z
  .array(
    z
      .object({
        themeId: z.enum(["heavy", "light", "top_rated", "four", "quick"]),
        gameId: z.string().min(1).max(100).nullable(),
      })
      .strict()
  )
  .max(collectionThemes.length)
  .refine(items => new Set(items.map(item => item.themeId)).size === items.length);

export type SpotlightItem = z.infer<typeof spotlightItemsSchema>[number];
export type SpotlightSettings = { items: SpotlightItem[]; revision: string | null };

export const defaultSpotlightItems: SpotlightItem[] = [
  { themeId: "heavy", gameId: null },
  { themeId: "light", gameId: null },
  { themeId: "top_rated", gameId: null },
];

export type SpotlightTone = CollectionThemeId | "mechanic" | "feel" | "designer";

export type SpotlightFilterTarget =
  | { kind: "theme"; theme: CollectionTheme }
  | { kind: "mechanic"; value: string }
  | { kind: "feel"; value: string }
  | { kind: "designer"; value: string };

export interface SpotlightSlide {
  id: string;
  tone: SpotlightTone;
  category: string;
  title: string;
  tabLabel: string;
  description: string;
  action: string;
  totalCount: number;
  games: NotionGame[];
  target: SpotlightFilterTarget;
}

function isOwnedBaseGame(game: NotionGame) {
  return game.ownership === "Owned" && game.type !== "Expansion";
}

function compareSpotlightGames(a: NotionGame, b: NotionGame) {
  const imageDiff = Number(Boolean(b.image)) - Number(Boolean(a.image));
  if (imageDiff !== 0) return imageDiff;
  const ratingDiff = (b.rating || 0) - (a.rating || 0);
  if (ratingDiff !== 0) return ratingDiff;
  const playDiff = (b.playCount || 0) - (a.playCount || 0);
  if (playDiff !== 0) return playDiff;
  return (a.chineseName || a.name).localeCompare(b.chineseName || b.name, "zh-Hant");
}

function selectSlideGames(matches: NotionGame[], pinnedGameId: string | null, limit: number) {
  const sorted = [...matches].sort(compareSpotlightGames);
  if (!pinnedGameId) return sorted.slice(0, limit);
  const pinnedIndex = sorted.findIndex(game => game.pageId === pinnedGameId);
  if (pinnedIndex <= 0) return sorted.slice(0, limit);
  const pinned = sorted[pinnedIndex];
  return [pinned, ...sorted.slice(0, pinnedIndex), ...sorted.slice(pinnedIndex + 1)].slice(0, limit);
}

export function spotlightCandidates(games: NotionGame[], theme: CollectionTheme) {
  return games.filter(game => isOwnedBaseGame(game) && theme.matches(game));
}

function pickTopFacet(
  ownedBase: NotionGame[],
  extract: (game: NotionGame) => string[],
  minCount = 2
): { label: string; matches: NotionGame[] } | null {
  const buckets = new Map<string, NotionGame[]>();
  for (const game of ownedBase) {
    const seen = new Set<string>();
    for (const raw of extract(game)) {
      const value = raw.trim();
      if (!value || seen.has(value)) continue;
      seen.add(value);
      const list = buckets.get(value);
      if (list) list.push(game);
      else buckets.set(value, [game]);
    }
  }

  let best: { label: string; matches: NotionGame[]; avgRating: number } | null = null;
  for (const [label, matches] of buckets.entries()) {
    if (matches.length < minCount) continue;
    const avgRating = matches.reduce((sum, game) => sum + (game.rating || 0), 0) / matches.length;
    if (
      !best ||
      matches.length > best.matches.length ||
      (matches.length === best.matches.length && avgRating > best.avgRating) ||
      (matches.length === best.matches.length && avgRating === best.avgRating && label.localeCompare(best.label, "zh-Hant") < 0)
    ) {
      best = { label, matches, avgRating };
    }
  }
  return best ? { label: best.label, matches: best.matches } : null;
}

export function buildSpotlightSlides(
  games: NotionGame[],
  items: SpotlightItem[],
  maxGamesPerSlide = 4
): SpotlightSlide[] {
  if (!items.length) return [];

  const slides: SpotlightSlide[] = [];
  for (const item of items) {
    const theme = collectionThemes.find(candidate => candidate.id === item.themeId);
    if (!theme) continue;
    const matches = spotlightCandidates(games, theme);
    if (!matches.length) continue;
    slides.push({
      id: theme.id,
      tone: theme.id,
      category: theme.category,
      title: theme.title,
      tabLabel: theme.title,
      description: theme.description,
      action: theme.action,
      totalCount: matches.length,
      games: selectSlideGames(matches, item.gameId, maxGamesPerSlide),
      target: { kind: "theme", theme },
    });
  }

  const ownedBase = games.filter(isOwnedBaseGame);
  const topMechanic = pickTopFacet(ownedBase, game => game.mechanics ?? []);
  if (topMechanic) {
    slides.push({
      id: `mechanic:${topMechanic.label}`,
      tone: "mechanic",
      category: "熱門機制",
      title: `機制焦點：${topMechanic.label}`,
      tabLabel: topMechanic.label,
      description: `館藏中最常出現的遊戲機制之一，收錄 ${topMechanic.matches.length} 款桌遊。`,
      action: `看「${topMechanic.label}」遊戲`,
      totalCount: topMechanic.matches.length,
      games: selectSlideGames(topMechanic.matches, null, maxGamesPerSlide),
      target: { kind: "mechanic", value: topMechanic.label },
    });
  }

  const topFeel = pickTopFacet(ownedBase, game => game.playFeel ?? []);
  if (topFeel) {
    slides.push({
      id: `feel:${topFeel.label}`,
      tone: "feel",
      category: "遊玩感受",
      title: `感受推薦：${topFeel.label}`,
      tabLabel: topFeel.label,
      description: `依館藏遊玩感受自動整理，共有 ${topFeel.matches.length} 款相近體驗。`,
      action: `看「${topFeel.label}」遊戲`,
      totalCount: topFeel.matches.length,
      games: selectSlideGames(topFeel.matches, null, maxGamesPerSlide),
      target: { kind: "feel", value: topFeel.label },
    });
  }

  const topDesigner = pickTopFacet(ownedBase, game => parseDesigners(game.designer));
  if (topDesigner) {
    slides.push({
      id: `designer:${topDesigner.label}`,
      tone: "designer",
      category: "作者專題",
      title: `作者專題：${topDesigner.label}`,
      tabLabel: topDesigner.label,
      description: `館藏共收錄 ${topDesigner.matches.length} 款這位作者的代表作。`,
      action: `看 ${topDesigner.label} 的作品`,
      totalCount: topDesigner.matches.length,
      games: selectSlideGames(topDesigner.matches, null, maxGamesPerSlide),
      target: { kind: "designer", value: topDesigner.label },
    });
  }

  return slides;
}
