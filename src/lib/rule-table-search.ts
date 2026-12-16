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
  {
    id: "bgg-196340-assistant-placement",
    gameId: "bgg-196340",
    requiredBlockId: "RULE-001",
    sourcePage: 6,
    editionLabel: "原書第 6 頁",
    headline: "從手邊派 1 名助手到最多 3 個不同區域，或派 2 名到同一區",
    detail:
      "每派 1 名助手到有對手會長的區域，須付在場每位對手 1 日圓；不能派往運河，也不能直接從倉庫派（RULE-001）。",
    synonymQueries: ["助手", "分放"],
    match: (q) => /(?:助手|工人)/.test(q) && /(?:放|派|分放|幾名|幾個|付錢|費用|怎麼)/.test(q),
  },
  {
    id: "bgg-196340-power-cap",
    gameId: "bgg-196340",
    requiredBlockId: "RULE-003",
    sourcePage: 7,
    editionLabel: "原書第 7 頁",
    headline: "區域行動力量上限為 5 點（超過 6 點仍按 5 點結算）",
    detail:
      "自己的會長、每名助手、商店、商館及車站各提供 1 點力量，最多按 5 點結算；場上對手的商館各讓其所有者從銀行領 1 日圓（RULE-003）。",
    synonymQueries: ["力量", "區域行動"],
    match: (q) => /(?:力量|威力|點數)/.test(q) && /(?:上限|幾點|怎麼算|最高|超過|計算)/.test(q),
  },
  {
    id: "bgg-196340-foreign-agent",
    gameId: "bgg-196340",
    requiredBlockId: "RULE-005",
    sourcePage: 9,
    editionLabel: "原書第 9 頁",
    headline: "追加行動階段翻面使用（每回合限 1 次），進對手會長區免付錢",
    detail:
      "選一處有自己助手但沒有自己會長的區域，依序結算區域行動到收回助手；即使該區有對手會長也不必付錢（RULE-005 / FAQ-002）。",
    synonymQueries: ["外國代理人"],
    match: (q) => /(?:外國代理人|代理人|傭兵)/.test(q) && /(?:何時|什麼時候|付錢|怎麼用|幾次|對手)/.test(q),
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
