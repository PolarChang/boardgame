import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/rules/knowledge/games/[gameId]/rulebooks/route";

describe("POST /api/rules/knowledge/games/:gameId/rulebooks", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("forwards a PDF multipart upload", async () => {
    const body = new FormData();
    body.set("file", new File(["pdf content"], "rulebook.pdf", { type: "application/pdf" }));
    body.set("language", "zh-TW");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ document_id: "doc-1" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST({
      url: "http://localhost/api/rules/knowledge/games/sky-mines/rulebooks",
      headers: new Headers({ "X-Knowledge-Admin": "admin-key" }),
      formData: vi.fn().mockResolvedValue(body),
    } as unknown as Request, {
      params: Promise.resolve({ gameId: "sky-mines" }),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ document_id: "doc-1" });
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:8000/api/knowledge/games/sky-mines/rulebooks",
      expect.objectContaining({ method: "POST", body: expect.any(FormData) }),
    );
  });

  it("blocks unauthenticated or cross-origin rulebook uploads before reading multipart body", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const formDataSpy = vi.fn();

    const unauth = await POST({
      url: "http://localhost/api/rules/knowledge/games/sky-mines/rulebooks",
      headers: new Headers(),
      formData: formDataSpy,
    } as unknown as Request, {
      params: Promise.resolve({ gameId: "sky-mines" }),
    });
    expect(unauth.status).toBe(401);

    const crossOrigin = await POST({
      url: "http://localhost/api/rules/knowledge/games/sky-mines/rulebooks",
      headers: new Headers({ "X-Knowledge-Admin": "admin-key", origin: "https://evil.test" }),
      formData: formDataSpy,
    } as unknown as Request, {
      params: Promise.resolve({ gameId: "sky-mines" }),
    });
    expect(crossOrigin.status).toBe(403);
    expect(formDataSpy).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects a non-PDF upload", async () => {
    const body = new FormData();
    body.set("file", new File(["not a PDF"], "notes.txt", { type: "text/plain" }));

    const response = await POST({
      url: "http://localhost/api/rules/knowledge/games/sky-mines/rulebooks",
      headers: new Headers({ "X-Knowledge-Admin": "admin-key" }),
      formData: vi.fn().mockResolvedValue(body),
    } as unknown as Request, {
      params: Promise.resolve({ gameId: "sky-mines" }),
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "A PDF file is required" });
  });

  it("verifies admin credentials against private upstream when KNOWLEDGE_PRIVATE_API_URL differs from BOARDGAME_RULES_API_URL", async () => {
    vi.stubEnv("KNOWLEDGE_PRIVATE_API_URL", "http://127.0.0.1:8099");
    vi.stubEnv("KNOWLEDGE_PRIVATE_API_KEY", "private-bridge-secret");
    vi.stubEnv("BOARDGAME_RULES_API_URL", "https://cloud-rules.example.test");
    vi.stubEnv("RULES_API_KEY", "cloud-rules-key");
    vi.stubEnv("COMMUNITY_PROXY_SECRET", "split-deployment-proxy-secret");
    const body = new FormData();
    body.set("file", new File(["pdf content"], "rulebook.pdf", { type: "application/pdf" }));

    // 1. Upstream rejects invalid admin key with 401 -> proxy aborts before forwarding PDF
    const fetchMock401 = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ detail: "Unauthorized" }), { status: 401 }));
    vi.stubGlobal("fetch", fetchMock401);

    const rejected = await POST({
      url: "http://localhost/api/rules/knowledge/games/sky-mines/rulebooks",
      headers: new Headers({ "X-Knowledge-Admin": "invalid-token" }),
      formData: vi.fn().mockResolvedValue(body),
    } as unknown as Request, {
      params: Promise.resolve({ gameId: "sky-mines" }),
    });
    expect(rejected.status).toBe(401);
    expect(fetchMock401).toHaveBeenCalledTimes(1);

    // 2. Upstream confirms valid admin key with 200 -> proxy forwards PDF to BOARDGAME_RULES_API_URL with HMAC-signed proof (not raw ksession token)
    const fetchMock200 = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ authenticated: true }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ document_id: "doc-verified" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock200);

    const accepted = await POST({
      url: "http://localhost/api/rules/knowledge/games/sky-mines/rulebooks",
      headers: new Headers({ "X-Knowledge-Admin": "ksession." + "a".repeat(64) }),
      formData: vi.fn().mockResolvedValue(body),
    } as unknown as Request, {
      params: Promise.resolve({ gameId: "sky-mines" }),
    });
    expect(accepted.status).toBe(200);
    expect(await accepted.json()).toEqual({ document_id: "doc-verified" });
    expect(fetchMock200).toHaveBeenCalledTimes(2);
    expect(fetchMock200.mock.calls[1][0]).toBe("https://cloud-rules.example.test/api/knowledge/games/sky-mines/rulebooks");
    expect(fetchMock200.mock.calls[1][1].headers).toMatchObject({
      "X-Knowledge-Admin": "",
      "X-Rules-API-Key": "cloud-rules-key",
      "X-Knowledge-Admin-Timestamp": expect.stringMatching(/^\d+$/),
      "X-Knowledge-Admin-Signature": expect.stringMatching(/^[a-f0-9]{64}$/),
    });
    vi.unstubAllEnvs();
  });
});
