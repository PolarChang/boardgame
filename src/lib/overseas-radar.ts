export const expo = "https://www.youtube.com/watch?v=OPyea0CF4BY";
export const games = [
  { name: "Queen Alice", at: 1386, kind: "排隊觀察", summary: "展場出現排隊人潮。這段只提供人氣線索。" },
  { name: "Timespan", at: 1440, kind: "現場人氣", summary: "展後回顧提到 Timespan 受到關注，這段未提供試玩評價。" },
  { name: "Dice Arcana", at: 2697, kind: "玩法片段", summary: "這款骰子謎題要先擲骰再放置。放下特定骰子時，還得改動骰池中的另一顆。作者也喜歡它的美術。" },
];
export const rahdo = "https://www.youtube.com/watch?v=UDH-JQwC8wM&t=8335s";
export const ramblings = "https://www.youtube.com/watch?v=1tnV4owCWl8&t=263s";
export const bgg = "https://boardgamegeek.com/boardgame/462479";
export const clock = (s: number) => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].slice(s >= 3600 ? 0 : 1).map((v, i) => i ? String(v).padStart(2, "0") : String(v)).join(":");

export function source(raw: string) {
  const url = new URL(raw.trim().replaceAll("&amp;", "&"));
  if (!["https:", "http:"].includes(url.protocol)) throw Error("請貼上 BGG 或 YouTube 的原始連結。");
  const host = url.hostname.replace(/^(www\.|m\.)/, "");
  const id = host === "youtu.be" ? url.pathname.slice(1) : host === "youtube.com" ? (url.pathname === "/watch" ? url.searchParams.get("v") : url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)$/)?.[1]) : null;
  if (id && /^[\w-]{11}$/.test(id)) {
    const time = url.searchParams.get("t") ?? url.searchParams.get("start") ?? url.hash.slice(1).replace(/^t=/, "");
    const parts = time.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
    if (!parts) throw Error("時間戳格式無效。");
    const at = Number(parts[1] || 0)*3600 + Number(parts[2] || 0)*60 + Number(parts[3] || 0);
    return { key: "yt:"+id, at, url: "https://www.youtube.com/watch?v="+id+(at ? "&t="+at+"s" : "") };
  }
  const page = host === "boardgamegeek.com" && url.pathname.match(/^\/(boardgame|video)\/(\d+)(?:\/|$)/);
  if (page) return { key: page[1]+":"+page[2], at: 0, url: "https://boardgamegeek.com/"+page[1]+"/"+page[2] };
  throw Error("請提供 BGG 遊戲、BGG 影片或 YouTube 網址。");
}

export function excerpts(text: string) {
  const lines = text.replace(/\r/g, "").split("\n");
  const rows: string[] = [];
  let cue = "";
  for (const line of lines.map(value => value.trim())) {
    if (!line) { cue = ""; continue; }
    const start = line.match(/^\[?((?:\d+:)?\d{1,3}:\d{2})(?:[.,]\d+)?\]?\s*(.*)$/);
    if (start) {
      cue = start[1];
      if (start[2] && !start[2].startsWith("-->")) rows.push(cue+" "+start[2]);
    } else if (cue && !/^\d+$/.test(line)) rows.push(cue+" "+line);
  }
  return rows.join("\n");
}

export function claims(game: string) {
  const entry = games.find(g => g.name === game);
  const rows = entry ? [{ title: "The Dice Tower · "+entry.kind, text: entry.summary, links: [expo+"&t="+entry.at+"s"] }] : [];
  if (game === "Timespan") rows.push(
    { title: "遊戲資料", text: "BGG #462479。設計者對規則與設計意圖的說明待補。", links: [bgg] },
    { title: "評測者意見 · Rahdo", text: "喜歡玩家並行行動帶來的速度。", links: [rahdo] },
    { title: "評測者意見 · Board Gaming Ramblings", text: "肯定效率，也指出行動階段玩家彼此牽制較少。", links: [ramblings] },
    { title: "核心玩法 · 系統歸納", text: "評測談到玩家並行行動。完整回合與得分方式仍待設計者資料確認。", links: [rahdo, ramblings] },
    { title: "共識與分歧 · 系統歸納", text: "兩方均肯定效率。Ramblings 另提出互相牽制較少的取捨。", links: [rahdo, ramblings] },
    { title: "適合哪些團 · 系統歸納", text: "重視節奏的團可先試玩。偏好行動時彼此牽制的團，可先確認互動程度。", links: [rahdo, ramblings] }
  );
  return rows;
}
