export type SiteSearchEntry = {
  title: string;
  topic: string;
  kind: string;
  content: string;
  href: string;
  designers?: string[];
  searchText: string;
};

type CachedCatalog = {
  entries: SiteSearchEntry[];
  expiresAt: number;
};

export const CATALOG_CACHE_TTL_MS = 5 * 60 * 1000;
let catalogCache: CachedCatalog | null = null;

export function normalizeSearchText(value: string): string {
  return value.normalize("NFKC").toLocaleLowerCase().trim();
}

export function createSearchEntry(raw: Omit<SiteSearchEntry, "searchText">): SiteSearchEntry {
  return {
    ...raw,
    searchText: normalizeSearchText(
      [raw.title, raw.topic, raw.content, ...(raw.designers ?? [])].join(" ")
    ),
  };
}

export function getCachedSiteSearchCatalog(): SiteSearchEntry[] | null {
  if (catalogCache && catalogCache.expiresAt > Date.now()) {
    return catalogCache.entries;
  }
  return null;
}

export function setCachedSiteSearchCatalog(entries: SiteSearchEntry[]): void {
  catalogCache = {
    entries,
    expiresAt: Date.now() + CATALOG_CACHE_TTL_MS,
  };
}

export function clearCachedSiteSearchCatalog(): void {
  catalogCache = null;
}
