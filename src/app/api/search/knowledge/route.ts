import { NextResponse } from "next/server";
import type { EditorialDocument } from "@/lib/editorial";
import { parseDesigners } from "@/lib/designer";
import { getGamesFromNotion } from "@/lib/notion";
import { getOrFetchCached, invalidateCache } from "@/lib/notion-cache";
import type { KnowledgeGameListResponse } from "@/lib/rules-knowledge";

export interface KnowledgeSearchEntry {
  title: string;
  topic: string;
  kind: string;
  content: string;
  href: string;
  designers?: string[];
}

export interface KnowledgeSearchResponse {
  entries: KnowledgeSearchEntry[];
  errors: string[];
}

const CACHE_KEY = "search:knowledge:public";
const LOCAL_NAMES: Record<string, string> = { "bgg-342942": "方舟動物園" };
const CONCURRENCY = 6;

async function buildKnowledgeSearchIndex(): Promise<KnowledgeSearchResponse> {
  const upstream = process.env.BOARDGAME_RULES_API_URL || "http://localhost:8000";
  const headers = {
    Accept: "application/json",
    "X-Rules-API-Key": process.env.RULES_API_KEY || "",
    "X-Knowledge-Admin": "",
  };

  const gamesResponse = await fetch(`${upstream}/api/knowledge/games`, {
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });

  if (!gamesResponse.ok) {
    throw new Error(`Rules knowledge API error: ${gamesResponse.status}`);
  }

  const data = (await gamesResponse.json()) as KnowledgeGameListResponse;
  const collection = await getGamesFromNotion().catch(() => []);
  const notionByKnowledgeId = new Map(
    collection.map((game) => [`bgg-${game.bggId}`, game])
  );

  const publishedGames = (data.games ?? [])
    .filter((game) => game.status === "published")
    .map((game) => {
      const notionGame = notionByKnowledgeId.get(game.id);
      const chineseName =
        notionGame?.chineseName?.trim() ||
        game.chineseName ||
        LOCAL_NAMES[game.id];
      const aliases = [
        ...new Set(
          [...(game.aliases ?? []), game.chineseName, LOCAL_NAMES[game.id]].filter(
            (name): name is string => Boolean(name)
          )
        ),
      ];
      const designers = [
        ...new Set([
          ...(Array.isArray(game.designer) ? game.designer.flatMap((d) => parseDesigners(d)) : []),
          ...parseDesigners(notionGame?.designer),
        ]),
      ];
      return { ...game, chineseName, aliases, designers };
    });

  const entries: KnowledgeSearchEntry[] = [];
  const errors: string[] = [];

  let cursor = 0;
  async function worker() {
    while (cursor < publishedGames.length) {
      const game = publishedGames[cursor++];
      const topic = game.chineseName || game.name;
      const href = `/knowledge/${encodeURIComponent(game.id)}/reader`;
      entries.push({
        title: topic,
        topic,
        kind: "規則書",
        content: [game.name, ...game.aliases, ...game.designers].join(" "),
        href,
        ...(game.designers.length ? { designers: game.designers } : {}),
      });

      try {
        const editorialResponse = await fetch(
          `${upstream}/api/knowledge/games/${encodeURIComponent(game.id)}/editorial`,
          {
            headers,
            cache: "no-store",
            signal: AbortSignal.timeout(15000),
          }
        );
        if (!editorialResponse.ok) {
          errors.push(topic);
          continue;
        }
        const { document } = (await editorialResponse.json()) as {
          document?: EditorialDocument;
        };
        for (const block of document?.blocks ?? []) {
          if (block.kind !== "規則" && block.kind !== "FAQ") continue;
          entries.push({
            title: block.fields.標題 || block.fields.問題 || block.id,
            topic,
            kind: block.kind,
            content: Object.values(block.fields).join(" "),
            href: `${href}?${new URLSearchParams({ block: block.id })}`,
            ...(game.designers.length ? { designers: game.designers } : {}),
          });
        }
      } catch {
        errors.push(topic);
      }
    }
  }

  const workerCount = Math.min(CONCURRENCY, publishedGames.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  return { entries, errors };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get("refresh") === "1") {
    invalidateCache(CACHE_KEY);
  }

  try {
    const result = await getOrFetchCached(CACHE_KEY, buildKnowledgeSearchIndex, {
      ttlMs: 60_000,
      staleTtlMs: 300_000,
    });
    if (result.errors.length > 0) {
      // Do not keep partial-failure snapshots cached so the next retry can recover.
      invalidateCache(CACHE_KEY);
    }
    return NextResponse.json(result, {
      headers: {
        "Cache-Control":
          result.errors.length > 0
            ? "private, no-store"
            : "public, max-age=30, stale-while-revalidate=300",
      },
    });
  } catch (error) {
    console.error("Failed to build knowledge search index:", error);
    return NextResponse.json(
      { error: "暫時無法讀取公開規則庫。" },
      { status: 502, headers: { "Cache-Control": "private, no-store" } }
    );
  }
}
