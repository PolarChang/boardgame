import { NextResponse } from "next/server";
import { verifyKnowledgeAdminMutation, verifyKnowledgeAdminUpstream } from "@/lib/editorial-proxy-routes";
import { knowledgeAdminKey } from "@/lib/editorial-session";

export async function POST(request: Request, context: { params: Promise<{ gameId: string }> }) {
  if (process.env.KNOWLEDGE_LOCAL_ONLY === "true") return NextResponse.json({ error: "已切換地端處理，請使用規則整理頁的本機匯入與問答。", code: "local_only" }, { status: 410 });
  const auth = verifyKnowledgeAdminMutation(request, await knowledgeAdminKey(request));
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers: { "Cache-Control": "private, no-store" } });
  }
  const { gameId } = await context.params;
  const upstreamAuth = await verifyKnowledgeAdminUpstream(gameId, auth.adminKey, "rulebooks/import");
  if (!upstreamAuth.ok) {
    return NextResponse.json({ error: upstreamAuth.error }, { status: upstreamAuth.status, headers: { "Cache-Control": "private, no-store" } });
  }
  const body = await request.json().catch(() => null);
  if (!body || typeof body.object_name !== "string" || typeof body.filename !== "string") return NextResponse.json({ error: "Uploaded PDF reference is required" }, { status: 400 });
  const rulesApiUrl = process.env.BOARDGAME_RULES_API_URL || "http://localhost:8000";
  const rulesApiKey = process.env.RULES_API_KEY;
  try {
    const response = await fetch(`${rulesApiUrl}/api/knowledge/games/${encodeURIComponent(gameId)}/rulebooks/import`, {
      method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json", ...upstreamAuth.forwardedHeaders, ...(rulesApiKey ? { "X-Rules-API-Key": rulesApiKey } : {}) }, body: JSON.stringify(body), cache: "no-store",
    });
    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch { return NextResponse.json({ error: "Failed to connect to rules knowledge service" }, { status: 502 }); }
}
