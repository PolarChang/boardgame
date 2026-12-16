import { NextResponse } from "next/server";
import { hasCollectionSession } from "@/lib/collection-session";
import { pollLocalRelayJob, readPipelineConfigFromEnv } from "@/lib/overseas-radar-pipeline";

export async function GET(
  request: Request,
  context: { params: Promise<{ jobId: string }> }
) {
  if (!(await hasCollectionSession(request))) {
    return NextResponse.json(
      { error: "僅限管理員查詢解析進度。" },
      { status: 401, headers: { "Cache-Control": "private, no-store" } }
    );
  }
  const { jobId } = await context.params;
  if (!jobId || !/^[\w-]{4,64}$/.test(jobId)) {
    return NextResponse.json(
      {
        jobId: "",
        videoId: "",
        canonicalUrl: "",
        status: "stopped",
        progress: "已停止",
        error: "無效的任務編號。",
      },
      { status: 400 }
    );
  }
  const status = await pollLocalRelayJob(jobId, readPipelineConfigFromEnv());
  return NextResponse.json(status);
}
