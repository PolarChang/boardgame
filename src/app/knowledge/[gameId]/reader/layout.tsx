import type { Metadata } from "next";
import { decodeHtmlEntities } from "@/lib/game-display";
import { getGamesFromNotion } from "@/lib/notion";
import { fetchPublicKnowledgeGames } from "@/lib/site-discovery";

export async function generateMetadata({ params }: {
  params: Promise<{ gameId: string }>;
}): Promise<Metadata> {
  const { gameId } = await params;
  const [collection, published] = await Promise.all([
    getGamesFromNotion().catch(() => []),
    fetchPublicKnowledgeGames().catch(() => null),
  ]);
  const game = collection.find(game => `bgg-${game.bggId}` === gameId);
  const publicGame = published?.find(game => game.id === gameId);
  const name = decodeHtmlEntities(game?.chineseName || publicGame?.chineseName || game?.name || publicGame?.name).trim();
  return { title: name ? `${name} 規則` : "遊戲規則" };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
