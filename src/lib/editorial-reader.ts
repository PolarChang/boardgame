import { ids, pages, type EditorialBlock, type EditorialDocument } from "./editorial";
const normalize = (value: string) => value.normalize("NFKC").toLowerCase().trim();
export function matchReasons(doc: EditorialDocument, block: EditorialBlock, query: string) {
  const terms = [query.trim(), ...(query.match(/[a-z0-9]+(?:[-_.][a-z0-9]+)*|[\u3400-\u9fff]+/gi) || [])].filter(Boolean);
  const groups = doc.blocks.filter(b => b.kind === "術語").map(b => [b.fields.中文?.replace(/\s*[（(]暫定譯名[)）]/g, ""), b.fields.原文, ...ids(b.fields.別名)].filter((s): s is string => !!s && !["無", "不適用", "未確認"].includes(s)));
  const reasons = terms.flatMap(term => {
    const aliases = [term, ...groups.filter(group => group.some(alias => normalize(alias) === normalize(term))).flat()];
    return aliases.flatMap(alias => [["編號", block.id], ...Object.entries(block.fields)].filter(([, value]) => normalize(value).includes(normalize(alias))).map(([field]) => ({ field, term: alias, alias: normalize(alias) !== normalize(term) ? term : "" })));
  });
  return [...new Map(reasons.map(r => [`${r.field}:${normalize(r.term)}`, r])).values()].slice(0, 4);
}
export function relatedEntries(doc: EditorialDocument, block: EditorialBlock) {
  return doc.blocks.filter(b => ["規則", "FAQ"].includes(b.kind) && b.id !== block.id && [
    ids(block.fields.相關規則).includes(b.id), ids(block.fields.引用).includes(b.id),
    ids(b.fields.相關規則).includes(block.id), ids(b.fields.引用).includes(block.id),
  ].some(Boolean));
}
export function pdfPageLink(value: string, pageText: string) {
  try {
    const url = new URL(value);
    if (!["https:", "http:"].includes(url.protocol)) return null;
    const page = pages(pageText)[0];
    const googleDocumentPdf = url.origin === "https://docs.google.com"
      && /^\/document\/d\/[\w-]+\/export$/.test(url.pathname)
      && url.searchParams.get("format") === "pdf";
    const directPdf = /\.pdf$/i.test(url.pathname) || googleDocumentPdf;
    if (page && directPdf) url.hash = `page=${page}`;
    return { href: url.href, page: directPdf ? page : undefined };
  } catch { return null; }
}

// FAQ page locations come from their cited rules in this same document.
export function entryPages(doc: EditorialDocument, block: EditorialBlock, sourceId: string): number[] {
  const entries = block.kind === "FAQ"
    ? doc.blocks.filter(b => b.kind === "規則" && ids(block.fields.引用).includes(b.id))
    : [block];
  return [...new Set(entries.filter(b => ids(b.fields.來源).includes(sourceId)).flatMap(b => pages(b.fields.PDF頁碼)))].sort((a, b) => a - b);
}

export function sourcePageCount(source?: EditorialBlock): number {
  const count = Number(source?.fields.PDF頁數);
  return Number.isInteger(count) && count > 0 && count <= 1000 ? count : 0;
}

export const FULL_RULES_QUERY_KEYS = ["q", "block", "category", "topic", "source", "page", "flow", "node"] as const;

export function hasFullRulesQueryParams(searchParams: URLSearchParams): boolean {
  return FULL_RULES_QUERY_KEYS.some((key) => searchParams.has(key));
}

export function resolveInitialPendingId(
  view: "rules" | "source" | "questions" | "community",
  hasFormalDocument: boolean,
  pendingVersions: { id: string; submitted_at: string }[] | undefined,
  requestedPendingId: string
): string {
  if (view === "questions") return "";
  const candidates = pendingVersions || [];
  if (requestedPendingId && candidates.some((item) => item.id === requestedPendingId)) {
    return requestedPendingId;
  }
  if (!hasFormalDocument) {
    return candidates[0]?.id || "";
  }
  return "";
}

export function reconcileRestoredLocationSearch(
  currentHref: string,
  savedState: unknown
): { updatedUrl: URL; restoredY: number } | null {
  if (!savedState || typeof savedState !== "object") return null;
  const candidate = savedState as { search?: unknown; y?: unknown };
  if (typeof candidate.search !== "string" || typeof candidate.y !== "number" || !Number.isFinite(candidate.y) || candidate.y < 0) {
    return null;
  }
  const url = new URL(currentHref);
  const hasExplicitNonLibraryParams = [...url.searchParams.keys()].some((key) => key !== "library");
  const savedParams = new URLSearchParams(candidate.search);
  savedParams.delete("library");
  const currentParams = new URLSearchParams(url.search);
  currentParams.delete("library");
  savedParams.sort();
  currentParams.sort();

  if (!hasExplicitNonLibraryParams || savedParams.toString() === currentParams.toString()) {
    if (url.searchParams.has("library")) {
      savedParams.set("library", url.searchParams.get("library")!);
    }
    url.search = savedParams.toString();
    return { updatedUrl: url, restoredY: candidate.y };
  }
  return null;
}


export function formatDisplayVersion(
  document: EditorialDocument | null | undefined,
  rawVersion?: string
): string {
  const docVersion = document?.blocks
    .find((b) => b.kind === "文件")
    ?.fields.版本?.trim();
  if (docVersion && docVersion !== "未確認") return docVersion;

  const sourceVersion = document?.blocks
    .find((b) => b.kind === "來源" && b.fields.版本?.trim())
    ?.fields.版本?.trim();
  if (sourceVersion && sourceVersion !== "未確認") return sourceVersion;

  const trimmed = (rawVersion || "").trim();
  if (!trimmed) return "";
  if (
    /^[a-f0-9]{12,}$/i.test(trimmed) ||
    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(trimmed) ||
    /^(rev|ver|v)?[-_]?[a-f0-9]{16,}$/i.test(trimmed) ||
    (trimmed.length >= 24 && !/\s/.test(trimmed))
  ) {
    return "";
  }
  return trimmed;
}
