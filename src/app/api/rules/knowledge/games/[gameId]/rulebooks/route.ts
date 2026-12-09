import { NextResponse } from "next/server";
import { verifyKnowledgeAdminMutation, verifyKnowledgeAdminUpstream } from "@/lib/editorial-proxy-routes";
import { knowledgeAdminKey } from "@/lib/editorial-session";

export async function POST(
  request: Request,
  context: { params: Promise<{ gameId: string }> },
) {
  const auth = verifyKnowledgeAdminMutation(request, await knowledgeAdminKey(request));
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers: { "Cache-Control": "private, no-store" } });
  }
  const { gameId } = await context.params;
  const upstreamAuth = await verifyKnowledgeAdminUpstream(gameId, auth.adminKey, "rulebooks");
  if (!upstreamAuth.ok) {
    return NextResponse.json({ error: upstreamAuth.error }, { status: upstreamAuth.status, headers: { "Cache-Control": "private, no-store" } });
  }
  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");

  if (!file || typeof file === "string" || !file.name.toLowerCase().endsWith(".pdf")) {
    return NextResponse.json({ error: "A PDF file is required" }, { status: 400 });
  }

  const upstreamForm = new FormData();
  upstreamForm.set("file", file, file.name);
  for (const field of ["version", "language"]) {
    const value = formData?.get(field);
    if (typeof value === "string" && value.trim()) upstreamForm.set(field, value.trim());
  }

  const rulesApiUrl = process.env.BOARDGAME_RULES_API_URL || "http://localhost:8000";
  const rulesApiKey = process.env.RULES_API_KEY;
  try {
    const response = await fetch(
      `${rulesApiUrl}/api/knowledge/games/${encodeURIComponent(gameId)}/rulebooks`,
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          ...upstreamAuth.forwardedHeaders,
          ...(rulesApiKey ? { "X-Rules-API-Key": rulesApiKey } : {}),
        },
        body: upstreamForm,
        cache: "no-store",
      },
    );

    if (!response.ok) {
      return NextResponse.json(
        { error: `Rules knowledge API error: ${response.status}`, detail: await response.text() },
        { status: response.status },
      );
    }

    return NextResponse.json(await response.json());
  } catch (error) {
    console.error("Failed to proxy rulebook upload:", error);
    return NextResponse.json({ error: "Failed to connect to rules knowledge service" }, { status: 502 });
  }
}
