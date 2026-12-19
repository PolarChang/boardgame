import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/collection-session", () => ({
  hasCollectionSession: vi.fn(),
}));

import { hasCollectionSession } from "@/lib/collection-session";
import { GET as getVideo, HEAD as headVideo } from "./route";
import { GET as getVideoStatus } from "./status/route";

const originalLocalFile = process.env.RULE_VIDEO_PILOT_LOCAL_FILE;
const originalDriveFileId = process.env.RULE_VIDEO_PILOT_DRIVE_FILE_ID;

afterEach(() => {
  vi.clearAllMocks();
  if (originalLocalFile === undefined) delete process.env.RULE_VIDEO_PILOT_LOCAL_FILE;
  else process.env.RULE_VIDEO_PILOT_LOCAL_FILE = originalLocalFile;
  if (originalDriveFileId === undefined) delete process.env.RULE_VIDEO_PILOT_DRIVE_FILE_ID;
  else process.env.RULE_VIDEO_PILOT_DRIVE_FILE_ID = originalDriveFileId;
});

describe("pilot rule video API routes", () => {
  it("returns 401 with zero video bytes when unauthenticated, non-admin, or logged out", async () => {
    vi.mocked(hasCollectionSession).mockResolvedValue(false);

    const videoRes = await getVideo(
      new Request("http://localhost/api/rules/knowledge/games/bgg-281442/video"),
      { params: Promise.resolve({ gameId: "bgg-281442" }) }
    );
    expect(videoRes.status).toBe(401);
    expect(videoRes.headers.get("cache-control")).toContain("no-store");
    expect(videoRes.headers.get("content-type")).toContain("application/json");
    const body = await videoRes.json();
    expect(body.error).toBeTruthy();

    const headRes = await headVideo(
      new Request("http://localhost/api/rules/knowledge/games/bgg-281442/video", { method: "HEAD" }),
      { params: Promise.resolve({ gameId: "bgg-281442" }) }
    );
    expect(headRes.status).toBe(401);

    const statusRes = await getVideoStatus(
      new Request("http://localhost/api/rules/knowledge/games/bgg-281442/video/status"),
      { params: Promise.resolve({ gameId: "bgg-281442" }) }
    );
    expect(statusRes.status).toBe(401);
  });

  it("rejects non-pilot games even for authenticated admins", async () => {
    vi.mocked(hasCollectionSession).mockResolvedValue(true);

    const videoRes = await getVideo(
      new Request("http://localhost/api/rules/knowledge/games/bgg-321608/video"),
      { params: Promise.resolve({ gameId: "bgg-321608" }) }
    );
    expect(videoRes.status).toBe(404);

    const statusRes = await getVideoStatus(
      new Request("http://localhost/api/rules/knowledge/games/bgg-321608/video/status"),
      { params: Promise.resolve({ gameId: "bgg-321608" }) }
    );
    expect(statusRes.status).toBe(200);
    expect(await statusRes.json()).toEqual({ available: false });
  });

  it("stays disabled by default when unconfigured", async () => {
    vi.mocked(hasCollectionSession).mockResolvedValue(true);
    delete process.env.RULE_VIDEO_PILOT_LOCAL_FILE;
    delete process.env.RULE_VIDEO_PILOT_DRIVE_FILE_ID;

    const statusRes = await getVideoStatus(
      new Request("http://localhost/api/rules/knowledge/games/bgg-281442/video/status"),
      { params: Promise.resolve({ gameId: "bgg-281442" }) }
    );
    expect(statusRes.status).toBe(200);
    expect(await statusRes.json()).toEqual({ available: false });

    const videoRes = await getVideo(
      new Request("http://localhost/api/rules/knowledge/games/bgg-281442/video"),
      { params: Promise.resolve({ gameId: "bgg-281442" }) }
    );
    expect(videoRes.status).toBe(404);
  });

  it("streams 206 byte ranges for authenticated admins on bgg-281442", async () => {
    vi.mocked(hasCollectionSession).mockResolvedValue(true);
    const dir = await mkdtemp(join(tmpdir(), "pilot-route-test-"));
    const mp4Path = join(dir, "neutral.mp4");
    const payload = Buffer.from("ftypmp42-neutral-test-video-payload");
    await writeFile(mp4Path, payload);
    process.env.RULE_VIDEO_PILOT_LOCAL_FILE = mp4Path;

    try {
      const statusRes = await getVideoStatus(
        new Request("http://localhost/api/rules/knowledge/games/bgg-281442/video/status"),
        { params: Promise.resolve({ gameId: "bgg-281442" }) }
      );
      expect(statusRes.status).toBe(200);
      expect(await statusRes.json()).toEqual({ available: true });

      const videoRes = await getVideo(
        new Request("http://localhost/api/rules/knowledge/games/bgg-281442/video", {
          headers: { Range: "bytes=0-7" },
        }),
        { params: Promise.resolve({ gameId: "bgg-281442" }) }
      );
      expect(videoRes.status).toBe(206);
      expect(videoRes.headers.get("content-range")).toBe(`bytes 0-7/${payload.length}`);
      expect(videoRes.headers.get("cache-control")).toBe(
        "private, no-store, no-cache, must-revalidate"
      );
      expect(await videoRes.text()).toBe("ftypmp42");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
