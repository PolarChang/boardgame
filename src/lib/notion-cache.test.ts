import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getCached, getOrFetchCached, invalidateCache, setCache } from "./notion-cache";

describe("notion-cache with Stale-While-Revalidate (SWR)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    invalidateCache();
  });

  afterEach(() => {
    invalidateCache();
    vi.useRealTimers();
  });

  it("maintains backward compatibility for getCached, setCache, and prefix invalidation", () => {
    setCache("notion:games", ["brass"], 1000);
    setCache("notion:plays", ["play1"], 1000);
    expect(getCached("notion:games")).toEqual(["brass"]);

    vi.advanceTimersByTime(1001);
    expect(getCached("notion:games")).toBeNull();

    setCache("notion:games", ["ark-nova"], 5000);
    invalidateCache("notion:games");
    expect(getCached("notion:games")).toBeNull();
  });

  it("serves fresh cache without re-fetching, serves stale cache immediately while refreshing in background, and forces fresh fetch after invalidation", async () => {
    let count = 0;
    const fetcher = vi.fn(async () => {
      count += 1;
      return `data-v${count}`;
    });

    // 1. Cold fetch
    const first = await getOrFetchCached("notion:test", fetcher, { ttlMs: 1000, staleTtlMs: 5000 });
    expect(first).toBe("data-v1");
    expect(fetcher).toHaveBeenCalledTimes(1);

    // 2. Fresh hit within 1000ms
    vi.advanceTimersByTime(500);
    const second = await getOrFetchCached("notion:test", fetcher, { ttlMs: 1000, staleTtlMs: 5000 });
    expect(second).toBe("data-v1");
    expect(fetcher).toHaveBeenCalledTimes(1);

    // 3. Stale hit (at 1500ms > ttlMs 1000ms, <= staleTtlMs 5000ms): returns stale immediately and refreshes in background
    vi.advanceTimersByTime(1000);
    const staleHit = await getOrFetchCached("notion:test", fetcher, { ttlMs: 1000, staleTtlMs: 5000 });
    expect(staleHit).toBe("data-v1");
    expect(fetcher).toHaveBeenCalledTimes(2);

    // Flush microtasks for background refresh completion
    await Promise.resolve();
    const afterRefresh = await getOrFetchCached("notion:test", fetcher, { ttlMs: 1000, staleTtlMs: 5000 });
    expect(afterRefresh).toBe("data-v2");
    expect(fetcher).toHaveBeenCalledTimes(2);

    // 4. Write invalidation clears stale & fresh immediately, next read awaits v3
    invalidateCache("notion:test");
    const afterInvalidation = await getOrFetchCached("notion:test", fetcher, { ttlMs: 1000, staleTtlMs: 5000 });
    expect(afterInvalidation).toBe("data-v3");
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it("deduplicates concurrent cold cache requests and prevents an older in-flight fetch from overwriting a newer snapshot", async () => {
    let resolveFirst!: (val: string) => void;
    let resolveSecond!: (val: string) => void;
    const firstFetcher = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveFirst = resolve;
        })
    );
    const secondFetcher = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveSecond = resolve;
        })
    );

    // 1. Concurrent cold requests share the same in-flight promise
    const reqA = getOrFetchCached("notion:race", firstFetcher);
    const reqB = getOrFetchCached("notion:race", firstFetcher);
    expect(firstFetcher).toHaveBeenCalledTimes(1);

    // 2. If cache is invalidated and a newer fetch finishes before the older in-flight fetch resolves,
    //    the older fetch must never overwrite the newer snapshot.
    invalidateCache("notion:race");
    const reqC = getOrFetchCached("notion:race", secondFetcher);
    expect(secondFetcher).toHaveBeenCalledTimes(1);

    resolveSecond("fresh-snapshot-v2");
    await expect(reqC).resolves.toBe("fresh-snapshot-v2");
    expect(getCached("notion:race")).toBe("fresh-snapshot-v2");

    // Older request resolves late
    resolveFirst("stale-snapshot-v1");
    await expect(reqA).resolves.toBe("stale-snapshot-v1");
    await expect(reqB).resolves.toBe("stale-snapshot-v1");
    // Cache must still hold the newer snapshot!
    expect(getCached("notion:race")).toBe("fresh-snapshot-v2");
  });

  it("prevents an older in-flight fetch from overwriting an explicit setCache write", async () => {
    let resolveCold!: (val: string) => void;
    const coldFetcher = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveCold = resolve;
        })
    );

    const coldReq = getOrFetchCached("notion:manual", coldFetcher);
    setCache("notion:manual", "manual-newer-v2");
    expect(getCached("notion:manual")).toBe("manual-newer-v2");

    resolveCold("cold-older-v1");
    await expect(coldReq).resolves.toBe("cold-older-v1");
    expect(getCached("notion:manual")).toBe("manual-newer-v2");
  });
});
