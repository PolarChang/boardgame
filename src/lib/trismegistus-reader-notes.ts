import type { EditorialBlock, EditorialDocument } from "./editorial";

const game = "bgg-281442";
const source = "Board & Dice 2019 官方英文版（28 頁）";
const colorKey = "綠色→地、紅色→火、藍色→水、黑色→氣（玩家板黃色欄）";
const colorNote = `插卡請看元素圖示：${colorKey}。黑卡與黃欄的配色不同，但黑色不是任選欄位。`;
const faq: EditorialBlock = {
  kind: "FAQ",
  id: "FAQ-009",
  fields: {
    問題: "完成黑色實驗卡，是任選一個元素欄插入嗎？",
    答案: `不是。黑色固定插入氣欄（玩家板黃色欄）。四色對應：${colorKey}。若是該欄第一張完成的實驗，解鎖該欄 1 塊配方（Formula）並立刻放入寶庫（Vault）。原書第 17 頁。`,
    引用: "RULE-005, RULE-010",
    角色: "全部",
    人數: "1, 2, 3, 4",
    擴充: "基本遊戲",
    狀態: "已確認",
  },
};

export function addTrismegistusReaderNotes(gameId: string, document: EditorialDocument): EditorialDocument {
  if (gameId !== game || !document.blocks.some((b) => b.kind === "來源" && b.fields.版本 === source)) return document;
  const blocks = document.blocks.map((b) => {
    const body = b.fields.內容;
    if (b.kind !== "規則" || !body) return b;
    if (b.id === "RULE-005" && body.includes("滑入對應元素欄") &&
        !Object.values(b.fields).some((text) => /綠.{0,8}[地土].{0,45}紅.{0,8}火.{0,45}藍.{0,8}水.{0,45}黑.{0,8}[氣風]/.test(text.replace(/\s+/g, " ")))) {
      return { ...b, fields: { ...b.fields, 內容: body.replace(
        "將實驗卡滑入對應元素欄並立即領取卡面即時獎勵（右下角分數留待終局計算）；",
        `先領取卡面即時獎勵（右下角分數留待終局），再將卡滑入相符的元素欄。${colorNote}`,
      ) } };
    }
    if (b.id === "RULE-006" && !body.includes("元素圖示可從")) {
      return { ...b, fields: { ...b.fields, 內容: body + "\n\n出版著作是終局才翻開的淡色背卡，不是多人變體的成就卡。配對用的元素圖示可從三個地方取得：① 已完成並插入玩家板的實驗卡（含已完成的傑作）；② 目前仍裝在玩家板上的神器所印的元素圖示，翻面也算；③ 每條到第 12 階的精熟軌，各提供 1 個該軌元素。每個圖示只能分配給一張出版著作；同一張神器若有兩個圖示，可以拆開分配。只有全部圖示都配齊的著作才得分。原書第 3、11、20–21 頁。" } };
    }
    if (b.id === "RULE-003" && body.startsWith("1. 採集原料")) {
      return { ...b, fields: { ...b.fields, 內容:
        "骰面圖示：採原料看圖示，採精華看該骰面鍊金碗旁的精華標記，拿實驗卡看主圖板上同圖示的實驗區。骰身顏色：轉化看箭頭顏色，買神器看市場列顏色。充能神器不限制骰面或骰色。\n\n" +
        body.replace("6. 取得實驗卡（固定花 1 能量）：", "6. 取得實驗卡（固定花 1 能量，不看實驗卡的顏色）：") +
        "\n\n拿實驗和完成實驗是兩回事：拿卡要花能量並對骰面；完成手上的實驗是自己回合的免費行動，確認精熟需求並支付材料，不看骰面或骰色。",
      } };
    }
    return b;
  });
  if (blocks.some((b) => b.kind === "規則" && b.id === "RULE-005") &&
      !blocks.some((b) => b.kind === "FAQ" && (b.id === faq.id ||
        (b.fields.問題?.includes("黑色") && /氣欄|黃色欄/.test(b.fields.答案 ?? ""))))) {
    const lastFaq = blocks.reduce((last, block, index) => block.kind === "FAQ" ? index : last, -1);
    blocks.splice(lastFaq < 0 ? blocks.length : lastFaq + 1, 0, faq);
  }
  return { ...document, blocks };
}
