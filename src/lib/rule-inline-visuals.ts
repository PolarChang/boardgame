import publishedRuleVisuals from "./published-rule-visuals.json";

export type InlineRuleVisualKind = "token" | "action" | "board" | "diagram";

export interface InlineRuleVisual {
  src: string;
  caption: string;
  alt: string;
  page: number;
  kind: InlineRuleVisualKind;
}

export const INLINE_VISUAL_KIND_LABELS: Record<InlineRuleVisualKind, string> = {
  token: "配件圖示",
  action: "行動圖解",
  board: "版圖區域",
  diagram: "流程示意",
};

const VISUAL_MAP = publishedRuleVisuals as Record<
  string,
  Record<string, InlineRuleVisual[]>
>;

/**
 * Return GitBook-style inline cropped visuals for a given game and block ID
 * (`TERM-*` or `RULE-*`). Returns an empty array when no visuals are mapped.
 */
export function getInlineRuleVisuals(
  gameId: string,
  blockId: string
): InlineRuleVisual[] {
  if (!gameId || !blockId) return [];
  const gameVisuals = VISUAL_MAP[gameId];
  if (!gameVisuals) return [];
  const list = gameVisuals[blockId];
  return Array.isArray(list) ? list : [];
}

/**
 * Return all block-to-visual mappings configured for a game.
 */
export function getAllInlineRuleVisualEntries(
  gameId: string
): Record<string, InlineRuleVisual[]> {
  if (!gameId) return {};
  return VISUAL_MAP[gameId] ?? {};
}
