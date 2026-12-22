import { XMLParser, XMLValidator } from "fast-xml-parser";
import type { AnalyzerTags } from "./collection-analyzer";

export const BGG_BATCH = 20;
const prefix = "https://boardgamegeek.com/xmlapi2/thing";
const list = <T>(item: T | T[] | undefined): T[] => Array.isArray(item) ? item : item === undefined ? [] : [item];

export function bggBatches(ids: number[]): number[][] {
  const sorted = [...new Set(ids.filter(id => Number.isSafeInteger(id) && id > 0))].sort((a, b) => a - b);
  // Bound uncached work. Very large bulk imports beyond 60 need a refreshed baseline.
  return [0, 20, 40].map(offset => sorted.slice(offset, offset + BGG_BATCH)).filter(b => b.length);
}

export async function readBggBody(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Empty BGG response");
  const decoder = new TextDecoder();
  let text = "", bytes = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) return text + decoder.decode();
      bytes += part.value.byteLength;
      if (bytes > 1_000_000) {
        void reader.cancel().catch(() => {});
        throw new Error("BGG response is too large");
      }
      text += decoder.decode(part.value,{stream:true});
    }
  } finally { reader.releaseLock(); }
}

type Link = { type?: string; value?: string };
type Item = { id?: string; type?: string; link?: Link | Link[] };
export function parseBggTags(xml: string, ids: number[]): Record<number, AnalyzerTags> {
  if (xml.length > 1_000_000 || /<!\s*(?:DOCTYPE|ENTITY)/i.test(xml) || XMLValidator.validate(xml) !== true)
    throw new Error("Invalid BGG response");
  const data = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "", parseAttributeValue: false })
    .parse(xml) as { items?: { item?: Item | Item[] } };
  const requested = new Set(ids);
  const tags: Record<number, AnalyzerTags> = {};
  for (const item of list(data.items?.item)) {
    if (!item || typeof item.id !== "string" || !/^\d+$/.test(item.id)) continue;
    const id = Number(item.id);
    if (!requested.has(id) || item.type !== "boardgame") continue;
    const links = list(item.link);
    const pick = (type: string) => [...new Set(links.filter(l => l?.type === type && typeof l.value === "string")
      .map(l => l.value!.trim()).filter(v => v.length > 0 && v.length <= 180))];
    const categories = pick("boardgamecategory"), mechanics = pick("boardgamemechanic");
    // No category or mechanic metadata is not evidence of absence in that dimension.
    if (categories.length && mechanics.length) tags[id] = { categories, mechanics };
  }
  if (!Object.keys(tags).length) throw new Error("No usable BGG tags");
  return tags;
}

export async function fetchBggBatch(ids: number[], token: string, request: typeof fetch = fetch) {
  if (!ids.length || ids.length > BGG_BATCH || ids.some(id => !Number.isSafeInteger(id) || id < 1) || !token.trim()) return {};
  const response = await request(prefix + "?id=" + ids.join(",") + "&type=boardgame", {
    headers: { Authorization: "Bearer " + token }, redirect: "error",
    signal: AbortSignal.timeout(2_500), cache: "no-store",
  });
  if (response.status !== 200) throw new Error("BGG temporarily unavailable");
  return parseBggTags(await readBggBody(response), ids);
}
