import { afterEach, expect, it, vi } from "vitest";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { getPlaySyncLeaseDir } from "./play-sync-lease";

afterEach(() => vi.unstubAllEnvs());

it("keeps serverless runtime writes outside the application bundle", () => {
  vi.stubEnv("BOARDGAME_PLAY_LEASE_DIR", undefined);
  vi.stubEnv("VERCEL", "1");
  expect(getPlaySyncLeaseDir()).toBe(join(tmpdir(), "boardgame-play-sync-leases-v1"));
});

it("also uses the writable system directory when system env exposure is off", () => {
  vi.stubEnv("BOARDGAME_PLAY_LEASE_DIR", undefined);
  vi.stubEnv("VERCEL", undefined);
  vi.stubEnv("NODE_ENV", "production");
  expect(dirname(getPlaySyncLeaseDir())).toBe(tmpdir());
});

it("retains the configured directory for local integration or explicitly shared storage", () => {
  const configured = join(tmpdir(), "boardgame-play-sync-configured-dir-test");
  vi.stubEnv("BOARDGAME_PLAY_LEASE_DIR", configured);
  vi.stubEnv("VERCEL", "1");
  expect(getPlaySyncLeaseDir()).toBe(configured);
});