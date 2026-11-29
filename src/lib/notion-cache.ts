/**
 * In-memory cache with TTL and Stale-While-Revalidate (SWR) support for Notion API responses.
 * Speeds up repeated reads and eliminates cold-wait latency during background refreshes
 * while preserving immediate write invalidation and preventing cold/stale race conditions.
 */

interface CacheEntry<T> {
  data: T;
  freshUntil: number;
  staleUntil: number;
  version: number;
}

export interface CacheOptions {
  ttlMs?: number;
  staleTtlMs?: number;
}

const cache = new Map<string, CacheEntry<unknown>>();
const inFlightCold = new Map<string, Promise<unknown>>();
const inFlightRefresh = new Map<string, Promise<unknown>>();
const keyVersions = new Map<string, number>();

export const DEFAULT_TTL_MS = 30_000; // 30 seconds fresh
export const DEFAULT_STALE_TTL_MS = 300_000; // 5 minutes stale-while-revalidate window

function getKeyVersion(key: string): number {
  return keyVersions.get(key) ?? 0;
}

function bumpKeyVersion(key: string): number {
  const next = getKeyVersion(key) + 1;
  keyVersions.set(key, next);
  return next;
}

export function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.freshUntil) {
    if (Date.now() > entry.staleUntil) {
      cache.delete(key);
    }
    return null;
  }
  return entry.data as T;
}

export function setCache<T>(
  key: string,
  data: T,
  ttlMs = DEFAULT_TTL_MS,
  staleTtlMs = Math.max(ttlMs, DEFAULT_STALE_TTL_MS)
): void {
  const now = Date.now();
  const version = bumpKeyVersion(key);
  inFlightCold.delete(key);
  inFlightRefresh.delete(key);
  cache.set(key, {
    data,
    freshUntil: now + ttlMs,
    staleUntil: now + Math.max(ttlMs, staleTtlMs),
    version,
  });
}

export async function getOrFetchCached<T>(
  key: string,
  fetcher: () => Promise<T>,
  options?: CacheOptions
): Promise<T> {
  const ttlMs = options?.ttlMs ?? DEFAULT_TTL_MS;
  const staleTtlMs = options?.staleTtlMs ?? Math.max(ttlMs, DEFAULT_STALE_TTL_MS);
  const now = Date.now();
  const entry = cache.get(key) as CacheEntry<T> | undefined;

  if (entry) {
    if (now <= entry.freshUntil) {
      return entry.data;
    }
    if (now <= entry.staleUntil) {
      // Stale-While-Revalidate: return stale data immediately and trigger a single background refresh
      if (!inFlightRefresh.has(key)) {
        const startVersion = getKeyVersion(key);
        const refreshPromise = fetcher()
          .then((freshData) => {
            if (getKeyVersion(key) === startVersion) {
              setCache(key, freshData, ttlMs, staleTtlMs);
            }
            return freshData;
          })
          .catch(() => {
            // Keep existing stale entry if background refresh fails
          })
          .finally(() => {
            if (inFlightRefresh.get(key) === refreshPromise) {
              inFlightRefresh.delete(key);
            }
          });
        inFlightRefresh.set(key, refreshPromise);
      }
      return entry.data;
    }
    cache.delete(key);
  }

  const existingCold = inFlightCold.get(key) as Promise<T> | undefined;
  if (existingCold) {
    return existingCold;
  }

  const startVersion = getKeyVersion(key);
  const coldPromise = fetcher()
    .then((data) => {
      if (getKeyVersion(key) === startVersion) {
        setCache(key, data, ttlMs, staleTtlMs);
      }
      return data;
    })
    .finally(() => {
      if (inFlightCold.get(key) === coldPromise) {
        inFlightCold.delete(key);
      }
    });

  inFlightCold.set(key, coldPromise);
  return coldPromise;
}

export function invalidateCache(keyPrefix?: string): void {
  if (!keyPrefix) {
    for (const key of new Set([...cache.keys(), ...inFlightCold.keys(), ...inFlightRefresh.keys(), ...keyVersions.keys()])) {
      bumpKeyVersion(key);
    }
    cache.clear();
    inFlightCold.clear();
    inFlightRefresh.clear();
    return;
  }
  const matchingKeys = new Set<string>();
  for (const key of cache.keys()) {
    if (key.startsWith(keyPrefix)) matchingKeys.add(key);
  }
  for (const key of inFlightCold.keys()) {
    if (key.startsWith(keyPrefix)) matchingKeys.add(key);
  }
  for (const key of inFlightRefresh.keys()) {
    if (key.startsWith(keyPrefix)) matchingKeys.add(key);
  }
  for (const key of keyVersions.keys()) {
    if (key.startsWith(keyPrefix)) matchingKeys.add(key);
  }
  for (const key of matchingKeys) {
    bumpKeyVersion(key);
    cache.delete(key);
    inFlightCold.delete(key);
    inFlightRefresh.delete(key);
  }
}
