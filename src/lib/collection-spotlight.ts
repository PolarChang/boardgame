import { z } from "zod";
import type { NotionGame } from "./types";

export const collectionThemes = [
  { id: "four", title: "四人聚會", description: "四個人都能一起玩的收藏。", action: "看適合四人的遊戲",
    matches: (game: NotionGame) => game.minPlayers > 0 && game.minPlayers <= 4 && game.maxPlayers >= 4 },
  { id: "quick", title: "半小時開一局", description: "從收藏找遊玩時間在 30 分鐘內的桌遊。", action: "看 30 分鐘內的遊戲",
    matches: (game: NotionGame) => game.playTime > 0 && game.playTime <= 30 },
] as const;

export type CollectionTheme = (typeof collectionThemes)[number];
export const spotlightItemsSchema = z.array(z.object({
  themeId: z.enum(["four", "quick"]),
  gameId: z.string().min(1).max(100).nullable(),
}).strict()).max(collectionThemes.length).refine(items => new Set(items.map(item => item.themeId)).size === items.length);

export type SpotlightItem = z.infer<typeof spotlightItemsSchema>[number];
export type SpotlightSettings = { items: SpotlightItem[]; revision: string | null };

export const defaultSpotlightItems: SpotlightItem[] = collectionThemes.map(theme => ({
  themeId: theme.id,
  gameId: null,
}));

export function spotlightCandidates(games: NotionGame[], theme: CollectionTheme) {
  return games.filter(game => game.ownership === "Owned" && game.type !== "Expansion" && theme.matches(game));
}
