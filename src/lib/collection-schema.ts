import type { NotionGame } from "./types";

export type CollectionAuditField =
  | "chineseName"
  | "bestPlayers"
  | "publisher"
  | "minPlayers"
  | "maxPlayers"
  | "playTime"
  | "complexity"
  | "image";

export const COLLECTION_AUDIT_FIELDS: readonly CollectionAuditField[] = [
  "chineseName",
  "bestPlayers",
  "publisher",
  "minPlayers",
  "maxPlayers",
  "playTime",
  "complexity",
  "image",
] as const;

export interface GameSchemaIssue {
  pageId: string;
  bggId: number;
  name: string;
  missingFields: CollectionAuditField[];
}

export interface CollectionSchemaAuditReport {
  totalGames: number;
  gamesWithIssues: number;
  missingCounts: Record<CollectionAuditField, number>;
  issues: GameSchemaIssue[];
}

export interface CollectionFieldPatch {
  matchName: string;
  chineseName: string;
  bestPlayers: string;
  publisher: string;
}

export const NEW_FOUR_GAME_PATCHES: readonly CollectionFieldPatch[] = [
  {
    matchName: "Gentes",
    chineseName: "文明脈動",
    bestPlayers: "3",
    publisher: "Spielworxx",
  },
  {
    matchName: "Tesla vs. Edison: War of Currents",
    chineseName: "電流大戰：特斯拉與愛迪生",
    bestPlayers: "4",
    publisher: "Artana",
  },
  {
    matchName: "Nusfjord",
    chineseName: "努斯峽灣",
    bestPlayers: "3",
    publisher: "Lookout Games",
  },
  {
    matchName: "Evacuation",
    chineseName: "星際撤離",
    bestPlayers: "3",
    publisher: "Delicious Games",
  },
] as const;

export function getMissingGameFields(game: NotionGame): CollectionAuditField[] {
  const missing: CollectionAuditField[] = [];
  if (!game.chineseName?.trim()) missing.push("chineseName");
  if (!game.bestPlayers?.trim()) missing.push("bestPlayers");
  if (!game.publisher?.trim()) missing.push("publisher");
  if (!game.minPlayers || game.minPlayers <= 0) missing.push("minPlayers");
  if (!game.maxPlayers || game.maxPlayers <= 0) missing.push("maxPlayers");
  if (!game.playTime || game.playTime <= 0) missing.push("playTime");
  if (!game.complexity || game.complexity <= 0) missing.push("complexity");
  if (!game.image?.trim()) missing.push("image");
  return missing;
}

export function auditCollectionSchema(
  games: readonly NotionGame[]
): CollectionSchemaAuditReport {
  const missingCounts: Record<CollectionAuditField, number> = {
    chineseName: 0,
    bestPlayers: 0,
    publisher: 0,
    minPlayers: 0,
    maxPlayers: 0,
    playTime: 0,
    complexity: 0,
    image: 0,
  };

  const issues: GameSchemaIssue[] = [];

  for (const game of games) {
    const missingFields = getMissingGameFields(game);
    if (missingFields.length > 0) {
      issues.push({
        pageId: game.pageId,
        bggId: game.bggId,
        name: game.name,
        missingFields,
      });
      for (const field of missingFields) {
        missingCounts[field] += 1;
      }
    }
  }

  return {
    totalGames: games.length,
    gamesWithIssues: issues.length,
    missingCounts,
    issues,
  };
}

export interface PlannedGamePatch {
  pageId: string;
  bggId: number;
  name: string;
  updates: Partial<Pick<NotionGame, "chineseName" | "bestPlayers" | "publisher">>;
}

/**
 * Compute non-destructive updates for target games (only populates currently blank fields).
 */
export function planCollectionPatches(
  games: readonly NotionGame[],
  patches: readonly CollectionFieldPatch[] = NEW_FOUR_GAME_PATCHES
): PlannedGamePatch[] {
  const planned: PlannedGamePatch[] = [];

  for (const patch of patches) {
    const target = games.find(
      (g) => g.name.trim().toLowerCase() === patch.matchName.trim().toLowerCase()
    );
    if (!target) continue;

    const updates: PlannedGamePatch["updates"] = {};
    if (!target.chineseName?.trim() && patch.chineseName.trim()) {
      updates.chineseName = patch.chineseName.trim();
    }
    if (!target.bestPlayers?.trim() && patch.bestPlayers.trim()) {
      updates.bestPlayers = patch.bestPlayers.trim();
    }
    if (!target.publisher?.trim() && patch.publisher.trim()) {
      updates.publisher = patch.publisher.trim();
    }

    if (Object.keys(updates).length > 0) {
      planned.push({
        pageId: target.pageId,
        bggId: target.bggId,
        name: target.name,
        updates,
      });
    }
  }

  return planned;
}
