import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSession, sessionCookie } from "@/lib/editorial-session";
import { GET, POST } from "./route";

describe("GET /api/rules/knowledge/local-models", () => {
  let cookieHeader = "";

  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
    const token = createSession("test-admin-key");
    cookieHeader = `${sessionCookie}=${token}`;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("rejects unauthenticated requests with 401 and no-store", async () => {
    const response = await GET(new Request("http://localhost:3000/api/rules/knowledge/local-models"));
    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("proxies readiness with X-Knowledge-Admin when session cookie is present", async () => {
    const payload = {
      status: "ready",
      cloud_fallback: false,
      capabilities: {
        qa: { model: "qwen3:8b", installed: true },
        category: { model: "gemma4:e2b-it-q4_K_M", installed: true },
      },
      installed_models: [{ name: "gemma4:e2b-it-q4_K_M" }],
    };
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } }),
    );
    const request = new Request("http://localhost:3000/api/rules/knowledge/local-models", {
      headers: { cookie: cookieHeader },
    });
    const response = await GET(request);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.json()).toEqual(payload);
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/local\/readiness$/),
      expect.objectContaining({
        headers: expect.objectContaining({ "X-Knowledge-Admin": "test-admin-key" }),
      }),
    );
  });

  it("rejects unauthenticated POST verify requests", async () => {
    const response = await POST(
      new Request("http://localhost:3000/api/rules/knowledge/local-models", {
        method: "POST",
        headers: { "Content-Type": "application/json", origin: "http://localhost:3000" },
        body: JSON.stringify({ model: "gemma4:e2b-it-q4_K_M" }),
      }),
    );
    expect(response.status).toBe(401);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("forwards authenticated POST verify with requested model", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ model: "gemma4:e2b-it-q4_K_M", requested: true, verified: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const response = await POST(
      new Request("http://localhost:3000/api/rules/knowledge/local-models", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          origin: "http://localhost:3000",
          cookie: cookieHeader,
        },
        body: JSON.stringify({ model: "gemma4:e2b-it-q4_K_M" }),
      }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      model: "gemma4:e2b-it-q4_K_M",
      requested: true,
      verified: true,
    });
  });
});
