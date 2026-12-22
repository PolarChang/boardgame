import { XMLParser, XMLValidator } from "fast-xml-parser";
import { readBggBody } from "./analyzer-bgg-metadata";
import type { AnalyzerGame } from "./collection-analyzer";

const endpoint = "https://boardgamegeek.com/xmlapi2/thing";
export class BggIdentityError extends Error {}
type Attribute = { "@_type"?: unknown; "@_value"?: unknown };
type Item = {
  "@_id"?: unknown;
  "@_type"?: unknown;
  name?: Attribute | Attribute[];
  link?: Attribute | Attribute[];
  minplayers?: Attribute;
  maxplayers?: Attribute;
  maxplaytime?: Attribute;
};

function list<T>(value: T | T[] | undefined): T[] {
  return Array.isArray(value) ? value : value === undefined ? [] : [value];
}

function validId(id: number) {
  return Number.isSafeInteger(id) && id > 0 && id !== 280885;
}

function cleanText(value: unknown, limit = 180) {
  if (typeof value !== "string") return "";
  const text = value.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim();
  return text.length <= limit && !/[<>]/.test(text) ? text : "";
}

function positiveValue(field: Attribute | undefined) {
  const value = field?.["@_value"];
  if (typeof value !== "string" || !/^[1-9]\d{0,15}$/.test(value)) return undefined;
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : undefined;
}

export function parseBuyBgg(xml: string, id: number): AnalyzerGame {
  if (!validId(id) || xml.length > 1_000_000 || new TextEncoder().encode(xml).byteLength > 1_000_000
    || /<!\s*(?:DOCTYPE|ENTITY)/i.test(xml) || XMLValidator.validate(xml) !== true) {
    throw new Error("Invalid BGG response");
  }
  const data = new XMLParser({
    ignoreAttributes: false, attributeNamePrefix: "@_", parseAttributeValue: false,
    trimValues: false, ignoreDeclaration: true,
  }).parse(xml) as { items?: { item?: Item | Item[] } };
  const items = list(data.items?.item);
  const item = items[0];
  if (items.length !== 1 || !item || item["@_id"] !== String(id) || item["@_type"] !== "boardgame") {
    throw new BggIdentityError("Unexpected BGG identity");
  }
  const primary = list(item.name).filter(name => name?.["@_type"] === "primary");
  const title = cleanText(primary[0]?.["@_value"], 300);
  if (primary.length !== 1 || !title) throw new BggIdentityError("Missing BGG title");
  const links = list(item.link);
  const pick = (type: string) => [...new Set(links.filter(link => link?.["@_type"] === type)
    .map(link => cleanText(link["@_value"])).filter(Boolean))];
  const categories = pick("boardgamecategory");
  const mechanics = pick("boardgamemechanic");
  const designer = pick("boardgamedesigner").join("、");
  const artist = pick("boardgameartist").join("、");
  const minPlayers = positiveValue(item.minplayers);
  const maxPlayers = positiveValue(item.maxplayers);
  const playTime = positiveValue(item.maxplaytime);
  return {
    id, title, english: title,
    tags: categories.length && mechanics.length ? { categories, mechanics } : null,
    ...(minPlayers && maxPlayers && minPlayers <= maxPlayers ? { minPlayers, maxPlayers } : {}),
    ...(playTime ? { playTime } : {}),
    ...(designer ? { designer } : {}),
    ...(artist ? { artist } : {}),
  };
}

export async function fetchBuyBgg(id: number, token: string, request: typeof fetch = fetch) {
  if (!validId(id) || !token.trim()) throw new Error("BGG unavailable");
  const response = await request(`${endpoint}?id=${id}&type=boardgame`, {
    headers: { Authorization: `Bearer ${token.trim()}` },
    redirect: "error", signal: AbortSignal.timeout(2_500), cache: "no-store",
  });
  if (response.status === 400 || response.status === 404) throw new BggIdentityError("BGG identity unavailable");
  if (response.status !== 200) throw new Error("BGG temporarily unavailable");
  return parseBuyBgg(await readBggBody(response), id);
}
