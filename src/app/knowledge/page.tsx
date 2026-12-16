import { getCollectionGames } from "@/lib/collection-games";
import { fetchPublicKnowledgeGames } from "@/lib/site-discovery";
import KnowledgeLibraryClient from "./KnowledgeLibraryClient";

export const revalidate = 60;

export default async function KnowledgePage() {
  const collection = await getCollectionGames().catch(() => []);
  const initialGames = await fetchPublicKnowledgeGames(collection).catch(() => null);

  return (
    <KnowledgeLibraryClient
      initialGames={initialGames}
      initialCollection={collection.map((game) => ({
        pageId: game.pageId,
        name: game.name,
        chineseName: game.chineseName,
        designer: game.designer,
        image: game.image,
        minPlayers: game.minPlayers,
        maxPlayers: game.maxPlayers,
        playTime: game.playTime,
        complexity: game.complexity,
      }))}
    />
  );
}
