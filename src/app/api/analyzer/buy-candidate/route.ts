import { loadBuyCandidate } from "../../../../lib/analyzer-buy-bgg-server";
import { parseBuyId } from "../../../../lib/analyzer-buy-comparison";

export const dynamic = "force-dynamic";

function reply(body: unknown, status: number) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const values = params.getAll("id");
  const id = values.length === 1 && [...params.keys()].every(key => key === "id")
    ? parseBuyId(values[0]) : null;
  if (id === null) return reply({ game: null, error: "請輸入有效的基本遊戲 BGG ID。" }, 400);
  try {
    const game = await loadBuyCandidate(id);
    if (game) return reply({ game }, 200);
  } catch {
    // Provider details and credentials must stay on the server.
  }
  return reply({ game: null, error: "目前無法確認這款基本遊戲，資料未知。" }, 503);
}
