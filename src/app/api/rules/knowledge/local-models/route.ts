import { NextResponse } from "next/server";
import { verifyKnowledgeAdminMutation } from "@/lib/editorial-proxy-routes";
import { knowledgeAdminKey } from "@/lib/editorial-session";

const RULES_API_URL =
  process.env.KNOWLEDGE_PRIVATE_API_URL ||
  process.env.BOARDGAME_RULES_API_URL ||
  "http://localhost:8000";
const RULES_API_KEY = process.env.KNOWLEDGE_PRIVATE_API_URL
  ? process.env.KNOWLEDGE_PRIVATE_API_KEY
  : process.env.RULES_API_KEY;

const NO_STORE = { "Cache-Control": "private, no-store" };

function rulesHeaders(headers: HeadersInit = {}) {
  return {
    ...headers,
    ...(RULES_API_KEY ? { "X-Rules-API-Key": RULES_API_KEY } : {}),
  };
}

export async function GET(request: Request) {
  const adminKey = await knowledgeAdminKey(request);
  if (!adminKey) {
    return NextResponse.json(
      { error: "請先登入管理員，檢視本機模型狀態。" },
      { status: 401, headers: NO_STORE },
    );
  }
  try {
    const response = await fetch(`${RULES_API_URL}/api/local/readiness`, {
      headers: rulesHeaders({
        Accept: "application/json",
        "X-Knowledge-Admin": adminKey,
      }),
      cache: "no-store",
    });
    if (!response.ok) {
      return NextResponse.json(
        {
          error: `Local readiness API error: ${response.status}`,
          detail: await response.text(),
        },
        { status: response.status, headers: NO_STORE },
      );
    }
    return NextResponse.json(await response.json(), { headers: NO_STORE });
  } catch (error) {
    console.error("Failed to fetch local model readiness:", error);
    return NextResponse.json(
      { error: "無法連線至規則引擎後端，請確認本機後端服務已啟動。" },
      { status: 502, headers: NO_STORE },
    );
  }
}

export async function POST(request: Request) {
  const auth = verifyKnowledgeAdminMutation(request, await knowledgeAdminKey(request));
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.error },
      { status: auth.status, headers: NO_STORE },
    );
  }
  const body = (await request.json().catch(() => ({}))) as { model?: unknown };
  const model =
    typeof body?.model === "string" && body.model.trim()
      ? body.model.trim()
      : undefined;

  try {
    const response = await fetch(`${RULES_API_URL}/api/local/readiness/verify`, {
      method: "POST",
      headers: rulesHeaders({
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-Knowledge-Admin": auth.adminKey,
      }),
      body: JSON.stringify(model ? { model } : {}),
      cache: "no-store",
    });
    if (!response.ok) {
      return NextResponse.json(
        {
          error: `Local verify API error: ${response.status}`,
          detail: await response.text(),
        },
        { status: response.status, headers: NO_STORE },
      );
    }
    return NextResponse.json(await response.json(), { headers: NO_STORE });
  } catch (error) {
    console.error("Failed to verify local model inference:", error);
    return NextResponse.json(
      { error: "無法連線至規則引擎後端執行推論測試。" },
      { status: 502, headers: NO_STORE },
    );
  }
}
