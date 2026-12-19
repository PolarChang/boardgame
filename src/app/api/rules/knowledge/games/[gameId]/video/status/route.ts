import { hasCollectionSession } from "@/lib/collection-session";
import {
  buildPrivateMediaHeaders,
  isPilotVideoAvailable,
  isPilotVideoGame,
} from "@/lib/rule-pilot-video";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ gameId: string }> };

export async function GET(request: Request, context: Context) {
  if (!(await hasCollectionSession(request))) {
    return Response.json(
      { available: false },
      { status: 401, headers: buildPrivateMediaHeaders() }
    );
  }

  const { gameId } = await context.params;
  if (!isPilotVideoGame(gameId)) {
    return Response.json(
      { available: false },
      { status: 200, headers: buildPrivateMediaHeaders() }
    );
  }

  const available = await isPilotVideoAvailable();
  return Response.json(
    { available },
    { status: 200, headers: buildPrivateMediaHeaders() }
  );
}
