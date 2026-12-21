import { unstable_cache } from "next/cache";
import { bggBatches, fetchBggBatch } from "./analyzer-bgg-metadata";
import type { AnalyzerTags } from "./collection-analyzer";

type TagsById = Record<number, AnalyzerTags>;
function configuredToken() {
  const dedicated = process.env.BGG_XML_API_TOKEN?.trim();
  if (dedicated) return dedicated;
  // Reuse the same approved application Authorization value as the existing BGG intake.
  return /^Bearer\s+(\S+)$/i.exec(process.env.BGG_AUTH_VALUE?.trim() ?? "")?.[1];
}
let cooldownUntil = 0;
const upstreamInFlight = new Map<string, Promise<TagsById>>();
function loadFromBgg(ids: number[]) {
  const token = configuredToken();
  if (!token || cooldownUntil > Date.now()) throw new Error("BGG unavailable");
  const key = ids.join(",");
  const existing = upstreamInFlight.get(key);
  if (existing) return existing;
  const promise = fetchBggBatch(ids, token).catch(error => {
    cooldownUntil = Date.now() + 60_000;
    throw error;
  }).finally(() => upstreamInFlight.delete(key));
  upstreamInFlight.set(key, promise);
  return promise;
}
// Lock the provider call itself, including background cache revalidation.
const cached = unstable_cache(async (ids: number[]) => loadFromBgg(ids), ["analyzer-bgg-metadata-v2"], { revalidate: 3600 });

export async function supplementAnalyzerTags(missing: number[]): Promise<TagsById> {
  if (!configuredToken()) return {};
  const results = await Promise.all(bggBatches(missing).map(ids => cached(ids).catch((): TagsById => ({}))));
  return Object.assign({}, ...results);
}
