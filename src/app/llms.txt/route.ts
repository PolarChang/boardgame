import { getCollectionGames } from "@/lib/collection-games";
import { getDetailedPlayLogs } from "@/lib/notion";
import { buildLlmsTxt, fetchPublicKnowledgeGames } from "@/lib/site-discovery";

export const revalidate = 300;

export async function GET() {
  const [games, playLogs] = await Promise.all([
    getCollectionGames().catch(() => []),
    getDetailedPlayLogs().catch(() => []),
  ]);
  const knowledgeGames = (await fetchPublicKnowledgeGames(games).catch(() => null)) ?? [];

  const body = buildLlmsTxt({
    games,
    knowledgeGames,
    playLogs,
  });

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
    },
  });
}
