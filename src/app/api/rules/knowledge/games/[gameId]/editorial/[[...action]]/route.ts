import { syncEditorialRelease } from "@/lib/editorial-release-proxy";
import { knowledgeAdminKey, sessionKey, createSession, sessionCookie, revokeSession } from "@/lib/editorial-session";
import { collectionToken } from "@/lib/collection-session";
import {
  isAllowedEditorialAction,
  isPdfSourceAction,
  isPngStreamAction,
  isPublicReadAction,
  isSameSiteOrigin,
} from "@/lib/editorial-proxy-routes";
import { NextResponse } from "next/server";
import { parseEditorial } from "@/lib/editorial";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";

export const maxDuration = 60;
type Context = { params: Promise<{ gameId: string; action?: string[] }> };

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

async function handleVercelSession(request: Request, gameId: string, savedKey: string) {
  if (!["GET", "POST", "DELETE"].includes(request.method)) {
    return NextResponse.json({ error: "找不到操作" }, { status: 404, headers: NO_STORE_HEADERS });
  }
  if (request.method !== "GET" && !isSameSiteOrigin(request)) {
    return NextResponse.json({ error: "請從本站操作" }, { status: 403, headers: NO_STORE_HEADERS });
  }
  const key = request.method === "POST" ? request.headers.get("X-Knowledge-Admin") || "" : savedKey;
  if (!key && request.method === "GET") {
    return NextResponse.json({ authenticated: false }, { headers: NO_STORE_HEADERS });
  }
  if (!key || key.length > 1024) {
    return NextResponse.json({ error: "請先管理登入" }, { status: 401, headers: NO_STORE_HEADERS });
  }
  try {
    const baseUrl = process.env.KNOWLEDGE_PRIVATE_API_URL || process.env.BOARDGAME_RULES_API_URL;
    const apiKey = (process.env.KNOWLEDGE_PRIVATE_API_URL ? process.env.KNOWLEDGE_PRIVATE_API_KEY : process.env.RULES_API_KEY) || "";
    const upstream = await fetch(
      `${baseUrl}/api/knowledge/games/${encodeURIComponent(gameId)}/editorial/session`,
      {
        method: request.method,
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
        headers: { "X-Knowledge-Admin": key, "X-Rules-API-Key": apiKey },
      }
    );
    if (request.method === "GET" && upstream.status === 401) {
      return NextResponse.json({ authenticated: false }, { headers: NO_STORE_HEADERS });
    }
    if (!upstream.ok) {
      return NextResponse.json(
        { error: "無法驗證管理登入，請確認密碼或稍後重試" },
        { status: upstream.status, headers: NO_STORE_HEADERS }
      );
    }
    const data = await upstream.json();
    if (request.method === "POST" && !/^ksession\.[a-f0-9]{64}$/.test(data.token || "")) {
      throw new Error("Invalid session");
    }
    const response = NextResponse.json({ authenticated: request.method !== "DELETE" }, { headers: NO_STORE_HEADERS });
    if (request.method !== "GET") {
      response.cookies.set(sessionCookie, request.method === "DELETE" ? "" : data.token, {
        httpOnly: true,
        sameSite: "strict",
        secure: true,
        path: "/api/rules",
        maxAge: request.method === "DELETE" ? 0 : 7200,
      });
    }
    return response;
  } catch {
    return NextResponse.json({ error: "管理登入服務暫時無法使用" }, { status: 503, headers: NO_STORE_HEADERS });
  }
}

