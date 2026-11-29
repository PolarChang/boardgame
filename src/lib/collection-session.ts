import { timingSafeEqual } from "node:crypto";

export const collectionCookie = "boardgame-collection-session";
export const validCollectionToken = (value: string) => /^csession\.[a-f0-9]{64}$/.test(value);

export function collectionToken(request: Request) {
  const token = request.headers.get("cookie")?.split(";").map(value => value.trim())
    .find(value => value.startsWith(collectionCookie + "="))?.slice(collectionCookie.length + 1) || "";
  return validCollectionToken(token) ? token : "";
}

export function sameCollectionOrigin(request: Request) {
  const url = new URL(request.url);
  return request.headers.get("origin") === `${url.protocol}//${request.headers.get("host") || url.host}`;
}

export function matchesCollectionPassword(password: unknown) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || typeof password !== "string") return false;
  const supplied = Buffer.from(password);
  const reference = Buffer.from(expected);
  return supplied.length === reference.length && timingSafeEqual(supplied, reference);
}

export async function collectionSessionRequest(method: "GET" | "POST" | "DELETE", token = "") {
  const key = process.env.COLLECTION_SESSION_KEY;
  const cloudBackend = process.env.VERCEL === "1" ? process.env.BOARDGAME_RULES_API_URL : undefined;
  const privateBackend = !cloudBackend && process.env.KNOWLEDGE_PRIVATE_API_URL;
  const backend = cloudBackend || privateBackend || process.env.BOARDGAME_RULES_API_URL;
  if (!key || !backend) throw new Error("Collection sessions are not configured");
  const response = await fetch(new URL("/api/collection/session", backend), {
    method, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
    headers: {
      "X-Collection-Session-Key": key,
      "X-Collection-Session": token,
      "X-Rules-API-Key": (privateBackend ? process.env.KNOWLEDGE_PRIVATE_API_KEY : process.env.RULES_API_KEY) || "",
    },
  });
  if (!response.ok) throw new Error("Collection session service unavailable");
  return response.json();
}

export async function hasCollectionSession(request: Request) {
  const token = collectionToken(request);
  if (!token || (request.method !== "GET" && !sameCollectionOrigin(request))) return false;
  try { return (await collectionSessionRequest("GET", token)).authenticated === true; }
  catch { return false; }
}

export async function authorizeCollection(request: Request, legacyPassword?: unknown) {
  return matchesCollectionPassword(legacyPassword) || await hasCollectionSession(request);
}
