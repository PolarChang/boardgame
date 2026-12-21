import { afterEach, expect, it, vi } from "vitest";
vi.mock("next/cache", () => ({unstable_cache: (run: unknown) => run}));
import { supplementAnalyzerTags } from "./analyzer-bgg-server";
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
it("deduplicates concurrent upstream calls even if the cache invokes its callback twice", async () => {
  vi.stubEnv("BGG_XML_API_TOKEN","fixture-token");
  const fetch = vi.fn().mockImplementation(() => Promise.resolve(new Response(
    '<items><item type="boardgame" id="42"><link type="boardgamecategory" value="Economic"/><link type="boardgamemechanic" value="Dice Rolling"/></item></items>')));
  vi.stubGlobal("fetch",fetch);
  const [a,b] = await Promise.all([supplementAnalyzerTags([42]),supplementAnalyzerTags([42])]);
  expect(a).toEqual({42:{categories:["Economic"],mechanics:["Dice Rolling"]}});
  expect(b).toEqual(a);
  expect(fetch).toHaveBeenCalledTimes(1);
});
it("makes no upstream calls without a token", async () => {
  vi.stubEnv("BGG_XML_API_TOKEN","");
  const fetch = vi.fn();
  vi.stubGlobal("fetch",fetch);
  expect(await supplementAnalyzerTags([42])).toEqual({});
  expect(fetch).not.toHaveBeenCalled();
});

it("reuses only the existing approved Bearer authorization, not a cookie", async () => {
  vi.stubEnv("BGG_XML_API_TOKEN", "");
  const fetch = vi.fn().mockImplementation(() => Promise.resolve(new Response(
    '<items><item type="boardgame" id="43"><link type="boardgamecategory" value="Economic"/><link type="boardgamemechanic" value="Dice Rolling"/></item></items>')));
  vi.stubGlobal("fetch",fetch);
  vi.stubEnv("BGG_AUTH_VALUE", "Session=not-a-token");
  expect(await supplementAnalyzerTags([43])).toEqual({});
  expect(fetch).not.toHaveBeenCalled();
  vi.stubEnv("BGG_AUTH_VALUE", "Bearer existing-application");
  expect(await supplementAnalyzerTags([43])).toHaveProperty("43");
  expect(fetch).toHaveBeenCalledWith(expect.stringContaining("boardgamegeek.com"),expect.objectContaining({headers:{Authorization:"Bearer existing-application"}}));
});