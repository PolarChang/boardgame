import type { MetadataRoute } from "next";
import type { KnowledgeGameListResponse, KnowledgeGameSummary, KnowledgeRuleListResponse, KnowledgeRuleSummary } from "@/lib/rules-knowledge";
import type { NotionGame, PlayLog } from "@/lib/types";

export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://boardgame-olive.vercel.app"
).replace(/\/+$/, "");

const LOCAL_KNOWLEDGE_NAMES: Record<string, string> = {
  "bgg-342942": "方舟動物園",
};

export interface PublicRouteDescriptor {
  path: string;
  title: string;
  description: string;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority: number;
}

export const STATIC_PUBLIC_ROUTES: PublicRouteDescriptor[] = [
  {
    path: "/",
    title: "找遊戲（館藏桌遊牆）",
    description: "瀏覽所有收錄的桌遊館藏，依人數、時間、難度、BGG 評分、設計師與主題標籤篩選與比較。",
    changeFrequency: "daily",
    priority: 1.0,
  },
  {
    path: "/knowledge",
    title: "規則庫",
    description: "已發布的桌遊規則整理，每條規則附原書頁碼與逐字原文核對，供開桌教學與實戰查證。",
    changeFrequency: "daily",
    priority: 0.9,
  },
  {
    path: "/picks",
    title: "精選推薦",
    description: "主題選書與精選桌遊推薦清單。",
    changeFrequency: "weekly",
    priority: 0.8,
  },
  {
    path: "/dashboard",
    title: "戰績統計",
    description: "桌遊遊玩紀錄明細、玩家出賽與勝率統計總覽。",
    changeFrequency: "daily",
    priority: 0.8,
  },
  {
    path: "/radar",
    title: "海外桌遊雷達",
    description: "海外桌遊展覽情報與熱門新作趨勢觀察。",
    changeFrequency: "weekly",
    priority: 0.7,
  },
  {
    path: "/deep-dive",
    title: "深度解析",
    description: "重點桌遊機制深度評析與比較工作台。",
    changeFrequency: "weekly",
    priority: 0.7,
  },
  {
    path: "/search",
    title: "全站搜尋",
    description: "同時搜尋館藏桌遊與規則庫條文。",
    changeFrequency: "weekly",
    priority: 0.6,
  },
  {
    path: "/meet/index.html",
    title: "團務報名",
    description: "桌遊聚會開團時間、桌次與玩家報名名單。",
    changeFrequency: "daily",
    priority: 0.7,
  },
];

async function fetchJsonWithTimeout<T>(url: string, headers: HeadersInit, timeoutMs = 4000): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      headers,
      signal: controller.signal,
      next: { revalidate: 60 },
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchPublicKnowledgeGames(
  collection: Pick<NotionGame, "bggId" | "chineseName">[] = [],
): Promise<KnowledgeGameSummary[] | null> {
  const upstream = process.env.BOARDGAME_RULES_API_URL;
  if (!upstream) return null;

  const data = await fetchJsonWithTimeout<KnowledgeGameListResponse>(
    `${upstream.replace(/\/+$/, "")}/api/knowledge/games`,
    {
      Accept: "application/json",
      ...(process.env.RULES_API_KEY ? { "X-Rules-API-Key": process.env.RULES_API_KEY } : {}),
    },
  );
  if (!data || !Array.isArray(data.games)) return null;

  const names = new Map(
    collection
      .filter((game) => game.bggId)
      .map((game) => [`bgg-${game.bggId}`, game.chineseName?.trim()]),
  );

  return data.games
    .filter((game) => game.status === "published")
    .map((game) => {
      const chineseName = names.get(game.id) || game.chineseName || LOCAL_KNOWLEDGE_NAMES[game.id];
      const aliases = [
        ...new Set(
          [...(game.aliases ?? []), game.chineseName, LOCAL_KNOWLEDGE_NAMES[game.id]].filter(
            (name): name is string => Boolean(name),
          ),
        ),
      ];
      return { ...game, chineseName, aliases };
    });
}

