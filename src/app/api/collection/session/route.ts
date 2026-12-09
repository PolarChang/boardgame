import { NextResponse } from "next/server";
import { sessionCookie } from "@/lib/editorial-session";
import { collectionCookie, collectionSessionRequest, collectionToken, matchesCollectionPassword, sameCollectionOrigin, validCollectionToken } from "@/lib/collection-session";

function reply(data: object, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

function cookie(response: NextResponse, value: string) {
  response.cookies.set(collectionCookie, value, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/",
    maxAge: value ? 30 * 24 * 60 * 60 : 0,
  });
  response.cookies.set(sessionCookie, "", {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict",
    path: "/api/rules", maxAge: 0,
  });
  return response;
}

async function session(request: Request) {
  if (request.method !== "GET" && !sameCollectionOrigin(request)) return reply({ error: "請從本站操作" }, 403);
  const token = collectionToken(request);
  try {
    if (request.method === "POST") {
      if (!process.env.ADMIN_PASSWORD) return reply({ error: "管理登入尚未設定" }, 503);
      const body = await request.json().catch(() => null);
      if (!matchesCollectionPassword(body?.password)) return reply({ error: "管理密碼不正確" }, 401);
      if (token) await collectionSessionRequest("DELETE", token);
      const { token: issued } = await collectionSessionRequest("POST");
      if (typeof issued !== "string" || !validCollectionToken(issued)) throw new Error("Invalid issued session");
      return cookie(reply({ authenticated: true }), issued);
    }
    if (request.method === "DELETE") {
      if (token) await collectionSessionRequest("DELETE", token);
      return cookie(reply({ authenticated: false }), "");
    }
    return reply({ authenticated: token ? (await collectionSessionRequest("GET", token)).authenticated === true : false });
  } catch {
    return reply({ error: "管理登入服務暫時無法連線，請稍後重試。" }, 503);
  }
}

export const GET = session;
export const POST = session;
export const DELETE = session;
