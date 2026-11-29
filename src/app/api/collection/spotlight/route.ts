import { z } from "zod";
import { hasCollectionSession, sameCollectionOrigin } from "@/lib/collection-session";
import { collectionThemes, spotlightCandidates, spotlightItemsSchema } from "@/lib/collection-spotlight";
import { readSpotlightSettings, saveSpotlightSettings } from "@/lib/collection-spotlight-storage";
import { getGamesFromNotion } from "@/lib/notion";

const payload = z.object({ items: spotlightItemsSchema, revision: z.string().min(1).max(256).nullable() }).strict();
const reply = (data: object, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

export async function GET(request: Request) {
  if (!await hasCollectionSession(request)) return reply({ error: "請先登入管理員。" }, 401);
  try {
    return reply(await readSpotlightSettings());
  } catch {
    return reply({ error: "暫時無法讀取精選設定。" }, 503);
  }
}

export async function PUT(request: Request) {
  if (!sameCollectionOrigin(request)) return reply({ error: "請從本站操作。" }, 403);
  if (!await hasCollectionSession(request)) return reply({ error: "請先登入管理員。" }, 401);
  const parsed = payload.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply({ error: "精選設定格式錯誤。" }, 400);
  const { items, revision } = parsed.data;
  try {
    const selected = items.filter(item => item.gameId !== null);
    if (selected.length) {
      const games = await getGamesFromNotion();
      const invalid = selected.some(item => {
        const theme = collectionThemes.find(candidate => candidate.id === item.themeId)!;
        return !spotlightCandidates(games, theme).some(game => game.pageId === item.gameId);
      });
      if (invalid) return reply({ error: "選擇的桌遊已不符合主題，請重新選擇封面。" }, 422);
    }
    const saved = await saveSpotlightSettings(items, revision);
    return saved ? reply(saved) : reply({ error: "精選設定已被更新，請重新載入後再儲存。" }, 409);
  } catch {
    return reply({ error: "暫時無法儲存精選設定，請稍後再試。" }, 503);
  }
}
