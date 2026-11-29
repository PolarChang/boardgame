import { afterEach, expect, it, vi } from "vitest";
import { syncEditorialRelease } from "./editorial-release-proxy";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("keeps private authentication out of cloud requests and only forwards the exported release", async () => {
  vi.stubEnv("KNOWLEDGE_PRIVATE_API_URL", "https://private.example");
  vi.stubEnv("BOARDGAME_RULES_API_URL", "https://public.example");
  vi.stubEnv("KNOWLEDGE_RELEASE_SYNC_KEY", "sync-secret".padEnd(32, "x"));
  const version = "a".repeat(64);
  const projected = { document: { blocks: [] }, images: {} };
  const upstream = vi.fn()
    .mockResolvedValueOnce(Response.json({ authenticated: true }))
    .mockResolvedValueOnce(Response.json(projected))
    .mockResolvedValueOnce(Response.json({ version, generation: 1 }));
  vi.stubGlobal("fetch", upstream);

  const response = await syncEditorialRelease(new Request("https://site.example/release", {
    method: "POST", headers: { origin: "https://site.example" },
    body: JSON.stringify({ operation: "publish", version, expected_generation: 0, document: { private: true } }),
  }), "game", "private-admin");

  expect(response.status).toBe(200);
  expect(upstream.mock.calls[1][0]).toMatch(/^https:\/\/private\.example\/.+\/export$/);
  expect(upstream.mock.calls[2][0]).toMatch(/^https:\/\/public\.example\//);
  const outgoing = upstream.mock.calls[2][1];
  expect(outgoing.headers["X-Knowledge-Admin"]).toBeUndefined();
  expect(JSON.parse(outgoing.body)).toEqual({ ...projected, expected_generation: 0 });
});

it("denies cross-origin mutation before talking to either store", async () => {
  const upstream = vi.fn();
  vi.stubGlobal("fetch", upstream);
  const response = await syncEditorialRelease(new Request("https://site.example/release", {
    method: "POST", headers: { origin: "https://other.example" },
  }), "game", "private-admin");
  expect(response.status).toBe(403);
  expect(upstream).not.toHaveBeenCalled();
});
