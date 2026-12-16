import type { MetadataRoute } from "next";
import { getCollectionGames } from "@/lib/collection-games";
import { buildSitemapEntries, fetchPublicKnowledgeGames } from "@/lib/site-discovery";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const games = await getCollectionGames().catch(() => []);
  const knowledgeGames = (await fetchPublicKnowledgeGames(games).catch(() => null)) ?? [];

  return buildSitemapEntries({
    games,
    knowledgeGames,
  });
}
