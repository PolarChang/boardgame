import { z } from "zod";
import { decodeHtmlEntities, formatComplexity } from "./game-display";
import type { NotionGame } from "./types";

export const comparisonFields = ["人數", "時間", "難度", "玩家評分", "收藏筆記"] as const;
export type ComparisonField = typeof comparisonFields[number];
const candidate = z.object({
  id: z.string(), name: z.string(), revision: z.string().nullable(),
  values: z.object({人數:z.string(), 時間:z.string(), 難度:z.string(), 玩家評分:z.string(), 收藏筆記:z.string()}),
});
export const decisionSchema = z.object({
  id:z.string(), savedAt:z.string(), selected:z.string(), reason:z.string(),
  fields:z.array(z.enum(comparisonFields)), games:z.array(candidate),
});
export type Decision = z.infer<typeof decisionSchema>;
export const decisionPrefix = "collection-decision.v1.";
export const outcomePrefix = "collection-outcome.v1.";
export const outcomeSchema = z.object({decision:z.string(), savedAt:z.string(), text:z.string()});

export function candidateSnapshot(game: NotionGame) {
  return {
    id:game.pageId, name:decodeHtmlEntities(game.chineseName) || decodeHtmlEntities(game.name), revision:game.collectionRevision || null,
    values:{
      人數: game.minPlayers && game.maxPlayers ? `${game.minPlayers}–${game.maxPlayers} 人` : "未提供",
      時間: game.playTime ? `${game.playTime} 分鐘` : "未提供",
      難度: formatComplexity(game.complexity, "未提供"),
      玩家評分: game.rating ? String(game.rating) : "未提供",
      收藏筆記: decodeHtmlEntities(game.comment).trim() || "未提供",
    },
  };
}

export type Outcome = z.infer<typeof outcomeSchema>;

export function readDecisions(storage:Storage) {
  const decisions:Decision[] = [], results:Outcome[] = [];
  let invalid = false;
  for(let i=0;i<storage.length;i++) {
    const key=storage.key(i);
    if (!key || !(key.startsWith(decisionPrefix)||key.startsWith(outcomePrefix))) continue;
    try {
      const item=JSON.parse(storage.getItem(key) ?? "null");
      if(key.startsWith(decisionPrefix)) decisions.push(decisionSchema.parse(item));
      else results.push(outcomeSchema.parse(item));
    } catch { invalid=true; }
  }
  return {decisions,results,invalid};
}