export async function fetchPublicKnowledgeRules(gameId: string): Promise<KnowledgeRuleSummary[] | null> {
  if (process.env.KNOWLEDGE_LOCAL_ONLY === "true") return null;
  const upstream = process.env.BOARDGAME_RULES_API_URL;
  if (!upstream) return null;

  const data = await fetchJsonWithTimeout<KnowledgeRuleListResponse>(
    `${upstream.replace(/\/+$/, "")}/api/knowledge/games/${encodeURIComponent(gameId)}/rules?limit=1000`,
    {
      Accept: "application/json",
      ...(process.env.RULES_API_KEY ? { "X-Rules-API-Key": process.env.RULES_API_KEY } : {}),
    },
  );
  if (!data || !Array.isArray(data.rules)) return null;
  return data.rules;
}

export function buildSitemapEntries(options: {
  siteUrl?: string;
  games: Pick<NotionGame, "pageId" | "collectionRevision">[];
  knowledgeGames: Pick<KnowledgeGameSummary, "id" | "updated_at">[];

}): MetadataRoute.Sitemap {
  const baseUrl = (options.siteUrl || SITE_URL).replace(/\/+$/, "");
  const crawlExcluded = new Set(["/dashboard", "/search", "/meet/index.html", "/deep-dive"]);
  function knownDate(value?: string) {
    return value && /^\d{4}-\d{2}-\d{2}(?:T|$)/.test(value) && Number.isFinite(Date.parse(value)) ? value : undefined;
  }
  const dates = options.games.flatMap(game => {
    const date = knownDate(game.collectionRevision);
    return date ? [date] : [];
  }).sort((a, b) => Date.parse(b) - Date.parse(a));
  const entries: MetadataRoute.Sitemap = [];
  const seen = new Set<string>();

  const push = (entry: MetadataRoute.Sitemap[number]) => {
    if (seen.has(entry.url)) return;
    seen.add(entry.url);
    entries.push(entry);
  };

  for (const route of STATIC_PUBLIC_ROUTES) {
    if (crawlExcluded.has(route.path)) continue;
    // Don't substitute sitemap generation time for untracked content revisions.
    const date = route.path === "/" ? dates[0] : route.path === "/radar" ? "2026-12-04" : undefined;
    push({
      url: `${baseUrl}${route.path}`,
      ...(date ? { lastModified: date } : {}),
      changeFrequency: route.changeFrequency,
      priority: route.priority,
    });
  }

  for (const game of options.games) {
    if (!game.pageId) continue;
    const date = knownDate(game.collectionRevision);
    push({
      url: `${baseUrl}/games/${encodeURIComponent(game.pageId)}`,
      ...(date ? { lastModified: date } : {}),
      changeFrequency: "weekly",
      priority: 0.7,
    });
  }

  for (const kGame of options.knowledgeGames) {
    if (!kGame.id) continue;
    const encodedId = encodeURIComponent(kGame.id);
    const date = knownDate(kGame.updated_at);
    push({
      url: `${baseUrl}/knowledge/${encodedId}`,
      ...(date ? { lastModified: date } : {}),
      changeFrequency: "weekly",
      priority: 0.8,
    });
    push({
      url: `${baseUrl}/knowledge/${encodedId}/reader`,
      changeFrequency: "weekly",
      priority: 0.8,
    });
  }

  return entries;
}

