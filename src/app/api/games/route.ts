import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { Client } from "@notionhq/client";
import type { CreatePageParameters } from "@notionhq/client/build/src/api-endpoints";
import { XMLParser } from "fast-xml-parser";
import { pollSource } from "@/lib/catalogue-notes";
import { decodeHtmlEntities, parseValidBestPlayers } from "@/lib/game-display";
import { authorizeCollection } from "@/lib/collection-session";
import { getGamesFromNotion, invalidateDashboardCache } from "@/lib/notion";
import { invalidateCache } from "@/lib/notion-cache";

function asArray<T>(value: T | T[] | undefined | null): T[] {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

function toPositiveNumber(value: unknown): number | null {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function parseBestPlayers(item: Record<string, unknown>, minPlayers?: number, maxPlayers?: number): string {
  const polls = asArray(item.poll as Record<string, unknown> | Record<string, unknown>[]);
  const suggested = polls.find((p) => p.name === "suggested_numplayers");
  if (!suggested) return "";
  const results = asArray(suggested.results as Record<string, unknown> | Record<string, unknown>[]);
  let maxVotes = 0;
  let best = "";
  for (const result of results) {
    const numPlayers = String(result.numplayers ?? "").trim();
    if (!minPlayers || !maxPlayers || minPlayers > maxPlayers ||
        !/^\d+\+?$/.test(numPlayers) || Number(numPlayers.replace("+", "")) < minPlayers ||
        !parseValidBestPlayers(numPlayers, minPlayers, maxPlayers)) {
      console.warn("略過超出可玩範圍或範圍不明的推薦人數", numPlayers, minPlayers, maxPlayers);
      continue;
    }
    const entries = asArray(result.result as Record<string, unknown> | Record<string, unknown>[]);
    const bestEntry = entries.find((r) => r.value === "Best");
    const votes = Number(bestEntry?.numvotes ?? 0);
    if (Number.isFinite(votes) && votes > maxVotes) {
      maxVotes = votes;
      best = numPlayers;
    }
  }
  return best;
}

function extractLinkValues(item: Record<string, unknown>, linkType: string, limit?: number): string[] {
  const links = asArray(item.link as Record<string, unknown> | Record<string, unknown>[]);
  const seen = new Set<string>();
  const values: string[] = [];
  for (const link of links) {
    if (link.type !== linkType) continue;
    const value = String(link.value ?? "").trim();
    if (!value || seen.has(value)) continue;
    seen.add(value);
    values.push(value);
    if (limit && values.length >= limit) break;
  }
  return values;
}

/** GET: return list of all game names from Notion (same source as game wall) */
export async function GET() {
  try {
    const games = await getGamesFromNotion();
    const gameNames = games.map((g) => ({
      pageId: g.pageId,
      name: g.name,
      chineseName: g.chineseName,
      designer: g.designer,
      description: g.description,
      comment: g.comment,
      image: g.image,
      ownership: g.ownership,
      type: g.type,
      playTime: g.playTime,
      minPlayers: g.minPlayers,
      maxPlayers: g.maxPlayers,
      complexity: g.complexity,
      scoreFields: g.scoreFields,
      victoryConditions: g.victoryConditions,
    })).sort((a, b) => a.name.localeCompare(b.name));
    return NextResponse.json(gameNames);
  } catch (error) {
    console.error("Failed to fetch games:", error);
    return NextResponse.json(
      { error: "Failed to fetch games" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const adminPassword = process.env.ADMIN_PASSWORD;
  const databaseId = process.env.NOTION_DATABASE_ID;
  const notionToken = process.env.NOTION_TOKEN;

  if (!adminPassword || !databaseId || !notionToken) {
    return NextResponse.json({ error: "Server configuration error" }, { status: 500 });
  }

  const body = await req.json().catch(() => null);
  if (!(await authorizeCollection(req, body?.password))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const bggIdText = typeof body?.bggId === "string" || typeof body?.bggId === "number"
    ? String(body.bggId).trim() : "";
  const bggId = Number(bggIdText);
  if (!/^\d+$/.test(bggIdText) || !Number.isSafeInteger(bggId) || bggId <= 0) {
    return NextResponse.json({ error: "請輸入有效的 BGG ID（正整數）。" }, { status: 400 });
  }

  try {
    const notion = new Client({ auth: notionToken });
    const existing = await notion.databases.query({
      database_id: databaseId,
      filter: { property: "BGG ID", number: { equals: bggId } },
      page_size: 1,
    });
    if (existing.results.length) {
      return NextResponse.json({ error: "這個 BGG ID 已在遊戲庫中。" }, { status: 409 });
    }
    const bggHeaders = new Headers({ Accept: "application/xml, text/xml, */*" });
    if (process.env.BGG_AUTH_VALUE) bggHeaders.set("Authorization", process.env.BGG_AUTH_VALUE);
    const response = await fetch(`https://boardgamegeek.com/xmlapi2/thing?id=${bggId}&stats=1`, {
      headers: bggHeaders,
      redirect: "error",
    });
    if (!response.ok) return NextResponse.json({ error: "暫時無法讀取 BGG，請稍後重試。" }, { status: 502 });
    const xmlData = await response.text();
    const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "" });
    const json = parser.parse(xmlData);
    const item = json.items?.item as Record<string, unknown> | undefined;

    if (!item) return NextResponse.json({ error: "在 BGG 找不到這個遊戲。" }, { status: 404 });

    // 萃取資料
    const names = asArray(item.name as Record<string, string> | Record<string, string>[]);
    const primaryName = decodeHtmlEntities(names.find((n) => n.type === "primary")?.value || names[0]?.value);
    const chineseName = decodeHtmlEntities(names.find((n) => /[\u4e00-\u9fa5]/.test(decodeHtmlEntities(n.value)))?.value);
    const gameType = item.type === "boardgameexpansion" ? "Expansion" : item.type === "boardgame" ? "Base" : null;
    const image = typeof item.image === "string" ? item.image.trim() : "";
    const minPlayers = toPositiveNumber((item.minplayers as Record<string, unknown> | undefined)?.value);
    const maxPlayers = toPositiveNumber((item.maxplayers as Record<string, unknown> | undefined)?.value);
    const playTime = toPositiveNumber((item.playingtime as Record<string, unknown> | undefined)?.value);
    const bestPlayers = parseBestPlayers(item, minPlayers ?? undefined, maxPlayers ?? undefined);
    const ratings = (item.statistics as Record<string, unknown> | undefined)?.ratings as
      | Record<string, unknown>
      | undefined;
    const complexity = toPositiveNumber((ratings?.averageweight as Record<string, unknown> | undefined)?.value);
    const rating = toPositiveNumber((ratings?.average as Record<string, unknown> | undefined)?.value);
    const designers = extractLinkValues(item, "boardgamedesigner").join(", ").slice(0, 2000);
    const publishers = extractLinkValues(item, "boardgamepublisher", 3).join(", ").slice(0, 2000);

    const properties: CreatePageParameters["properties"] = {
      "Game Title": { title: [{ text: { content: primaryName } }] },
      "BGG ID": { number: bggId },
      "BGG Link": { url: `https://boardgamegeek.com/boardgame/${bggId}` },
      "Chinese Name": { rich_text: [{ text: { content: chineseName } }] },
      "Type": { select: gameType ? { name: gameType } : null },
      "Ownership": { select: { name: "Owned" } },
      ...(image
        ? { "Cover Image": { files: [{ name: "cover", type: "external", external: { url: image } }] } }
        : {}),
      ...(minPlayers !== null ? { "Min Players": { number: minPlayers } } : {}),
      ...(maxPlayers !== null ? { "Max Players": { number: maxPlayers } } : {}),
      ...(bestPlayers ? { "Best Player Count": { rich_text: [{ text: { content: bestPlayers, link: { url: pollSource(bggId) } } }] } } : {}),
      ...(playTime !== null ? { Playtime: { number: playTime } } : {}),
      ...(complexity !== null ? { Complexity: { number: complexity } } : {}),
      ...(rating !== null ? { "BGG Rating": { number: rating } } : {}),
      ...(designers ? { Designer: { rich_text: [{ text: { content: designers } }] } } : {}),
      ...(publishers ? { Publisher: { rich_text: [{ text: { content: publishers } }] } } : {}),
    };

    const page = await notion.pages.create({
      parent: { database_id: databaseId },
      properties,
    });

    invalidateCache("notion:main_games");
    invalidateDashboardCache();
    try { revalidatePath("/"); } catch {}

    return NextResponse.json({ success: true, pageId: page.id, type: gameType }, { status: 200 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "無法新增桌遊，請稍後重試。" }, { status: 500 });
  }
}
