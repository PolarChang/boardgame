import { unstable_cache } from "next/cache";
import { bggBatches, fetchBggBatch } from "./analyzer-bgg-metadata";
import type { AnalyzerTags } from "./collection-analyzer";

type TagsById = Record<number, AnalyzerTags>;
let cooldownUntil = 0;
const cached = unstable_cache(async (ids: number[]) => {
  const token = process.env.BGG_XML_API_TOKEN?.trim();
  if (!token || cooldownUntil > Date.now()) throw new Error("BGG unavailable");
  try { return await fetchBggBatch(ids, token); }
  catch (error) { cooldownUntil = Date.now() + 60_000; throw error; }
}, ["analyzer-bgg-metadata-v2"], { revalidate: 3600 });
const inFlight = new Map<string, Promise<TagsById>>();

function getBatch(ids: number[]): Promise<TagsById> {
  const key = ids.join(",");
  const existing = inFlight.get(key);
  if (existing) return existing;
  const promise = cached(ids).catch((): TagsById => ({})).finally(() => inFlight.delete(key));
  inFlight.set(key, promise);
  return promise;
}

export async function supplementAnalyzerTags(missing: number[]): Promise<TagsById> {
  if (!process.env.BGG_XML_API_TOKEN?.trim()) return {};
  const results = await Promise.all(bggBatches(missing).map(getBatch));
  return Object.assign({}, ...results);
}