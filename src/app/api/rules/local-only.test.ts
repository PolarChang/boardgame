import { afterEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST as query } from "./query/route";
import { POST as importRulebook } from "./knowledge/games/[gameId]/rulebooks/import/route";
import { GET as readLegacyRules } from "./knowledge/games/[gameId]/rules/route";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
it("blocks both legacy model routes before any cloud request in local-only mode", async () => {
  vi.stubEnv("KNOWLEDGE_LOCAL_ONLY", "true");
  const send = vi.fn(); vi.stubGlobal("fetch", send);
  const response = await query(new NextRequest("http://localhost/api/rules/query", { method: "POST", body: JSON.stringify({ query: "rule" }) }));
  expect(response.status).toBe(410);
  expect((await response.json()).code).toBe("local_only");
  const imported = await importRulebook(new Request("http://localhost/import", { method: "POST", body: "{}" }), { params: Promise.resolve({ gameId: "test" }) });
  expect(imported.status).toBe(410);
  const rules = await readLegacyRules(new NextRequest("http://localhost/api?limit=1000"), { params: Promise.resolve({ gameId: "test" }) });
  expect(await rules.json()).toMatchObject({ rules: [], mode: "local-only" });
  expect(send).not.toHaveBeenCalled();
});