async function handleLocalSession(request: Request, gameId: string, savedKey: string) {
  if (request.method === "GET") {
    return NextResponse.json({ authenticated: Boolean(savedKey) }, { headers: NO_STORE_HEADERS });
  }
  if (!isSameSiteOrigin(request)) {
    return NextResponse.json({ error: "請從本站操作" }, { status: 403 });
  }
  if (request.method === "DELETE") {
    revokeSession(request);
    const response = NextResponse.json({ authenticated: false }, { headers: NO_STORE_HEADERS });
    response.cookies.set(sessionCookie, "", { httpOnly: true, sameSite: "strict", path: "/api/rules", maxAge: 0 });
    return response;
  }
  if (request.method === "POST") {
    const key = request.headers.get("X-Knowledge-Admin") || "";
    if (!key || key.length > 1024) {
      return NextResponse.json({ error: "請輸入管理密碼" }, { status: 401 });
    }
    try {
      const baseUrl = (process.env.KNOWLEDGE_PRIVATE_API_URL || process.env.BOARDGAME_RULES_API_URL) || "http://localhost:8000";
      const apiKey = (process.env.KNOWLEDGE_PRIVATE_API_URL ? process.env.KNOWLEDGE_PRIVATE_API_KEY : process.env.RULES_API_KEY) || "";
      const checked = await fetch(
        `${baseUrl}/api/knowledge/games/${encodeURIComponent(gameId)}/editorial/history`,
        {
          cache: "no-store",
          signal: AbortSignal.timeout(10000),
          headers: { "X-Knowledge-Admin": key, "X-Rules-API-Key": apiKey },
        }
      );
      if (!checked.ok) {
        return NextResponse.json(
          { error: checked.status === 401 ? "管理密碼不正確" : "無法驗證管理登入" },
          { status: checked.status }
        );
      }
      const response = NextResponse.json({ authenticated: true }, { headers: NO_STORE_HEADERS });
      response.cookies.set(sessionCookie, createSession(key), {
        httpOnly: true,
        sameSite: "strict",
        secure: new URL(request.url).protocol === "https:",
        path: "/api/rules",
        maxAge: 7200,
      });
      return response;
    } catch {
      return NextResponse.json({ error: "管理登入服務暫時無法使用" }, { status: 503 });
    }
  }
  return NextResponse.json({ error: "找不到操作" }, { status: 404 });
}

async function handleLocalReadiness(request: Request, savedKey: string) {
  const key = savedKey || request.headers.get("X-Knowledge-Admin");
  if (!key) {
    return NextResponse.json({ error: "請先管理登入" }, { status: 401, headers: NO_STORE_HEADERS });
  }
  const upstream = (process.env.KNOWLEDGE_PRIVATE_API_URL || process.env.BOARDGAME_RULES_API_URL) || "http://localhost:8000";
  const isLoopback = ["localhost", "127.0.0.1"].includes(new URL(upstream).hostname);
  if (!process.env.KNOWLEDGE_PRIVATE_API_URL && (process.env.VERCEL === "1" || !isLoopback)) {
    return NextResponse.json({ error: "此環境未提供本機模型狀態" }, { status: 404, headers: NO_STORE_HEADERS });
  }
  try {
    const apiKey = (process.env.KNOWLEDGE_PRIVATE_API_URL ? process.env.KNOWLEDGE_PRIVATE_API_KEY : process.env.RULES_API_KEY) || "";
    const response = await fetch(`${upstream}/api/local/readiness`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
      headers: { "X-Knowledge-Admin": key, "X-Rules-API-Key": apiKey },
    });
    const payload = response.ok
      ? await response.json()
      : { error: response.status === 401 ? "請重新管理登入" : "無法確認本機模型狀態" };
    return NextResponse.json(payload, { status: response.status, headers: NO_STORE_HEADERS });
  } catch {
    return NextResponse.json({ error: "無法連線至本機狀態服務" }, { status: 502, headers: NO_STORE_HEADERS });
  }
}

