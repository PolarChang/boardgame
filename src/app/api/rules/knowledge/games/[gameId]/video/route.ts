import { hasCollectionSession } from "@/lib/collection-session";
import {
  buildPrivateMediaHeaders,
  isPilotVideoGame,
  streamPilotVideo,
} from "@/lib/rule-pilot-video";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Context = { params: Promise<{ gameId: string }> };

async function handleVideoRequest(request: Request, context: Context) {
  if (!(await hasCollectionSession(request))) {
    return Response.json(
      { error: "請先登入管理員。" },
      { status: 401, headers: buildPrivateMediaHeaders() }
    );
  }

  const { gameId } = await context.params;
  if (!isPilotVideoGame(gameId)) {
    return Response.json(
      { error: "此遊戲未啟用教學影片試點。" },
      { status: 404, headers: buildPrivateMediaHeaders() }
    );
  }

  return streamPilotVideo(request);
}

export const GET = handleVideoRequest;
export const HEAD = handleVideoRequest;
