import { createSign } from "node:crypto";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, resolve } from "node:path";
import { Readable } from "node:stream";

export const PILOT_VIDEO_GAME_ID = "bgg-281442";
const DRIVE_READONLY_SCOPE = "https://www.googleapis.com/auth/drive.readonly";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const DRIVE_FILE_ID_PATTERN = /^[A-Za-z0-9_-]{10,128}$/;

export type DriveAuthConfig =
  | {
      kind: "service-account";
      clientEmail: string;
      privateKey: string;
    }
  | {
      kind: "oauth-refresh";
      clientId: string;
      clientSecret: string;
      refreshToken: string;
    }
  | {
      kind: "access-token";
      accessToken: string;
    };

export type PilotVideoSource =
  | { kind: "none" }
  | { kind: "drive"; fileId: string; auth: DriveAuthConfig }
  | { kind: "local"; filePath: string };

export type ParsedByteRange =
  | { kind: "full" }
  | { kind: "partial"; start: number; end: number }
  | { kind: "invalid" };

type TokenCacheEntry = {
  cacheKey: string;
  token: string;
  expiresAt: number;
};

let cachedDriveToken: TokenCacheEntry | null = null;

export function resetDriveTokenCache() {
  cachedDriveToken = null;
}

export function isPilotVideoGame(gameId: string): boolean {
  return gameId === PILOT_VIDEO_GAME_ID;
}

export function buildPrivateMediaHeaders(extra?: Record<string, string>): Headers {
  const headers = new Headers({
    "Cache-Control": "private, no-store, no-cache, must-revalidate",
    Pragma: "no-cache",
    Vary: "Cookie",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow",
  });
  if (extra) {
    for (const [key, value] of Object.entries(extra)) {
      headers.set(key, value);
    }
  }
  return headers;
}

export function parseByteRange(rangeHeader: string | null, totalSize: number): ParsedByteRange {
  if (!rangeHeader || !rangeHeader.trim()) {
    return { kind: "full" };
  }
  if (!Number.isInteger(totalSize) || totalSize <= 0) {
    return { kind: "invalid" };
  }

  const trimmed = rangeHeader.trim();
  if (!trimmed.toLowerCase().startsWith("bytes=")) {
    return { kind: "invalid" };
  }

  const spec = trimmed.slice(6).trim();
  // Reject multi-range requests; HTML5 video players issue single byte ranges.
  if (!spec || spec.includes(",")) {
    return { kind: "invalid" };
  }

  const match = /^(\d*)-(\d*)$/.exec(spec);
  if (!match) {
    return { kind: "invalid" };
  }

  const [, rawStart, rawEnd] = match;
  if (!rawStart && !rawEnd) {
    return { kind: "invalid" };
  }

  if (!rawStart && rawEnd) {
    const suffixLength = Number(rawEnd);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) {
      return { kind: "invalid" };
    }
    const start = Math.max(0, totalSize - suffixLength);
    return { kind: "partial", start, end: totalSize - 1 };
  }

  const start = Number(rawStart);
  if (!Number.isSafeInteger(start) || start < 0 || start >= totalSize) {
    return { kind: "invalid" };
  }

  if (!rawEnd) {
    return { kind: "partial", start, end: totalSize - 1 };
  }

  const requestedEnd = Number(rawEnd);
  if (!Number.isSafeInteger(requestedEnd) || requestedEnd < start) {
    return { kind: "invalid" };
  }

  return { kind: "partial", start, end: Math.min(requestedEnd, totalSize - 1) };
}

export function normalizeByteRangeHeader(rangeHeader: string | null): string | null {
  if (!rangeHeader || !rangeHeader.trim()) return null;
  const trimmed = rangeHeader.trim();
  if (!/^bytes=(\d+-\d*|-\d+)$/i.test(trimmed)) return null;
  return trimmed.replace(/^bytes=/i, "bytes=");
}

