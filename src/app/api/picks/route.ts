import { NextResponse } from "next/server";
import { getPicks } from "@/lib/picks-source";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await getPicks());
  } catch (error) {
    console.error("Failed to fetch BoardGameNews picks:", error);
    return NextResponse.json({ error: "無法取得精選推薦資料" }, { status: 502 });
  }
}
