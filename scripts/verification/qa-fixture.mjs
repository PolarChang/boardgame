// Reader-approved case, independently checked against the local v1.2 PDF, page 16.
// This is a fixed answer replay, never model generation.
export const qaQuestion = "《Hegemony》基本遊戲（英文規則 v1.2）：某家公司已有罷工標記；到生產階段開始時，它的工資是第 3 級。這家公司這回合還會因罷工而跳過生產嗎？";
export const qaQuote = "At the start of the Production Phase, discard the Strike token from all Companies with Level 3 Wages.";
export const qaAnswer = "不會因為這枚罷工標記而跳過生產。生產階段開始時，應先棄掉所有工資第 3 級公司上的罷工標記。[1]\n\n這裡只判定這枚罷工標記是否仍會阻止生產；不代表該公司一定能生產，其他營運條件仍須符合。";
export function qaRelease(origin) {
  return { version: "qa-hegemony-v1.2-checked", document: { blocks: [
    { id: "DOC", kind: "文件", fields: { 遊戲: "Hegemony", 版本: "v1.2" } },
    { id: "S1", kind: "來源", fields: { 名稱: "Hegemony English Rulebook", 版本: "v1.2", PDF頁數: "40", 網址: `${origin}/verification-hegemony-source#page-16` } },
    { id: "R1", kind: "規則", fields: { 標題: "生產開始時的第 3 級工資與罷工", 大項: "進行遊戲", 原文: qaQuote, 內容: "生產階段開始時，棄掉所有工資第 3 級公司上的罷工標記。", 來源: "S1", PDF頁碼: "16", 章節: "How to Play — Working Class / Strike（續）", 狀態: "已確認" } },
  ] } };
}
export const qaSourceHtml = `<!doctype html><html lang="zh-TW"><meta charset="utf-8"><title>Hegemony v1.2 原書第 16 頁</title><style>body{font:18px/1.8 sans-serif;max-width:1100px;padding:16px;margin:auto}img{width:100%;height:auto}blockquote{border-left:2px solid #285c49;padding-left:16px}</style><section id="page-16"><h1>Hegemony v1.2 · PDF／印刷第 16 頁</h1><p>已核對本機原件，SHA-256：0a7bb709a5d2bf8774e5a48446b8f79211e08bb98fa0a0ffd75ef870b895d8b9</p><blockquote>${qaQuote}</blockquote><img src="/verification-hegemony-original.png" alt="Hegemony v1.2 原書第16頁，左欄上方為罷工續文"></section></html>`;
