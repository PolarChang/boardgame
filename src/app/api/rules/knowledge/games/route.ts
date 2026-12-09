import { NextResponse } from "next/server";
import { verifyKnowledgeAdminMutation } from "@/lib/editorial-proxy-routes";
import { getGamesFromNotion } from "@/lib/notion";
import { knowledgeAdminKey } from "@/lib/editorial-session";
import type { KnowledgeGameInput, KnowledgeGameListResponse } from "@/lib/rules-knowledge";

const localNames: Record<string, string> = { "bgg-342942": "方舟動物園" };

const RULES_API_URL = process.env.KNOWLEDGE_PRIVATE_API_URL || process.env.BOARDGAME_RULES_API_URL || "http://localhost:8000";
const RULES_API_KEY = process.env.KNOWLEDGE_PRIVATE_API_URL ? process.env.KNOWLEDGE_PRIVATE_API_KEY : process.env.RULES_API_KEY;
const rulesHeaders = (headers: HeadersInit = {}) => ({
  ...headers,
  ...(RULES_API_KEY ? { "X-Rules-API-Key": RULES_API_KEY } : {}),
});

/**
 * Structured knowledge-base games. This deliberately differs from
 * `/api/rules/games`, which remains the legacy RAG game-name list used by the
 * existing rules-search page.
 */
export async function GET(request: Request) {
  const publicList = new URL(request.url).searchParams.get("public") === "1";
  try {
    const upstream = publicList ? process.env.BOARDGAME_RULES_API_URL || "http://localhost:8000" : RULES_API_URL;
    const response = await fetch(`${upstream}/api/knowledge/games`, {
      headers: publicList ? { Accept: "application/json", "X-Rules-API-Key": process.env.RULES_API_KEY || "" } : rulesHeaders({ Accept: "application/json", "X-Knowledge-Admin": request ? await knowledgeAdminKey(request) : "" }),
      cache: "no-store",
    });

    if (!response.ok) {
      return NextResponse.json(
        publicList ? { error: "暫時無法讀取公開規則庫。" } : { error: `Rules knowledge API error: ${response.status}`, detail: await response.text() },
        { status: response.status },
      );
    }

    const data = (await response.json()) as KnowledgeGameListResponse;
    let result = data;
    if (publicList) {
      const collection = await getGamesFromNotion().catch(() => []);
      const names = new Map(collection.map(game => [`bgg-${game.bggId}`, game.chineseName?.trim()]));
      result = { games: data.games.filter(game => game.status === "published").map(game => ({
        ...game,
        chineseName: names.get(game.id) || game.chineseName || localNames[game.id],
        aliases: [...new Set([...(game.aliases ?? []), game.chineseName, localNames[game.id]].filter((name): name is string => Boolean(name)))],
      })) };
    }
    return NextResponse.json(result, {
      headers: {
        "Cache-Control": publicList
          ? "public, s-maxage=60, stale-while-revalidate=600"
          : "private, no-store",
      },
    });
  } catch (error) {
    console.error("Failed to proxy rules knowledge games:", error);
    return NextResponse.json(
      { error: "Failed to connect to rules knowledge service" },
      { status: 502 },
    );
  }
}

export async function POST(request: Request) {
  const auth = verifyKnowledgeAdminMutation(request, await knowledgeAdminKey(request));
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers: { "Cache-Control": "private, no-store" } });
  }
  const game = await request.json().catch(() => null) as KnowledgeGameInput | null;

  if (!game || typeof game.id !== "string" || !game.id.trim() || typeof game.name !== "string" || !game.name.trim()) {
    return NextResponse.json({ error: "Game id and name are required" }, { status: 400 });
  }

  try {
    const response = await fetch(`${RULES_API_URL}/api/knowledge/games`, {
      method: "POST",
      headers: rulesHeaders({ Accept: "application/json", "Content-Type": "application/json", "X-Knowledge-Admin": auth.adminKey }),
      body: JSON.stringify(game),
      cache: "no-store",
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: `Rules knowledge API error: ${response.status}`, detail: await response.text() },
        { status: response.status },
      );
    }

    return NextResponse.json(await response.json());
  } catch (error) {
    console.error("Failed to proxy knowledge game creation:", error);
    return NextResponse.json({ error: "Failed to connect to rules knowledge service" }, { status: 502 });
  }
}
