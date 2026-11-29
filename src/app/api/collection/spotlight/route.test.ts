import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, PUT } from "./route";

vi.mock("@/lib/collection-session", async load => ({
  ...await load<typeof import("@/lib/collection-session")>(),
  hasCollectionSession: async (request: Request) => request.headers.has("cookie"),
}));
vi.mock("@/lib/notion", () => ({
  getGamesFromNotion: async () => [
    { pageId: "owned", ownership: "Owned", minPlayers: 2, maxPlayers: 4, playTime: 30 },
    { pageId: "expansion", ownership: "Owned", type: "Expansion", playTime: 15 },
  ],
}));

const origin = "http://localhost";
function request(method: "GET" | "PUT", body?: object, authenticated = true, from = origin) {
  return new Request(origin + "/api/collection/spotlight", {
    method,
    headers: { origin: from, ...(authenticated ? { cookie: "test-session" } : {}) },
    body: body && JSON.stringify(body),
  });
}

describe("collection spotlight settings", () => {
  let directory: string;
  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "spotlight-test-"));
    vi.stubEnv("VERCEL", "0");
    vi.stubEnv("COLLECTION_SPOTLIGHT_FILE", join(directory, "spotlight.json"));
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  });

  it("rejects guests, cross-origin writes, duplicate themes and ineligible cover games", async () => {
    const body = { revision: null, items: [{ themeId: "quick", gameId: "expansion" }] };
    expect((await GET(request("GET", undefined, false))).status).toBe(401);
    expect((await PUT(request("PUT", body, false))).status).toBe(401);
    expect((await PUT(request("PUT", body, true, "https://elsewhere.example"))).status).toBe(403);
    expect((await PUT(request("PUT", { ...body, items: [...body.items, ...body.items] }))).status).toBe(400);
    expect((await PUT(request("PUT", body))).status).toBe(422);
    expect((await (await GET(request("GET"))).json()).revision).toBeNull();
  });

  it("persists ordered themes and an empty playlist, rejecting stale updates", async () => {
    const items = [{ themeId: "quick", gameId: "owned" }, { themeId: "four", gameId: null }];
    const current = await (await PUT(request("PUT", { revision: null, items }))).json();
    expect(current.items).toEqual(items);
    expect(await (await GET(request("GET"))).json()).toEqual(current);

    const [first, second] = await Promise.all([
      PUT(request("PUT", { revision: current.revision, items: [] })),
      PUT(request("PUT", { revision: current.revision, items: [] })),
    ]);
    expect([first.status, second.status].sort()).toEqual([200, 409]);
    expect((await (await GET(request("GET"))).json()).items).toEqual([]);
  });
});
