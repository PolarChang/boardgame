import { NextResponse } from "next/server";
import { readPipelineConfigFromEnv, startRadarParse } from "@/lib/overseas-radar-pipeline";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        status: "stopped",
        provider: "none",
        code: "INVALID_URL",
        reason: "請求格式無效，請提供公開 YouTube 網址。",
        googleCalls: 0,
        localDispatches: 0,
      },
      { status: 400 }
    );
  }

  const rawUrl =
    body && typeof body === "object" && "url" in body && typeof (body as { url?: unknown }).url === "string"
      ? (body as { url: string }).url
      : "";

  const result = await startRadarParse(rawUrl, readPipelineConfigFromEnv());
  const httpStatus = result.status === "stopped" && result.code === "INVALID_URL" ? 400 : 200;
  return NextResponse.json(result, { status: httpStatus });
}
