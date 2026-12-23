import { generateKeyPairSync } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildPrivateMediaHeaders,
  createServiceAccountJwt,
  getDriveAccessToken,
  isPilotVideoGame,
  parseByteRange,
  PILOT_VIDEO_GAME_ID,
  resetDriveTokenCache,
  resolvePilotVideoSource,
  streamPilotVideo,
} from "./rule-pilot-video";

afterEach(() => {
  resetDriveTokenCache();
});

describe("rule-pilot-video helpers", () => {
  it("allows only the Trismegistus pilot game ID", () => {
    expect(isPilotVideoGame(PILOT_VIDEO_GAME_ID)).toBe(true);
    expect(isPilotVideoGame("bgg-321608")).toBe(false);
    expect(isPilotVideoGame("")).toBe(false);
  });

  it("parses valid single byte ranges and rejects invalid or multi-range headers", () => {
    expect(parseByteRange(null, 1000)).toEqual({ kind: "full" });
    expect(parseByteRange("bytes=0-", 1000)).toEqual({ kind: "partial", start: 0, end: 999 });
    expect(parseByteRange("bytes=100-199", 1000)).toEqual({ kind: "partial", start: 100, end: 199 });
    expect(parseByteRange("bytes=900-5000", 1000)).toEqual({ kind: "partial", start: 900, end: 999 });
    expect(parseByteRange("bytes=-200", 1000)).toEqual({ kind: "partial", start: 800, end: 999 });
    expect(parseByteRange("bytes=1000-1200", 1000)).toEqual({ kind: "invalid" });
    expect(parseByteRange("bytes=500-200", 1000)).toEqual({ kind: "invalid" });
    expect(parseByteRange("bytes=0-10, 20-30", 1000)).toEqual({ kind: "invalid" });
    expect(parseByteRange("items=0-10", 1000)).toEqual({ kind: "invalid" });
  });

  it("defaults to disabled when unconfigured or explicitly disabled", () => {
    expect(resolvePilotVideoSource({ NODE_ENV: "test" })).toEqual({ kind: "none" });
    expect(
      resolvePilotVideoSource({
        NODE_ENV: "test",
        RULE_VIDEO_PILOT_ENABLED: "0",
        RULE_VIDEO_PILOT_LOCAL_FILE: "tmp/test.mp4",
      })
    ).toEqual({ kind: "none" });
    expect(
      resolvePilotVideoSource({
        NODE_ENV: "test",
        RULE_VIDEO_PILOT_DRIVE_FILE_ID: "bad/id",
        RULE_VIDEO_DRIVE_ACCESS_TOKEN: "tok",
      })
    ).toEqual({ kind: "none" });
  });

  it("blocks local test file mode on Vercel deployments", () => {
    expect(
      resolvePilotVideoSource({
        NODE_ENV: "test",
        VERCEL: "1",
        RULE_VIDEO_PILOT_LOCAL_FILE: "tmp/neutral-test.mp4",
      })
    ).toEqual({ kind: "none" });

    const local = resolvePilotVideoSource({
      NODE_ENV: "test",
      RULE_VIDEO_PILOT_LOCAL_FILE: "tmp/neutral-test.mp4",
    });
    expect(local.kind).toBe("local");
  });

  it("resolves read-only Drive service account config and mints a drive.readonly JWT", async () => {
    const { privateKey } = generateKeyPairSync("rsa", {
      modulusLength: 2048,
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
      publicKeyEncoding: { type: "spki", format: "pem" },
    });

    const source = resolvePilotVideoSource({
      NODE_ENV: "test",
      RULE_VIDEO_PILOT_DRIVE_FILE_ID: "1AbCdEfGhIjKlMnOpQrStUvWxYz",
      RULE_VIDEO_DRIVE_CLIENT_EMAIL: "pilot-reader@example.iam.gserviceaccount.com",
      RULE_VIDEO_DRIVE_PRIVATE_KEY: privateKey,
    });
    expect(source.kind).toBe("drive");
    if (source.kind !== "drive") return;

    const jwt = createServiceAccountJwt(
      "pilot-reader@example.iam.gserviceaccount.com",
      privateKey,
      1_700_000_000
    );
    const payload = JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString("utf8"));
    expect(payload.scope).toBe("https://www.googleapis.com/auth/drive.readonly");
    expect(payload.iss).toBe("pilot-reader@example.iam.gserviceaccount.com");

    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(JSON.stringify({ access_token: "ya29.test-token", expires_in: 3600 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    const token1 = await getDriveAccessToken(source.auth, mockFetch);
    const token2 = await getDriveAccessToken(source.auth, mockFetch);
    expect(token1).toBe("ya29.test-token");
    expect(token2).toBe("ya29.test-token");
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("sets strict private no-store headers on all media responses", () => {
    const headers = buildPrivateMediaHeaders();
    expect(headers.get("cache-control")).toBe("private, no-store, no-cache, must-revalidate");
    expect(headers.get("vary")).toBe("Cookie");
    expect(headers.get("x-content-type-options")).toBe("nosniff");
    expect(headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });

  it("streams local MP4 with 200, 206 Range, HEAD, and 416", async () => {
    const dir = await mkdtemp(join(tmpdir(), "pilot-video-test-"));
    const mp4Path = join(dir, "sample.mp4");
    const bytes = Buffer.from("0123456789abcdefghijklmnopqrstuvwxyz");
    await writeFile(mp4Path, bytes);

    try {
      const env: NodeJS.ProcessEnv = { NODE_ENV: "test", RULE_VIDEO_PILOT_LOCAL_FILE: mp4Path };

      const fullRes = await streamPilotVideo(new Request("http://localhost/api/video"), { env });
      expect(fullRes.status).toBe(200);
      expect(fullRes.headers.get("accept-ranges")).toBe("bytes");
      expect(fullRes.headers.get("cache-control")).toContain("no-store");
      expect(Buffer.from(await fullRes.arrayBuffer())).toEqual(bytes);

      const rangeRes = await streamPilotVideo(
        new Request("http://localhost/api/video", { headers: { Range: "bytes=10-19" } }),
        { env }
      );
      expect(rangeRes.status).toBe(206);
      expect(rangeRes.headers.get("content-range")).toBe(`bytes 10-19/${bytes.length}`);
      expect(rangeRes.headers.get("content-length")).toBe("10");
      expect(await rangeRes.text()).toBe("abcdefghij");

      const headRes = await streamPilotVideo(
        new Request("http://localhost/api/video", { method: "HEAD", headers: { Range: "bytes=0-3" } }),
        { env }
      );
      expect(headRes.status).toBe(206);
      expect(headRes.headers.get("content-length")).toBe("4");
      expect(await headRes.text()).toBe("");

      const invalidRangeRes = await streamPilotVideo(
        new Request("http://localhost/api/video", { headers: { Range: "bytes=999-1000" } }),
        { env }
      );
      expect(invalidRangeRes.status).toBe(416);
      expect(invalidRangeRes.headers.get("content-range")).toBe(`bytes */${bytes.length}`);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("streams private Drive file with Range forwarding and hides Drive details on failure", async () => {
    const env: NodeJS.ProcessEnv = {
      NODE_ENV: "test",
      RULE_VIDEO_PILOT_DRIVE_FILE_ID: "1AbCdEfGhIjKlMnOpQrStUvWxYz",
      RULE_VIDEO_DRIVE_ACCESS_TOKEN: "ya29.readonly-token",
    };

    const mockFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response("chunk-data", {
        status: 206,
        headers: {
          "Content-Type": "video/mp4",
          "Content-Length": "10",
          "Content-Range": "bytes 0-9/100",
        },
      })
    );

    const res = await streamPilotVideo(
      new Request("http://localhost/api/video?fileId=attacker-id&url=https://evil.test", {
        headers: { Range: "bytes=0-9" },
      }),
      { env, fetchImpl: mockFetch }
    );
    expect(res.status).toBe(206);
    expect(res.headers.get("content-range")).toBe("bytes 0-9/100");
    expect(res.headers.get("cache-control")).toBe("private, no-store, no-cache, must-revalidate");
    expect(await res.text()).toBe("chunk-data");

    const [calledUrl, calledInit] = mockFetch.mock.calls[0];
    expect(String(calledUrl)).toBe(
      "https://www.googleapis.com/drive/v3/files/1AbCdEfGhIjKlMnOpQrStUvWxYz?alt=media"
    );
    expect(new Headers(calledInit?.headers).get("authorization")).toBe("Bearer ya29.readonly-token");
    expect(new Headers(calledInit?.headers).get("range")).toBe("bytes=0-9");

    const failingFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response("Drive 403 secret details for 1AbCdEfGhIjKlMnOpQrStUvWxYz", { status: 403 })
    );
    const errRes = await streamPilotVideo(new Request("http://localhost/api/video"), {
      env,
      fetchImpl: failingFetch,
    });
    expect(errRes.status).toBe(503);
    const errText = await errRes.text();
    expect(errText).toContain("暫時無法播放，請稍後再試");
    expect(errText).not.toContain("1AbCdEfGhIjKlMnOpQrStUvWxYz");
    expect(errText).not.toContain("ya29");
  });
});
