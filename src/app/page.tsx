import { getCollectionGames } from "@/lib/collection-games";
import GameGallery from "@/components/GameGallery";
import type { NotionGame } from "@/lib/types";
import { readSpotlightSettings } from "@/lib/collection-spotlight-storage";

export const dynamic = "force-dynamic";

export default async function Home() {
  let games: NotionGame[] = [];
  let error: string | null = null;
  const spotlightSettings = readSpotlightSettings().catch(() => null);

  try {
    games = await getCollectionGames();
  } catch (e) {
    console.error("Failed to fetch games from Notion:", e);
    error = "暫時無法載入遊戲。請重新整理。";
  }

  if (error) {
    return (
      <div className="mx-auto max-w-7xl px-6 py-20 sm:px-8">
        <div className="rounded-sm border border-red-300 bg-red-50 p-6 text-center">
          <p className="text-lg text-red-800">{error}</p>
        </div>
      </div>
    );
  }

  return <GameGallery initialGames={games} initialSpotlightItems={(await spotlightSettings)?.items} />;
}