function formatGameLine(baseUrl: string, game: NotionGame): string {
  const title = game.chineseName
    ? `${game.chineseName} (${game.name})`
    : game.name;
  const meta: string[] = [];
  if (game.minPlayers && game.maxPlayers) {
    meta.push(game.minPlayers === game.maxPlayers ? `${game.minPlayers}人` : `${game.minPlayers}-${game.maxPlayers}人`);
  }
  if (game.playTime) meta.push(`${game.playTime}分鐘`);
  if (game.complexity) meta.push(`難度 ${game.complexity.toFixed(1)}`);
  if (game.rating) meta.push(`BGG ${game.rating.toFixed(1)}`);
  if (game.designer) meta.push(`設計師：${game.designer}`);
  const metaText = meta.length > 0 ? ` — ${meta.join(" / ")}` : "";
  return `- ${title}${metaText} | ${baseUrl}/games/${encodeURIComponent(game.pageId)}`;
}

export function buildLlmsTxt(options: {
  siteUrl?: string;
  games: NotionGame[];
  knowledgeGames: KnowledgeGameSummary[];
  playLogs: PlayLog[];
}): string {
  const baseUrl = (options.siteUrl || SITE_URL).replace(/\/+$/, "");
  const lines: string[] = [
    "# 桌遊拾間（BoardGameGeek Collection & Rules Library）",
    "",
    `> 網站首頁：${baseUrl}/`,
    `> Sitemap：${baseUrl}/sitemap.xml`,
    "> 桌遊拾間提供桌遊館藏查詢、詳細介紹、原書對照規則庫、戰績統計、精選推薦、海外桌遊雷達、深度解析與團務報名。",
    "",
    "## 網站功能與公開頁面",
    "",
    ...STATIC_PUBLIC_ROUTES.map(
      (route) => `- ${route.title}：${baseUrl}${route.path} — ${route.description}`,
    ),
    "",
    `## 規則庫（已發布 ${options.knowledgeGames.length} 款）`,
    "",
  ];

  if (options.knowledgeGames.length === 0) {
    lines.push(`- 請查看規則庫首頁：${baseUrl}/knowledge`);
  } else {
    for (const kGame of options.knowledgeGames) {
      const label = kGame.chineseName && kGame.chineseName !== kGame.name
        ? `${kGame.chineseName} (${kGame.name})`
        : kGame.name;
      const encodedId = encodeURIComponent(kGame.id);
      lines.push(
        `- ${label} | 規則總覽：${baseUrl}/knowledge/${encodedId} | 正式閱讀器：${baseUrl}/knowledge/${encodedId}/reader`,
      );
    }
  }

  lines.push("", "## 戰績統計摘要", "");
  if (options.playLogs.length === 0) {
    lines.push(`- 戰績統計頁：${baseUrl}/dashboard`);
  } else {
    const uniqueGames = new Set(options.playLogs.map((log) => log.gameName)).size;
    const playerCounts = new Map<string, { plays: number; wins: number }>();
    for (const log of options.playLogs) {
      for (const player of log.players) {
        const current = playerCounts.get(player.name) ?? { plays: 0, wins: 0 };
        current.plays += 1;
        if (player.isWinner) current.wins += 1;
        playerCounts.set(player.name, current);
      }
    }
    const topPlayers = [...playerCounts.entries()]
      .sort((a, b) => b[1].plays - a[1].plays || b[1].wins - a[1].wins)
      .slice(0, 8)
      .map(([name, stats]) => `${name}（${stats.plays}場 / ${stats.wins}勝）`)
      .join("、");
    lines.push(
      `- 累計遊玩紀錄：${options.playLogs.length} 場（涵蓋 ${uniqueGames} 款桌遊）`,
      `- 活躍玩家：${topPlayers || "尚無玩家紀錄"}`,
      `- 完整戰績與明細：${baseUrl}/dashboard`,
    );
  }

  lines.push("", `## 館藏桌遊清單（共 ${options.games.length} 款）`, "");
  if (options.games.length === 0) {
    lines.push(`- 請查看館藏首頁：${baseUrl}/`);
  } else {
    for (const game of options.games) {
      lines.push(formatGameLine(baseUrl, game));
    }
  }

  lines.push("");
  return lines.join("\n");
}
