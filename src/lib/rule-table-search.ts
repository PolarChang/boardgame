import type { EditorialDocument } from "@/lib/editorial";

export interface TableSearchQuickAnswer {
  id: string;
  headline: string;
  detail: string;
  sourceBlockId: string;
  sourcePage: number;
  editionLabel: string;
  /**
   * Extra source-backed query terms to merge into the normal search list
   * (e.g. searching "水銀" when user typed "採汞") without generating answers.
   */
  synonymQueries: string[];
}

interface TableSearchRuleEntry {
  id: string;
  gameId: string;
  requiredBlockId: string;
  sourcePage: number;
  editionLabel: string;
  headline: string;
  detail: string;
  synonymQueries: string[];
  /**
   * Normalized query matchers (case-insensitive, punctuation/whitespace stripped).
   * Must be specific so unrelated queries NEVER match.
   */
  match: (normalizedQuery: string) => boolean;
}

const TRISMEGISTUS_TABLE_SEARCH_RULES: TableSearchRuleEntry[] = [
  {
    id: "bgg-281442-gather-mercury",
    gameId: "bgg-281442",
    requiredBlockId: "RULE-003",
    sourcePage: 10,
    editionLabel: "2019 原書第 10 頁",
    headline: "採 1 個原料花 1 點能量",
    detail:
      "選擇「採集原料」主行動（RULE-003）：每花 1 點能量拿 1 個與骰面相同的原料放進實驗室圓格（水銀骰面即採水銀／汞；單次行動可連續花 1+ 點能量拿多個）。",
    synonymQueries: ["採集原料", "水銀"],
    match: (q) => {
      if (!q) return false;
      // Direct colloquial queries: 採汞, 採水銀, 採汞要花幾點, 採集水銀, 拿水銀要幾點, 採原料花幾點
      const mentionsMercuryOrRaw = /(?:汞|水銀|原料)/.test(q);
      const mentionsGatherOrCost = /(?:採|拿|獲得|花幾點|幾點|能量|成本|多少點)/.test(q);
      if (mentionsMercuryOrRaw && mentionsGatherOrCost) {
        return true;
      }
      return false;
    },
  },
];

export function normalizeTableSearchQuery(rawQuery: string): string {
  return rawQuery
    .trim()
    .toLowerCase()
    .replace(/[\s？?！!。，,、：:「」『』（）()]+/g, "");
}

/**
 * Resolve a source-backed pinned quick answer for a colloquial table-side query.
 * - Strictly scoped by `gameId` (currently only Trismegistus 2019: `bgg-281442`).
 * - Requires the cited `RULE-*` block to actually exist in the loaded `document`.
 * - Never generates or fabricates answers; returns `null` for unrelated queries.
 */
export function findTableSearchQuickAnswer(
  gameId: string | undefined,
  document: EditorialDocument,
  rawQuery: string,
): TableSearchQuickAnswer | null {
  if (!gameId) return null;
  const normalized = normalizeTableSearchQuery(rawQuery);
  if (!normalized) return null;

  for (const rule of TRISMEGISTUS_TABLE_SEARCH_RULES) {
    if (rule.gameId !== gameId) continue;
    if (!rule.match(normalized)) continue;
    const hasCitedBlock = document.blocks.some((b) => b.id === rule.requiredBlockId);
    if (!hasCitedBlock) continue;
    return {
      id: rule.id,
      headline: rule.headline,
      detail: rule.detail,
      sourceBlockId: rule.requiredBlockId,
      sourcePage: rule.sourcePage,
      editionLabel: rule.editionLabel,
      synonymQueries: rule.synonymQueries,
    };
  }
  return null;
}
