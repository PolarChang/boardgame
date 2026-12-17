import { parseValidBestPlayers } from "./game-display";

// Local search vocabulary (BOARD-30), never used to overwrite catalogue titles.
export const aliases: Partial<Record<number, string>> = {
  462479: "時代縱橫",
  281442: "赫耳墨斯鍊金術",
};

const editions: Partial<Record<number, string>> = {
  300300: "1400", 302098: "1900", 302312: "2400", 313301: "時光擴充",
};

// Editorial suggestions, not measured teaching durations or popularity rankings.
export const occasions: Partial<Record<number, string>> = {
  68448: "多人同步選牌", 413246: "合作推理", 290236: "輕鬆拼畫",
  256065: "家庭拼圖", 478: "角色猜心", 256788: "圖片聯想聚會",
};

export function editionTitle(id: number, title: string) {
  return title === "推理事件簿" && editions[id] ? title + " · " + editions[id] : title;
}

export function catalogueType(id: number, type?: "Expansion" | "Base") {
  // Publisher confirmation https://luckyduckgames.com/global/game/296-chronicles-of-time
  return id === 313301 ? "Expansion" : type;
}

export const pollSource = (id: number) => "https://boardgamegeek.com/boardgame/" + id + "#polls";

export function recommendation(id: number, raw: string, min: number, max: number, source: string) {
  const confirmed = source === "BGG" || source === "館主";
  const valid = min > 0 && max >= min && parseValidBestPlayers(raw, min, max);
  // BOARD-31: a legal solo count is not evidence of a solo recommendation.
  const pending = id === 462479 && !confirmed;
  return {
    bestPlayers: valid && !pending ? raw : "",
    recommendationSource: !valid || pending ? "未確認" :
      source === "BGG" ? "社群推薦" : source === "館主" ? "館主推薦" : "館藏紀錄・來源待確認",
  };
}