export function resolvePilotVideoSource(env: NodeJS.ProcessEnv = process.env): PilotVideoSource {
  const explicitFlag = env.RULE_VIDEO_PILOT_ENABLED?.trim().toLowerCase();
  if (explicitFlag === "0" || explicitFlag === "false") {
    return { kind: "none" };
  }

  const driveFileId = env.RULE_VIDEO_PILOT_DRIVE_FILE_ID?.trim() || "";
  if (driveFileId && DRIVE_FILE_ID_PATTERN.test(driveFileId)) {
    const clientEmail = env.RULE_VIDEO_DRIVE_CLIENT_EMAIL?.trim() || "";
    const privateKey = (env.RULE_VIDEO_DRIVE_PRIVATE_KEY || "").replace(/\\n/g, "\n").trim();
    if (clientEmail && privateKey) {
      return {
        kind: "drive",
        fileId: driveFileId,
        auth: { kind: "service-account", clientEmail, privateKey },
      };
    }

    const clientId = env.RULE_VIDEO_DRIVE_CLIENT_ID?.trim() || "";
    const clientSecret = env.RULE_VIDEO_DRIVE_CLIENT_SECRET?.trim() || "";
    const refreshToken = env.RULE_VIDEO_DRIVE_REFRESH_TOKEN?.trim() || "";
    if (clientId && clientSecret && refreshToken) {
      return {
        kind: "drive",
        fileId: driveFileId,
        auth: { kind: "oauth-refresh", clientId, clientSecret, refreshToken },
      };
    }

    const accessToken = env.RULE_VIDEO_DRIVE_ACCESS_TOKEN?.trim() || "";
    if (accessToken) {
      return {
        kind: "drive",
        fileId: driveFileId,
        auth: { kind: "access-token", accessToken },
      };
    }
  }

  // Local neutral test file is strictly forbidden on Vercel deployments.
  if (env.VERCEL !== "1") {
    const localFile = env.RULE_VIDEO_PILOT_LOCAL_FILE?.trim() || "";
    if (localFile && extname(localFile).toLowerCase() === ".mp4") {
      return { kind: "local", filePath: resolve(localFile) };
    }
  }

  return { kind: "none" };
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

export function createServiceAccountJwt(
  clientEmail: string,
  privateKey: string,
  nowSeconds = Math.floor(Date.now() / 1000)
): string {
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = base64UrlEncode(
    JSON.stringify({
      iss: clientEmail,
      scope: DRIVE_READONLY_SCOPE,
      aud: GOOGLE_TOKEN_URL,
      iat: nowSeconds,
      exp: nowSeconds + 3600,
    })
  );
  const signingInput = `${header}.${payload}`;
  const signer = createSign("RSA-SHA256");
  signer.update(signingInput);
  signer.end();
  const signature = base64UrlEncode(signer.sign(privateKey));
  return `${signingInput}.${signature}`;
}

export async function getDriveAccessToken(
  auth: DriveAuthConfig,
  fetchImpl: typeof fetch = fetch
): Promise<string> {
  if (auth.kind === "access-token") {
    return auth.accessToken;
  }

  const cacheKey =
    auth.kind === "service-account"
      ? `sa:${auth.clientEmail}`
      : `oauth:${auth.clientId}:${auth.refreshToken.slice(0, 8)}`;

  const now = Date.now();
  if (cachedDriveToken && cachedDriveToken.cacheKey === cacheKey && cachedDriveToken.expiresAt > now + 60_000) {
    return cachedDriveToken.token;
  }

  const body =
    auth.kind === "service-account"
      ? new URLSearchParams({
          grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
          assertion: createServiceAccountJwt(auth.clientEmail, auth.privateKey),
        })
      : new URLSearchParams({
          grant_type: "refresh_token",
          client_id: auth.clientId,
          client_secret: auth.clientSecret,
          refresh_token: auth.refreshToken,
        });

  const response = await fetchImpl(GOOGLE_TOKEN_URL, {
    method: "POST",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  if (!response.ok) {
    throw new Error(`Drive token exchange failed (${response.status})`);
  }

  const data = (await response.json()) as { access_token?: unknown; expires_in?: unknown };
  if (typeof data.access_token !== "string" || !data.access_token) {
    throw new Error("Drive token response missing access_token");
  }

  const expiresInSec = typeof data.expires_in === "number" && data.expires_in > 0 ? data.expires_in : 3600;
  cachedDriveToken = {
    cacheKey,
    token: data.access_token,
    expiresAt: now + expiresInSec * 1000,
  };
  return data.access_token;
}

export async function isPilotVideoAvailable(env: NodeJS.ProcessEnv = process.env): Promise<boolean> {
  const source = resolvePilotVideoSource(env);
  if (source.kind === "none") return false;
  if (source.kind === "drive") return true;

  try {
    const info = await stat(source.filePath);
    return info.isFile() && info.size > 0;
  } catch {
    return false;
  }
}

async function streamLocalVideo(request: Request, filePath: string): Promise<Response> {
  let info;
  try {
    info = await stat(filePath);
  } catch {
    return Response.json(
      { error: "暫時無法播放，請稍後再試" },
      { status: 503, headers: buildPrivateMediaHeaders() }
    );
  }

  if (!info.isFile() || info.size <= 0) {
    return Response.json(
      { error: "暫時無法播放，請稍後再試" },
      { status: 503, headers: buildPrivateMediaHeaders() }
    );
  }

  const totalSize = info.size;
  const parsed = parseByteRange(request.headers.get("range"), totalSize);

  if (parsed.kind === "invalid") {
    return new Response(null, {
      status: 416,
      headers: buildPrivateMediaHeaders({
        "Accept-Ranges": "bytes",
        "Content-Range": `bytes */${totalSize}`,
      }),
    });
  }

  const isHead = request.method === "HEAD";
  if (parsed.kind === "partial") {
    const chunkSize = parsed.end - parsed.start + 1;
    const headers = buildPrivateMediaHeaders({
      "Content-Type": "video/mp4",
      "Accept-Ranges": "bytes",
      "Content-Length": String(chunkSize),
      "Content-Range": `bytes ${parsed.start}-${parsed.end}/${totalSize}`,
      "Content-Disposition": "inline",
    });

    if (isHead) {
      return new Response(null, { status: 206, headers });
    }

    const nodeStream = createReadStream(filePath, { start: parsed.start, end: parsed.end });
    return new Response(Readable.toWeb(nodeStream) as ReadableStream, {
      status: 206,
      headers,
    });
  }

  const headers = buildPrivateMediaHeaders({
    "Content-Type": "video/mp4",
    "Accept-Ranges": "bytes",
    "Content-Length": String(totalSize),
    "Content-Disposition": "inline",
  });

  if (isHead) {
    return new Response(null, { status: 200, headers });
  }

  const nodeStream = createReadStream(filePath);
  return new Response(Readable.toWeb(nodeStream) as ReadableStream, {
    status: 200,
    headers,
  });
}

async function streamDriveVideo(
  request: Request,
  fileId: string,
  auth: DriveAuthConfig,
  fetchImpl: typeof fetch = fetch
): Promise<Response> {
  const rawRange = request.headers.get("range");
  const normalizedRange = normalizeByteRangeHeader(rawRange);
  if (rawRange && !normalizedRange) {
    return new Response(null, {
      status: 416,
      headers: buildPrivateMediaHeaders({ "Accept-Ranges": "bytes" }),
    });
  }

  try {
    const accessToken = await getDriveAccessToken(auth, fetchImpl);
    const upstreamHeaders = new Headers({
      Authorization: `Bearer ${accessToken}`,
    });
    if (normalizedRange) {
      upstreamHeaders.set("Range", normalizedRange);
    }

    const driveUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`;
    const upstream = await fetchImpl(driveUrl, {
      method: request.method === "HEAD" ? "HEAD" : "GET",
      cache: "no-store",
      redirect: "error",
      headers: upstreamHeaders,
      signal: request.signal,
    });

    if (upstream.status === 416) {
      const headers = buildPrivateMediaHeaders({ "Accept-Ranges": "bytes" });
      const upstreamRange = upstream.headers.get("content-range");
      if (upstreamRange) headers.set("Content-Range", upstreamRange);
      return new Response(null, { status: 416, headers });
    }

    if (upstream.status !== 200 && upstream.status !== 206) {
      return Response.json(
        { error: "暫時無法播放，請稍後再試" },
        { status: 503, headers: buildPrivateMediaHeaders() }
      );
    }

    const headers = buildPrivateMediaHeaders({
      "Content-Type": upstream.headers.get("content-type") || "video/mp4",
      "Accept-Ranges": "bytes",
      "Content-Disposition": "inline",
    });

    const contentLength = upstream.headers.get("content-length");
    if (contentLength) headers.set("Content-Length", contentLength);

    const contentRange = upstream.headers.get("content-range");
    if (contentRange) headers.set("Content-Range", contentRange);

    return new Response(request.method === "HEAD" ? null : upstream.body, {
      status: upstream.status,
      headers,
    });
  } catch {
    return Response.json(
      { error: "暫時無法播放，請稍後再試" },
      { status: 503, headers: buildPrivateMediaHeaders() }
    );
  }
}

export async function streamPilotVideo(
  request: Request,
  options?: {
    env?: NodeJS.ProcessEnv;
    fetchImpl?: typeof fetch;
  }
): Promise<Response> {
  const source = resolvePilotVideoSource(options?.env ?? process.env);
  if (source.kind === "none") {
    return Response.json(
      { error: "教學影片尚未設定。" },
      { status: 404, headers: buildPrivateMediaHeaders() }
    );
  }
  if (source.kind === "local") {
    return streamLocalVideo(request, source.filePath);
  }
  return streamDriveVideo(request, source.fileId, source.auth, options?.fetchImpl ?? fetch);
}