async function handleGoogleDocReader(
  request: Request,
  gameId: string,
  savedKey: string,
  body: Record<string, unknown> | undefined,
  privateRules: string,
  docsReaderKey: string
) {
  const origin = new URL(request.url);
  if (request.headers.get("origin") !== origin.origin) {
    return NextResponse.json({ error: "請從本站操作" }, { status: 403, headers: NO_STORE_HEADERS });
  }
  const managementKey = savedKey || request.headers.get("X-Knowledge-Admin");
  if (!managementKey) {
    return NextResponse.json({ error: "請先管理登入" }, { status: 401, headers: NO_STORE_HEADERS });
  }
  if (typeof body?.url !== "string" || body.url.length > 2000) {
    return NextResponse.json({ error: "請提供 Google Docs 文件連結" }, { status: 422, headers: NO_STORE_HEADERS });
  }
  const cloud = process.env.BOARDGAME_RULES_API_URL;
  try {
    const access = await fetch(
      new URL(`/api/knowledge/games/${encodeURIComponent(gameId)}/editorial/session`, privateRules),
      {
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(10000),
        headers: {
          "X-Knowledge-Admin": managementKey,
          "X-Rules-API-Key": process.env.KNOWLEDGE_PRIVATE_API_KEY || "",
        },
      }
    );
    if (access.status === 401 || access.status === 404) {
      return NextResponse.json({ error: "請先管理登入並確認遊戲存在" }, { status: access.status, headers: NO_STORE_HEADERS });
    }
    if (!access.ok || !cloud) throw new Error("Docs reader unavailable");
    const result = await fetch(new URL("/api/internal/editorial/google-doc", cloud), {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(35000),
      headers: {
        "Content-Type": "application/json",
        "X-Rules-API-Key": process.env.RULES_API_KEY || "",
        "X-Docs-Reader-Key": docsReaderKey,
      },
      body: JSON.stringify({ url: body.url }),
    });
    if (result.status === 401 || result.status === 403) throw new Error("Docs reader authorization failed");
    const data = await result.json();
    if (result.ok && typeof data.text !== "string") throw new Error("Invalid Docs reader response");
    return NextResponse.json(
      result.ok ? { text: data.text } : { error: typeof data.detail === "string" ? data.detail : "無法讀取 Google Docs" },
      { status: result.status, headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Google Docs 讀取服務暫時無法使用，請稍後重試或貼上文字。" },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }
}

async function proxy(request: Request, context: Context) {
  const { gameId, action = [] } = await context.params;
  const path = action.join("/");
  if (request.method !== "GET" && collectionToken(request) && !isSameSiteOrigin(request)) {
    return NextResponse.json({ error: "請從本站操作" }, { status: 403, headers: NO_STORE_HEADERS });
  }
  const savedKey = path === "session" ? sessionKey(request) : await knowledgeAdminKey(request);

  if (path === "public-release") {
    return syncEditorialRelease(request, gameId, savedKey || "");
  }
  if (path === "session" && process.env.VERCEL === "1") {
    return handleVercelSession(request, gameId, savedKey);
  }
  if (path === "local-readiness" && request.method === "GET") {
    return handleLocalReadiness(request, savedKey);
  }
  if (path === "session") {
    return handleLocalSession(request, gameId, savedKey);
  }
  if (savedKey && request.method !== "GET" && !isSameSiteOrigin(request)) {
    return NextResponse.json({ error: "請從本站操作" }, { status: 403 });
  }
  if (!isAllowedEditorialAction(request.method, path)) {
    return NextResponse.json({ error: "找不到操作" }, { status: 404 });
  }

  let body: Record<string, unknown> | undefined;
  let form: FormData | undefined;
  let binary: ArrayBuffer | undefined;

  if (path.startsWith("imports/staged/")) {
    if (process.env.KNOWLEDGE_STAGED_UPLOAD !== "1") {
      return NextResponse.json({ error: "分段匯入尚未啟用" }, { status: 404 });
    }
    if (!savedKey && !request.headers.get("X-Knowledge-Admin")) {
      return NextResponse.json({ error: "請先管理登入" }, { status: 401 });
    }
    if (Number(request.headers.get("content-length")) > 2_000_000) {
      return NextResponse.json({ error: "檔案分段大小不符" }, { status: 413 });
    }
    binary = await request.arrayBuffer();
    if (binary.byteLength > 2_000_000) {
      return NextResponse.json({ error: "檔案分段大小不符" }, { status: 413 });
    }
  } else if (request.method === "POST" && (path === "visuals/crop" || path === "imports")) {
    const size = Number(request.headers.get("content-length"));
    if (size > 51_000_000) {
      return NextResponse.json({ error: "來源檔案不可超過 50 MB" }, { status: 413 });
    }
    form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof Blob) && typeof form.get("object_name") !== "string" && typeof form.get("staged_digest") !== "string") {
      return NextResponse.json({ error: "缺少來源檔案" }, { status: 422 });
    }
    const maxFileSize = path === "imports" && process.env.VERCEL !== "1" ? 50_000_000 : 4_000_000;
    if (file instanceof Blob && file.size > maxFileSize) {
      return NextResponse.json({ error: "大於 4 MB 請使用檔案直傳" }, { status: 413 });
    }
  } else if (["POST", "PUT"].includes(request.method)) {
    const raw = await request.text();
    if (Buffer.byteLength(raw) > 2_100_000) {
      return NextResponse.json({ error: "整理稿不可超過 2 MB" }, { status: 413 });
    }
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(raw);
    } catch {
      return NextResponse.json({ error: "無效的請求" }, { status: 400 });
    }
    if (!parsedJson || typeof parsedJson !== "object" || Array.isArray(parsedJson)) {
      return NextResponse.json({ error: "無效的請求" }, { status: 400 });
    }
    body = parsedJson as Record<string, unknown>;
    if (path === "drafts") {
      if (typeof body.text !== "string") {
        return NextResponse.json({ error: "缺少整理稿文字" }, { status: 400 });
      }
      const parsed = parseEditorial(body.text);
      if (parsed.draftIssues?.length) {
        return NextResponse.json({ error: "整理稿結構未通過檢查", issues: parsed.draftIssues }, { status: 422 });
      }
      body = { document: parsed.document, base_version: body.base_version || "" };
    }
  }

  const docsReaderKey = process.env.GOOGLE_DOCS_READER_KEY;
  const privateRules = process.env.KNOWLEDGE_PRIVATE_API_URL;
  if (path === "google-doc" && request.method === "POST" && privateRules && docsReaderKey) {
    return handleGoogleDocReader(request, gameId, savedKey, body, privateRules, docsReaderKey);
  }

  const communityHeaders: Record<string, string> = {};
  const communitySecret = process.env.COMMUNITY_PROXY_SECRET;
  const cloudReview =
    path === "community/review" &&
    process.env.VERCEL === "1" &&
    process.env.NEXT_PUBLIC_COMMUNITY_GOOGLE_CLIENT_ID &&
    communitySecret &&
    privateRules &&
    process.env.BOARDGAME_RULES_API_URL;

  if (cloudReview) {
    if (request.method === "POST" && !isSameSiteOrigin(request)) {
      return NextResponse.json({ error: "請從本站操作" }, { status: 403, headers: NO_STORE_HEADERS });
    }
    const managementKey = savedKey || request.headers.get("X-Knowledge-Admin");
    if (!managementKey) {
      return NextResponse.json({ error: "請先管理登入" }, { status: 401, headers: NO_STORE_HEADERS });
    }
    try {
      const access = await fetch(
        new URL(`/api/knowledge/games/${encodeURIComponent(gameId)}/editorial/session`, privateRules),
        {
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.timeout(10000),
          headers: {
            "X-Knowledge-Admin": managementKey,
            "X-Rules-API-Key": process.env.KNOWLEDGE_PRIVATE_API_KEY || "",
          },
        }
      );
      if (access.status === 401 || access.status === 404) {
        return NextResponse.json({ error: "無法驗證社群審核權限" }, { status: access.status, headers: NO_STORE_HEADERS });
      }
      if (!access.ok || (await access.json()).authenticated !== true) {
        throw new Error("Management service unavailable");
      }
      const timestamp = Math.floor(Date.now() / 1000).toString();
      communityHeaders["X-Community-Timestamp"] = timestamp;
      communityHeaders["X-Community-Moderation"] = createHmac("sha256", communitySecret)
        .update(`community-review\n${timestamp}\n${request.method}\n${gameId}`)
        .digest("hex");
    } catch {
      return NextResponse.json({ error: "暫時無法驗證社群審核權限" }, { status: 503, headers: NO_STORE_HEADERS });
    }
  } else if (path.startsWith("community") && request.method !== "GET") {
    // Only Vercel's overwritten platform header is trusted. Local development uses loopback.
    const ip =
      process.env.VERCEL === "1"
        ? request.headers.get("x-vercel-forwarded-for")?.trim()
        : process.env.NODE_ENV === "development"
          ? "127.0.0.1"
          : undefined;
    const secret = process.env.COMMUNITY_PROXY_SECRET;
    if (!ip || !isIP(ip) || !secret) {
      return NextResponse.json({ error: "社群連線驗證尚未設定" }, { status: 503 });
    }
    const timestamp = Math.floor(Date.now() / 1000).toString();
    communityHeaders["X-Community-IP"] = ip;
    communityHeaders["X-Community-Timestamp"] = timestamp;
    communityHeaders["X-Community-Signature"] = createHmac("sha256", secret)
      .update(`${timestamp}\n${ip}`)
      .digest("hex");
  }

  try {
    const url = new URL(request.url);
    const publicRead = isPublicReadAction(request.method, path, url.searchParams);
    url.searchParams.delete("public");
    const privateUpstream = !publicRead && !cloudReview && privateRules;
    const upstream = privateUpstream || process.env.BOARDGAME_RULES_API_URL || "http://localhost:8000";
    const configuredUpstreamHost = new URL(
      (process.env.KNOWLEDGE_PRIVATE_API_URL || process.env.BOARDGAME_RULES_API_URL) || "http://localhost:8000"
    ).hostname;
    const localPreview =
      process.env.VERCEL !== "1" &&
      /^imports\/[a-f0-9]{32}\/ask$/.test(path) &&
      ["localhost", "127.0.0.1"].includes(configuredUpstreamHost);

    const response = await fetch(
      `${upstream}/api/knowledge/games/${encodeURIComponent(gameId)}/editorial${path ? `/${path}` : ""}${url.search}`,
      {
        method: request.method,
        cache: "no-store",
        signal: AbortSignal.timeout(localPreview ? 180000 : 45000),
        headers: {
          ...(!form ? { "Content-Type": binary ? "application/octet-stream" : "application/json" } : {}),
          "X-Rules-API-Key": (privateUpstream ? process.env.KNOWLEDGE_PRIVATE_API_KEY : process.env.RULES_API_KEY) || "",
          "X-Knowledge-Admin": publicRead || cloudReview ? "" : savedKey || request.headers.get("X-Knowledge-Admin") || "",
          Authorization: request.headers.get("Authorization") || "",
          ...communityHeaders,
        },
        ...(binary ? { body: binary } : form ? { body: form } : body ? { body: JSON.stringify(body) } : {}),
      }
    );

    if (response.ok && path === "visuals/export" && response.headers.get("content-type")?.includes("application/zip")) {
      return new Response(response.body, {
        headers: {
          "Content-Type": "application/zip",
          "Cache-Control": "private, no-store",
          "Content-Disposition": 'attachment; filename="rules-v2.zip"',
        },
      });
    }
    if (response.ok && isPngStreamAction(request.method, path)) {
      return new Response(response.body, {
        headers: {
          "Content-Type": "image/png",
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    if (response.ok && isPdfSourceAction(request.method, path)) {
      const disposition = new URL(request.url).searchParams.get("inline") === "1" ? "inline" : "attachment";
      return new Response(response.body, {
        headers: {
          "Content-Type": "application/pdf",
          "Cache-Control": "private, no-store",
          "Content-Disposition": `${disposition}; filename="rules-source.pdf"`,
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    if (
      path === "visuals/upload-url" &&
      response.status === 503 &&
      (process.env.VERCEL === "1" || process.env.KNOWLEDGE_STAGED_UPLOAD === "1")
    ) {
      return NextResponse.json(
        {
          error: "大檔案直傳未啟用。請使用不超過 4 MB 的來源檔案。",
          code: process.env.KNOWLEDGE_STAGED_UPLOAD === "1" && privateUpstream ? "staged_upload_available" : "direct_upload_unavailable",
        },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }
    const data = await response.json();
    const errorPayload = {
      error: typeof data.detail === "string" ? data.detail : data.detail?.message || "整理稿服務操作失敗",
      code: data.detail?.code,
      issues: data.detail?.issues,
    };
    return NextResponse.json(response.ok ? data : errorPayload, {
      status: response.status,
      headers: {
        ...(publicRead && path === "" && response.ok
          ? { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=600" }
          : NO_STORE_HEADERS),
        ...(response.headers.has("Retry-After") ? { "Retry-After": response.headers.get("Retry-After")! } : {}),
      },
    });
  } catch {
    return NextResponse.json(
      { error: "暫時無法連線至整理稿服務，請稍後重試；文字仍保留在此頁", code: "upstream_unavailable" },
      { status: 502 }
    );
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const DELETE = proxy;
