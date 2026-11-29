import { afterEach, expect, it, vi } from "vitest";
import { collectionSessionRequest } from "./collection-session";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it.each([
  ["1", "https://cloud.test", "cloud-key"],
  ["", "https://private.test", "private-key"],
])("selects the configured collection service for VERCEL=%s", async (vercel, origin, apiKey) => {
  vi.stubEnv("VERCEL", vercel);
  vi.stubEnv("BOARDGAME_RULES_API_URL", "https://cloud.test");
  vi.stubEnv("RULES_API_KEY", "cloud-key");
  vi.stubEnv("KNOWLEDGE_PRIVATE_API_URL", "https://private.test");
  vi.stubEnv("KNOWLEDGE_PRIVATE_API_KEY", "private-key");
  vi.stubEnv("COLLECTION_SESSION_KEY", "collection-key");
  const fetch = vi.fn().mockResolvedValue(new Response("{}"));
  vi.stubGlobal("fetch", fetch);

  await collectionSessionRequest("POST");

  expect(fetch).toHaveBeenCalledWith(new URL("/api/collection/session", origin), expect.objectContaining({
    headers: expect.objectContaining({ "X-Rules-API-Key": apiKey }),
  }));
});
