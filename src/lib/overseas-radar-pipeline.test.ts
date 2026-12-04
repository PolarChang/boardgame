import { describe, expect, it, vi } from "vitest";
import {
  enforceGameplayReviewTag,
  startRadarParse,
  type RadarPipelineConfig,
} from "./overseas-radar-pipeline";

const TEST_URL = "https://www.youtube.com/watch?v=OPyea0CF4BY";

describe("overseas-radar zero-cost pipeline", () => {
  it("rejects invalid URLs with zero external calls", async () => {
    const fetchMock = vi.fn();
    const res = await startRadarParse("https://example.com/not-youtube", {
      googleApiKey: "test-key",
      googleBillingCheckUrl: "http://127.0.0.1:9999/billing",
      googleFreeParseUrl: "http://127.0.0.1:9999/parse",
      relayBaseUrl: "http://127.0.0.1:9999",
    }, fetchMock as unknown as typeof fetch);

    expect(res.status).toBe("stopped");
    if (res.status === "stopped") expect(res.code).toBe("INVALID_URL");
    expect(res.googleCalls).toBe(0);
    expect(res.localDispatches).toBe(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("Phase 1 default: hard-disables Google even when key and billing URL are present (0 Google calls)", async () => {
    const calls: string[] = [];
    const fetchMock = vi.fn(async (url: string) => {
      calls.push(url);
      if (url.includes("/jobs")) {
        return new Response(
          JSON.stringify({ jobId: "job_phase1_1", deduplicated: false, status: "queued", progress: "等待本機領取" }),
          { status: 201 }
        );
      }
      throw new Error(`Unexpected call to ${url}`);
    });

    const res = await startRadarParse(
      TEST_URL,
      {
        googleEnabled: false,
        googleApiKey: "should-never-be-used",
        googleBillingCheckUrl: "http://127.0.0.1:4100/billing",
        googleFreeParseUrl: "http://127.0.0.1:4100/google-parse",
        relayBaseUrl: "http://127.0.0.1:4200",
      },
      fetchMock as unknown as typeof fetch
    );

    expect(res.status).toBe("local_queued");
    expect(res.googleCalls).toBe(0);
    expect(res.localDispatches).toBe(1);
    expect(calls.filter((u) => u.includes("4100"))).toHaveLength(0);
  });

  it("Path 1: uses verified free Google project once and does not call local relay", async () => {
    const calls: string[] = [];
    const fetchMock = vi.fn(async (url: string) => {
      calls.push(url);
      if (url.includes("/billing")) {
        return new Response(
          JSON.stringify({ ok: true, billingEnabled: false, projectIndependent: true, freeTierConfirmed: true }),
          { status: 200 }
        );
      }
      if (url.includes("/google-parse")) {
        return new Response(
          JSON.stringify({
            model: "gemini-free-tier",
            draftText: "44:49 [玩法] Dice Arcana：擲骰後放置，放該類骰子時修改骰池另一顆。",
          }),
          { status: 200 }
        );
      }
      throw new Error(`Unexpected call to ${url}`);
    });

    const config: RadarPipelineConfig = {
      googleEnabled: true,
      googleApiKey: "test-free-key",
      googleBillingCheckUrl: "http://127.0.0.1:4100/billing",
      googleFreeParseUrl: "http://127.0.0.1:4100/google-parse",
      relayBaseUrl: "http://127.0.0.1:4200",
    };
    const res = await startRadarParse(TEST_URL, config, fetchMock as unknown as typeof fetch);

    expect(res.status).toBe("completed");
    if (res.status === "completed") {
      expect(res.provider).toBe("google_free");
      expect(res.draftText).toContain("[玩法｜待人工核對]");
      expect(res.googleCalls).toBe(1);
      expect(res.localDispatches).toBe(0);
    }
    expect(calls.filter((u) => u.includes("/google-parse"))).toHaveLength(1);
    expect(calls.filter((u) => u.includes("4200"))).toHaveLength(0);
  });

  it("Path 2: skips Google completely (0 parse calls) when billing status is unknown and dispatches to local relay", async () => {
    const calls: string[] = [];
    const fetchMock = vi.fn(async (url: string) => {
      calls.push(url);
      if (url.includes("/billing")) {
        return new Response(JSON.stringify({ ok: false, billingEnabled: null }), { status: 200 });
      }
      if (url.includes("/jobs")) {
        return new Response(
          JSON.stringify({ jobId: "job_local_1", deduplicated: false, status: "queued", progress: "等待本機領取" }),
          { status: 201 }
        );
      }
      throw new Error(`Unexpected call to ${url}`);
    });

    const res = await startRadarParse(
      TEST_URL,
      {
        googleEnabled: true,
        googleApiKey: "test-key",
        googleBillingCheckUrl: "http://127.0.0.1:4100/billing",
        googleFreeParseUrl: "http://127.0.0.1:4100/google-parse",
        relayBaseUrl: "http://127.0.0.1:4200",
      },
      fetchMock as unknown as typeof fetch
    );

    expect(res.status).toBe("local_queued");
    expect(res.googleCalls).toBe(0);
    expect(res.localDispatches).toBe(1);
    expect(calls.filter((u) => u.includes("/google-parse"))).toHaveLength(0);
  });

  it("Path 3: does not retry Google after 429 and stops cleanly when local worker is offline", async () => {
    const calls: string[] = [];
    const fetchMock = vi.fn(async (url: string) => {
      calls.push(url);
      if (url.includes("/billing")) {
        return new Response(
          JSON.stringify({ ok: true, billingEnabled: false, projectIndependent: true, freeTierConfirmed: true }),
          { status: 200 }
        );
      }
      if (url.includes("/google-parse")) {
        return new Response(JSON.stringify({ error: "quota exceeded" }), { status: 429 });
      }
      if (url.includes("/jobs")) {
        return new Response(JSON.stringify({ code: "WORKER_OFFLINE", error: "offline" }), { status: 503 });
      }
      throw new Error(`Unexpected call to ${url}`);
    });

    const res = await startRadarParse(
      TEST_URL,
      {
        googleEnabled: true,
        googleApiKey: "test-key",
        googleBillingCheckUrl: "http://127.0.0.1:4100/billing",
        googleFreeParseUrl: "http://127.0.0.1:4100/google-parse",
        relayBaseUrl: "http://127.0.0.1:4200",
      },
      fetchMock as unknown as typeof fetch
    );

    expect(res.status).toBe("stopped");
    if (res.status === "stopped") {
      expect(res.code).toBe("WORKER_OFFLINE");
      expect(res.reason).toContain("Google 免費額度已用完");
      expect(res.reason).toContain("本機目前未連線");
      expect(res.reason).toContain("本次已停止，未使用付費服務");
    }
    expect(res.googleCalls).toBe(1);
    expect(res.localDispatches).toBe(0);
    expect(calls.filter((u) => u.includes("/google-parse"))).toHaveLength(1);
  });

  it("Path 4: stops cleanly without upgrading when relay is unavailable", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("/jobs")) throw new Error("ECONNREFUSED");
      return new Response("not found", { status: 404 });
    });

    const res = await startRadarParse(
      TEST_URL,
      {
        relayBaseUrl: "http://127.0.0.1:4299",
      },
      fetchMock as unknown as typeof fetch
    );

    expect(res.status).toBe("stopped");
    if (res.status === "stopped") {
      expect(res.code).toBe("RELAY_UNAVAILABLE");
      expect(res.reason).toContain("免費轉送服務不可用");
      expect(res.reason).toContain("本次已停止，未使用付費服務");
    }
    expect(res.googleCalls).toBe(0);
    expect(res.localDispatches).toBe(0);
  });

  it("always enforces 待人工核對 on [玩法] lines", () => {
    const out = enforceGameplayReviewTag("22:58 [人氣] Queen Alice：排隊 2.5 小時。\n44:49 [玩法] Dice Arcana：擲骰。");
    expect(out).toContain("22:58 [人氣] Queen Alice");
    expect(out).toContain("44:49 [玩法｜待人工核對] Dice Arcana");
    expect(out).toContain("請核對誰做、誰得分或受影響、什麼條件才觸發");
  });
});
