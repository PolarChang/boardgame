import { unstable_cache } from "next/cache";
import { fetchBggBatch, nextBggBatch } from "./analyzer-bgg-metadata";
import type { AnalyzerTags } from "./collection-analyzer";

let cooldownUntil = 0;
const cached = unstable_cache(async (ids: number[]) => {
  const token = process.env.BGG_XML_API_TOKEN?.trim();
  if (!token) throw new Error("BGG is not configured");
  return fetchBggBatch(ids, token);
}, ["analyzer-bgg-metadata-v1"], { revalidate: 3600 });

export async function supplementAnalyzerTags(missing: number[]): Promise<Record<number, AnalyzerTags>> {
  if (!process.env.BGG_XML_API_TOKEN?.trim() || cooldownUntil > Date.now()) return {};
  const ids = nextBggBatch(missing);
  if (!ids.length) return {};
  try { return await cached(ids); }
  catch { cooldownUntil = Date.now() + 60_000; return {}; }
}
