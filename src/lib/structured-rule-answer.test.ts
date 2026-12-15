import { describe, expect, it } from "vitest";
import type { KnowledgeAnswer } from "./knowledge-records";
import {
  buildStructuredRuleAnswer,
  parseNumberedSteps,
  type AnswerEvidenceEntry,
} from "./structured-rule-answer";

function makeEntry(overrides: Partial<AnswerEvidenceEntry["block"]["fields"]> = {}): AnswerEvidenceEntry {
  return {
    block: {
      kind: "規則",
      id: "RULE-004",
      fields: {
        大項: "進行遊戲",
        標題: "轉化材料、神器啟動與精熟軌",
        步驟: "1. 選實驗室上 1 個原料或精煉材料。 2. 付 1 枚精華或 1 個水銀。 3. 沿同色箭頭移至下一種精煉材料。",
        例外: "不可不走箭頭直接把原料原地升級成同名精煉材料。",
        原文: "Pay 1 Essence token or 1 Mercury.",
        PDF頁碼: "15-16",
        狀態: "已確認",
        ...overrides,
      },
    },
    sources: [],
    pages: [15, 16],
    quote: "Pay 1 Essence token or 1 Mercury.",
  };
}

describe("structured-rule-answer", () => {
  it("parses_inline_numbered_steps_verbatim", () => {
    expect(
      parseNumberedSteps("1. 選骰放能量軌。2. 消耗能量做主行動。3. 對手翻反應標記。")
    ).toEqual(["選骰放能量軌。", "消耗能量做主行動。", "對手翻反應標記。"]);
    expect(parseNumberedSteps("單句無編號說明")).toEqual([]);
  });

  it("builds_conclusion_steps_exceptions_and_scoring_table_from_grounded_entries", () => {
    const answer: KnowledgeAnswer = {
      answer: "轉化時必須沿同色箭頭並支付 1 精華或水銀。",
      citations: ["RULE-004", "RULE-006"],
      kind: "faq",
    };
    const entries: AnswerEvidenceEntry[] = [
      makeEntry(),
      {
        block: {
          kind: "規則",
          id: "RULE-006",
          fields: {
            大項: "計分與結束",
            標題: "輪末清理與第 3 輪終局計分",
            原文: "Once the third round has concluded, the game ends.",
            PDF頁碼: "20",
            狀態: "已確認",
          },
        },
        sources: [],
        pages: [20],
        quote: "Once the third round has concluded, the game ends.",
      },
    ];

    const view = buildStructuredRuleAnswer("bgg-281442", answer, entries);
    expect(view).not.toBeNull();
    expect(view?.conclusion).toBe(answer.answer);
    expect(view?.steps).toHaveLength(3);
    expect(view?.exceptions).toHaveLength(1);
    expect(view?.exceptions[0].pages).toEqual([15, 16]);
    expect(view?.scoringTable?.rows.length).toBeGreaterThanOrEqual(5);
  });

  it("falls_back_to_null_on_clarification_abstention_or_missing_evidence", () => {
    const entry = makeEntry();
    expect(
      buildStructuredRuleAnswer(
        "bgg-281442",
        { answer: "請補充人數與階段。", citations: ["RULE-004"], kind: "clarification" },
        [entry]
      )
    ).toBeNull();

    expect(
      buildStructuredRuleAnswer(
        "bgg-281442",
        { answer: "目前原文不足以判定。", citations: [], kind: "abstained" },
        []
      )
    ).toBeNull();

    expect(
      buildStructuredRuleAnswer(
        "bgg-281442",
        { answer: "直接回答。", citations: ["RULE-001"], kind: "faq" },
        [makeEntry({ 步驟: "", 例外: "", 限制: "" })]
      )
    ).toBeNull();
  });
});

it("preserves the answer and citations when evidence parsing throws", () => {
  const answer: KnowledgeAnswer = { answer: "完整原文", citations: ["RULE-004"], kind: "faq" };
  const entry = makeEntry();
  Object.defineProperty(entry, "block", { get() { throw new Error("invalid block"); } });
  expect(buildStructuredRuleAnswer(undefined, answer, [entry])).toBeNull();
  expect(answer).toEqual({ answer: "完整原文", citations: ["RULE-004"], kind: "faq" });
});
