import Workspace from "./workspace";
import { games } from "@/lib/overseas-radar";

export default async function DeepDive({ searchParams }: { searchParams: Promise<{game?: string; at?: string}> }) {
  const params = await searchParams;
  const game = games.find(g => g.name === params.game);
  return <Workspace key={game?.name} initial={game?.name ?? "Timespan"} fromRadar={Boolean(game && Number(params.at) === game.at)} />;
}
