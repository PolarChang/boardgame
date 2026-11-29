import { NextRequest, NextResponse } from "next/server";
import { Client } from "@notionhq/client";
import { XMLParser } from "fast-xml-parser";
import { authorizeCollection } from "@/lib/collection-session";
import { getGamesFromNotion, invalidateDashboardCache } from "@/lib/notion";
import { invalidateCache } from "@/lib/notion-cache";

/** GET: return list of all game names from Notion (same source as game wall) */
export async function GET() {
  try {
    const games = await getGamesFromNotion();
    const gameNames = games.map((g) => ({
      pageId: g.pageId,
      name: g.name,
      chineseName: g.chineseName,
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
    const response = await fetch(`https://boardgamegeek.com/xmlapi2/thing?id=${bggId}`, {
      headers: bggHeaders,
      redirect: "error",
    });
    if (!response.ok) return NextResponse.json({ error: "暫時無法讀取 BGG，請稍後重試。" }, { status: 502 });
    const xmlData = await response.text();
    const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "" });
    const json = parser.parse(xmlData);
    const item = json.items?.item;

    if (!item) return NextResponse.json({ error: "在 BGG 找不到這個遊戲。" }, { status: 404 });

    // 萃取資料
    const names = Array.isArray(item.name) ? item.name : [item.name];
    const primaryName = names.find((n: any) => n.type === "primary")?.value || "";
    const chineseName = names.find((n: any) => /[\u4e00-\u9fa5]/.test(n.value))?.value || "";
    const gameType = item.type === "boardgameexpansion" ? "Expansion" : item.type === "boardgame" ? "Base" : null;
    const page = await notion.pages.create({
      parent: { database_id: databaseId },
      properties: {
        "Game Title": { title: [{ text: { content: primaryName } }] },
        "BGG ID": { number: bggId },
        "Chinese Name": { rich_text: [{ text: { content: chineseName } }] },
        "Type": { select: gameType ? { name: gameType } : null },
        "Ownership": { select: { name: "Owned" } },
      },
    });

    invalidateCache("notion:main_games");
    invalidateDashboardCache();

    return NextResponse.json({ success: true, pageId: page.id, type: gameType }, { status: 200 });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "無法新增桌遊，請稍後重試。" }, { status: 500 });
  }
}
