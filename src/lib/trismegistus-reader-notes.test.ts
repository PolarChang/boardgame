import { expect, it } from "vitest";
import { addTrismegistusReaderNotes as addNotes } from "./trismegistus-reader-notes";
import type { EditorialDocument } from "./editorial";

const base: EditorialDocument = { blocks: [
  { kind: "來源", id: "SRC-001", fields: { 版本: "Board & Dice 2019 官方英文版（28 頁）" } },
  { kind: "規則", id: "RULE-005", fields: { 內容: "將實驗卡滑入對應元素欄並立即領取卡面即時獎勵（右下角分數留待終局計算）；若是該欄第 1 張實驗，立刻免費解鎖該欄 1 片配方進寶庫。" } },
  { kind: "規則", id: "RULE-003", fields: { 內容: "1. 採集原料。6. 取得實驗卡（固定花 1 能量）：" } },
  { kind: "圖片", id: "PAGE-001", fields: { 資產: "unchanged" } },
] };
const text = (doc: EditorialDocument) => doc.blocks.find((b) => b.id === "RULE-005")?.fields.內容;
it("adds the four colors, one searchable FAQ, and separates drafting an experiment from completing it", () => {
  const notes = addNotes("bgg-281442", base);
  expect(text(notes)).toContain("綠色→地、紅色→火、藍色→水、黑色→氣（玩家板黃色欄）");
  expect(notes.blocks.filter((b) => b.kind === "FAQ")).toHaveLength(1);
  expect(notes.blocks.find((b) => b.kind === "FAQ")?.fields.問題).toContain("黑色");
  expect(notes.blocks.find((b) => b.id === "RULE-003")?.fields.內容).toContain("同圖示的實驗區");
  expect(notes.blocks.find((b) => b.id === "PAGE-001")).toBe(base.blocks[3]);
  expect(addNotes("bgg-281442", notes)).toEqual(notes);
});
it("leaves equivalent existing rule wording and other editions alone", () => {
  const other: EditorialDocument = { blocks: [
    base.blocks[0], { ...base.blocks[1], fields: { 內容: "綠→土、紅→火、藍→水、黑→風，滑入對應元素欄。" } },
  ] };
  expect(text(addNotes("bgg-281442", other))).toBe(text(other));
  expect(addNotes("other-game", base)).toBe(base);
});
