import { describe, expect, it } from "vitest";
import type { EditorialDocument } from "./editorial";
import { findTableSearchQuickAnswer } from "./rule-table-search";

const TRISMEGISTUS_DOC: EditorialDocument = {
  blocks: [
    {
      kind: "規則",
      id: "RULE-003",
      fields: {
        標題: "六大主行動總覽與執行限制",
        內容: "1. 採集原料（花 1+ 能量）：每 1 能量拿 1 個與骰面相同的原料放圓格。",
        PDF頁碼: "10-11",
        狀態: "已確認",
      },
    },
  ],
};

describe("findTableSearchQuickAnswer (Plane #24)", () => {
  it("answers_colloquial_mercury_gathering_queries_with_page_10_source", () => {
    for (const q of ["採汞", "採水銀", "採汞要花幾點？", "採水銀要幾點能量"]) {
      const hit = findTableSearchQuickAnswer("bgg-281442", TRISMEGISTUS_DOC, q);
      expect(hit, `expected hit for "${q}"`).not.toBeNull();
      expect(hit?.headline).toBe("採 1 個原料花 1 點能量");
      expect(hit?.sourceBlockId).toBe("RULE-003");
      expect(hit?.sourcePage).toBe(10);
    }
  });

  it("returns_null_for_unrelated_queries_without_forcing_matches", () => {
    for (const q of ["", "   ", "馬鈴薯", "火箭發射", "交易價格", "水銀", "轉化"]) {
      const hit = findTableSearchQuickAnswer("bgg-281442", TRISMEGISTUS_DOC, q);
      expect(hit, `expected null for "${q}"`).toBeNull();
    }
  });

  it("does_not_trigger_for_other_games_or_when_source_block_is_missing", () => {
    expect(findTableSearchQuickAnswer("harbor", TRISMEGISTUS_DOC, "採汞")).toBeNull();
    expect(findTableSearchQuickAnswer(undefined, TRISMEGISTUS_DOC, "採汞")).toBeNull();
    expect(findTableSearchQuickAnswer("bgg-281442", { blocks: [] }, "採汞")).toBeNull();
  });

  it("answers_yokohama_colloquial_queries_with_grounded_pages", () => {
    const yokohamaDoc: EditorialDocument = {
      blocks: [
        { kind: "規則", id: "RULE-001", fields: { 標題: "助手如何分放", PDF頁碼: "6" } },
        { kind: "規則", id: "RULE-003", fields: { 標題: "區域行動的力量怎麼算", PDF頁碼: "7" } },
        { kind: "規則", id: "RULE-005", fields: { 標題: "外國代理人何時可使用", PDF頁碼: "9" } },
      ],
    };
    expect(findTableSearchQuickAnswer("bgg-196340", yokohamaDoc, "助手怎麼放")?.sourcePage).toBe(6);
    expect(findTableSearchQuickAnswer("bgg-196340", yokohamaDoc, "力量上限幾點")?.sourcePage).toBe(7);
    expect(findTableSearchQuickAnswer("bgg-196340", yokohamaDoc, "外國代理人要付錢嗎")?.sourcePage).toBe(9);
    expect(findTableSearchQuickAnswer("bgg-196340", yokohamaDoc, "採汞")).toBeNull();
  });
});
