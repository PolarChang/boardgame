import { describe, expect, it, vi, afterEach } from "vitest";
import { mkdtempSync } from "node:fs";
import { resolve } from "node:path";
import {
  acquirePlaySyncCommitLock,
  acquirePlaySyncLease,
  clearPlaySyncLeaseForTest,
  isPlaySyncLeaseOwned,
  readPlaySyncLease,
  releasePlaySyncLease,
  renewPlaySyncLease,
  updatePlaySyncLease,
} from "@/lib/play-sync-lease";

const hooks = vi.hoisted(() => ({
  beforeUnlink: undefined as undefined | (() => void),
  afterUnlink: undefined as undefined | (() => void),
  beforeCreate: undefined as undefined | (() => void),
  afterCreate: undefined as undefined | (() => void),
  beforeRestore: undefined as undefined | (() => void),
  afterRestore: undefined as undefined | (() => void),
}));

vi.mock("node:fs", async (importOriginal) => {
  type FsModule = typeof import("node:fs");
  const actual = await importOriginal<FsModule & { default: FsModule }>();
  const writeFileSync = (...args: Parameters<typeof actual.writeFileSync>) => {
    const hook = hooks.beforeCreate;
    if (hook && typeof args[2] === "object" && args[2]?.flag === "wx") {
      hooks.beforeCreate = undefined;
      try {
        actual.unlinkSync(args[0] as string);
      } catch {
        // ignore if already absent
      }
      hook();
    }
    const result = actual.writeFileSync(...args);
    if (hook) {
      const after = hooks.afterCreate;
      hooks.afterCreate = undefined;
      after?.();
    }
    return result;
  };
  const renameSync = (...args: Parameters<typeof actual.renameSync>) => {
    const hook = hooks.beforeRestore;
    hooks.beforeRestore = undefined;
    hook?.();
    const result = actual.renameSync(...args);
    if (hook) {
      const after = hooks.afterRestore;
      hooks.afterRestore = undefined;
      after?.();
    }
    return result;
  };
  const unlinkSync = (path: Parameters<typeof actual.unlinkSync>[0]) => {
    if (String(path).endsWith(".tmp")) return actual.unlinkSync(path);
    const hook = hooks.beforeUnlink;
    hooks.beforeUnlink = undefined;
    hook?.();
    const result = actual.unlinkSync(path);
    const after = hooks.afterUnlink;
    hooks.afterUnlink = undefined;
    after?.();
    return result;
  };
  return {
    ...actual,
    writeFileSync,
    renameSync,
    unlinkSync,
    default: {
      ...actual.default,
      writeFileSync,
      renameSync,
      unlinkSync,
    },
  };
});

describe("play-sync-lease guarded release vs takeover interleaving", () => {
  afterEach(() => {
    hooks.beforeUnlink = undefined;
    hooks.afterUnlink = undefined;
    hooks.beforeCreate = undefined;
    hooks.afterCreate = undefined;
    hooks.beforeRestore = undefined;
    hooks.afterRestore = undefined;
    clearPlaySyncLeaseForTest("record");
    clearPlaySyncLeaseForTest("lease-record");
    clearPlaySyncLeaseForTest("next");
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it.each([
    [111, false],
    [10101, true],
  ])(
    "audit: real unlink at time %s preserves the new lock even if the guard expired before unlinkSync",
    (now, expectedContender) => {
      vi.stubEnv("BOARDGAME_PLAY_LEASE_DIR", mkdtempSync(resolve("tmp/review10-lock-")));
      const old = acquirePlaySyncCommitLock("record", "old", "a", 100, 10);
      if (!old.acquired) throw Error("fixture");
      let contender: boolean | undefined;
      hooks.beforeUnlink = () => {
        contender = acquirePlaySyncCommitLock("record", "new", "b", now, 10).acquired;
      };
      old.release();
      expect(contender).toBe(expectedContender);
      if (contender) {
        expect(acquirePlaySyncCommitLock("record", "third", "c", now + 1, 10).acquired).toBe(false);
      }
    },
  );

  it("audit: third writer cannot acquire commit lock between unlink and backup recovery", () => {
    vi.stubEnv("BOARDGAME_PLAY_LEASE_DIR", mkdtempSync(resolve("tmp/review11-lock-")));
    const old = acquirePlaySyncCommitLock("record", "old", "a", 100, 10);
    if (!old.acquired) throw Error("fixture");
    let second = false;
    let third = false;
    hooks.beforeUnlink = () => {
      second = acquirePlaySyncCommitLock("record", "new", "b", 10101, 10).acquired;
      hooks.afterUnlink = () => {
        third = acquirePlaySyncCommitLock("record", "third", "c", 10102, 10).acquired;
      };
    };
    old.release();
    expect(second).toBe(true);
    expect(third).toBe(false);
  });

  it("audit: third writer cannot acquire main lease between unlink and backup recovery", () => {
    vi.stubEnv("BOARDGAME_PLAY_LEASE_DIR", mkdtempSync(resolve("tmp/review11-main-")));
    const old = acquirePlaySyncLease("record", 100, 10);
    if (old.status !== "acquired") throw Error("fixture");
    let second = false;
    let third = false;
    let secondOwnerId = "";
    hooks.beforeUnlink = () => {
      const taken = acquirePlaySyncLease("record", 10101, 10);
      second = taken.status === "acquired";
      if (taken.status === "acquired") secondOwnerId = taken.ownerId;
      hooks.afterUnlink = () => {
        third = acquirePlaySyncLease("record", 10102, 10).status === "acquired";
      };
    };
    vi.spyOn(Date, "now").mockReturnValue(100);
    releasePlaySyncLease("record", old.ownerId);
    expect(second).toBe(true);
    expect(third).toBe(false);
    expect(readPlaySyncLease("record")?.ownerId).toBe(secondOwnerId);
  });

  it.each(["commit", "main"] as const)(
    "audit: %s precheck can miss backup after path deletion",
    (kind) => {
      vi.stubEnv("BOARDGAME_PLAY_LEASE_DIR", mkdtempSync(resolve("tmp/review12-gap-")));
      const acquire = (name: string, now: number) =>
        kind === "commit"
          ? acquirePlaySyncCommitLock("record", name, name, now, 10).acquired
          : acquirePlaySyncLease("record", now, 10).status === "acquired";
      expect(acquire("a", 100)).toBe(true);
      expect(acquire("b", 111)).toBe(true);
      let deleted = false;
      hooks.beforeCreate = () => {
        deleted = true;
      };
      const third = acquire("c", 112);
      expect(deleted).toBe(true);
      expect(third).toBe(false);
    },
  );

  it.each(["commit", "main"] as const)(
    "audit: %s backup restore does not clobber a newer holder that took over while restore was paused (including between first replace and reconciliation)",
    (kind) => {
      vi.stubEnv("BOARDGAME_PLAY_LEASE_DIR", mkdtempSync(resolve("tmp/review14-gap-")));
      const acquire = (name: string, now: number) =>
        kind === "commit"
          ? acquirePlaySyncCommitLock("record", name, name, now, 10).acquired
          : acquirePlaySyncLease("record", now, 10).status === "acquired";
      expect(acquire("a", 100)).toBe(true);
      expect(acquire("b", 111)).toBe(true);
      let deleted = false;
      let newer = false;
      let duringReconciliation = true;
      hooks.beforeCreate = () => {
        deleted = true;
        hooks.beforeRestore = () => {
          newer = acquire("d", 123);
          hooks.afterRestore = () => {
            duringReconciliation = acquire("e", 124);
          };
        };
      };
      const third = acquire("c", 112);
      expect(deleted).toBe(true);
      expect(third).toBe(false);
      expect(newer).toBe(true);
      expect(duringReconciliation).toBe(false);
      expect(acquire("f", 125)).toBe(false);
    },
  );

  it("audit: tentative wx cannot revoke the valid holder before backing off", () => {
    vi.stubEnv("BOARDGAME_PLAY_LEASE_DIR", mkdtempSync(resolve("tmp/review15-")));
    expect(acquirePlaySyncLease("record", 100, 10).status).toBe("acquired");
    const b = acquirePlaySyncLease("record", 111, 10);
    if (b.status !== "acquired") throw Error("fixture");
    let ownedDuring: boolean | undefined;
    hooks.beforeCreate = () => {
      hooks.afterCreate = () => {
        ownedDuring = isPlaySyncLeaseOwned("record", b.ownerId, 112);
      };
    };
    expect(acquirePlaySyncLease("record", 112, 10).status).toBe("busy");
    expect(isPlaySyncLeaseOwned("record", b.ownerId, 112)).toBe(true);
    expect(ownedDuring).toBe(true);
  });

  it("audit: paused renewal cannot overwrite a newer confirmed owner", () => {
    vi.stubEnv("BOARDGAME_PLAY_LEASE_DIR", mkdtempSync(resolve("tmp/review16-")));
    expect(acquirePlaySyncLease("record", 100, 10).status).toBe("acquired");
    const b = acquirePlaySyncLease("record", 111, 10);
    if (b.status !== "acquired") throw Error("fixture");
    let newer: ReturnType<typeof acquirePlaySyncLease> | undefined;
    hooks.beforeRestore = () => {
      newer = acquirePlaySyncLease("record", 10113, 10);
    };
    expect(renewPlaySyncLease("record", b.ownerId, 112, 10)).toBe(false);
    expect(newer?.status).toBe("acquired");
    if (newer?.status !== "acquired") throw Error("fixture takeover missing");
    expect(isPlaySyncLeaseOwned("record", newer.ownerId, 10114)).toBe(true);
  });

  it("audit: paused updatePlaySyncLease cannot overwrite a newer confirmed owner", () => {
    vi.stubEnv("BOARDGAME_PLAY_LEASE_DIR", mkdtempSync(resolve("tmp/review16-update-")));
    expect(acquirePlaySyncLease("record", 100, 10).status).toBe("acquired");
    const b = acquirePlaySyncLease("record", 111, 10);
    if (b.status !== "acquired") throw Error("fixture");
    let newer: ReturnType<typeof acquirePlaySyncLease> | undefined;
    hooks.beforeRestore = () => {
      newer = acquirePlaySyncLease("record", 10113, 10);
    };
    expect(updatePlaySyncLease("record", b.ownerId, { playId: "stale-play" }, 112)).toBe(false);
    expect(newer?.status).toBe("acquired");
    if (newer?.status !== "acquired") throw Error("fixture takeover missing");
    expect(isPlaySyncLeaseOwned("record", newer.ownerId, 10114)).toBe(true);
  });

  it("audit: paused renewal cannot resurrect ownership even after the newer confirmed owner has released", () => {
    vi.stubEnv("BOARDGAME_PLAY_LEASE_DIR", mkdtempSync(resolve("tmp/review17-release-")));
    expect(acquirePlaySyncLease("record", 100, 10).status).toBe("acquired");
    const b = acquirePlaySyncLease("record", 111, 10);
    if (b.status !== "acquired") throw Error("fixture");
    let newer: ReturnType<typeof acquirePlaySyncLease> | undefined;
    let released = false;
    hooks.beforeRestore = () => {
      newer = acquirePlaySyncLease("record", 10113, 10);
      if (newer.status === "acquired") {
        released = releasePlaySyncLease("record", newer.ownerId, 10114);
      }
    };
    const renewed = renewPlaySyncLease("record", b.ownerId, 112, 30000);
    expect(newer?.status).toBe("acquired");
    if (newer?.status !== "acquired") throw Error("fixture takeover missing");
    expect(released).toBe(true);
    expect({ renewed, oldOwned: isPlaySyncLeaseOwned("record", b.ownerId, 10115) }).toEqual({
      renewed: false,
      oldOwned: false,
    });
  });

  it("audit: acquisition after release must agree with ownership lookup", () => {
    vi.stubEnv("BOARDGAME_PLAY_LEASE_DIR", mkdtempSync(resolve("tmp/review17-next-")));
    expect(acquirePlaySyncLease("next", 100, 10).status).toBe("acquired");
    const first = acquirePlaySyncLease("next", 111, 10);
    expect(first.status).toBe("acquired");
    const second = acquirePlaySyncLease("next", 122, 10);
    if (second.status !== "acquired") throw Error("fixture");
    expect(releasePlaySyncLease("next", second.ownerId, 123)).toBe(true);
    const next = acquirePlaySyncLease("next", 124, 10);
    if (next.status !== "acquired") throw Error("fixture");
    expect(isPlaySyncLeaseOwned("next", next.ownerId, 124)).toBe(true);
  });

  it.each(["commit", "main"] as const)(
    "audit: %s fast-path promotion must reject a superseded tentative holder",
    (kind) => {
      vi.stubEnv("BOARDGAME_PLAY_LEASE_DIR", mkdtempSync(resolve("tmp/review18-")));
      const acquire = (id: string, now: number) =>
        kind === "commit"
          ? acquirePlaySyncCommitLock("record", id, id, now, 10).acquired
          : acquirePlaySyncLease("record", now, 10).status === "acquired";
      let takeover = false;
      hooks.beforeRestore = () => {
        takeover = acquire("new", 111);
      };
      const original = acquire("old", 100);
      expect(takeover).toBe(true);
      expect(original).toBe(false);
    },
  );

  it.each(["commit", "main"] as const)(
    "audit: %s fast-path promotion must reject a superseded tentative holder even if takeover occurs on the second atomicReplaceFile or already released",
    (kind) => {
      vi.stubEnv("BOARDGAME_PLAY_LEASE_DIR", mkdtempSync(resolve("tmp/review18-second-")));
      const acquire = (id: string, now: number) =>
        kind === "commit"
          ? acquirePlaySyncCommitLock("record", id, id, now, 10).acquired
          : acquirePlaySyncLease("record", now, 10).status === "acquired";
      let takeover = false;
      // Pause on the SECOND renameSync (`atomicReplaceFile(path, confirmedPayload)`) after `ownerSnapshotPath` is written
      hooks.beforeRestore = () => {
        hooks.beforeRestore = () => {
          takeover = acquire("new", 111);
        };
      };
      const original = acquire("old", 100);
      expect(takeover).toBe(true);
      expect(original).toBe(false);
    },
  );

  it.each(["commit", "main"] as const)(
    "audit: %s guarded takeover must reject a superseded candidate if paused past guard expiry during promotion",
    (kind) => {
      vi.stubEnv("BOARDGAME_PLAY_LEASE_DIR", mkdtempSync(resolve("tmp/review18-guarded-")));
      const acquire = (id: string, now: number) =>
        kind === "commit"
          ? acquirePlaySyncCommitLock("record", id, id, now, 10).acquired
          : acquirePlaySyncLease("record", now, 10).status === "acquired";
      expect(acquire("initial", 100)).toBe(true);
      let newerTakeover = false;
      hooks.beforeRestore = () => {
        newerTakeover = acquire("newer", 10200);
      };
      const pausedTakeover = acquire("paused", 111);
      expect(newerTakeover).toBe(true);
      expect(pausedTakeover).toBe(false);
    },
  );

  it.each(["commit", "main"] as const)(
    "audit: %s must not acquire after its own lease expires during publication",
    (kind) => {
      vi.stubEnv("BOARDGAME_PLAY_LEASE_DIR", mkdtempSync(resolve("tmp/review19-")));
      const clock = vi.spyOn(Date, "now").mockReturnValue(100);
      try {
        hooks.beforeRestore = () => {
          clock.mockReturnValue(111);
        };
        const acquired =
          kind === "commit"
            ? acquirePlaySyncCommitLock("record", "owner", "page", undefined, 10).acquired
            : acquirePlaySyncLease("record", undefined, 10).status === "acquired";
        expect(Date.now()).toBe(111);
        expect(acquired).toBe(false);
        // Because the expired candidate rolled back its snapshot, a subsequent caller at t=111 can acquire cleanly
        const nextAcquired =
          kind === "commit"
            ? acquirePlaySyncCommitLock("record", "next-owner", "page", undefined, 10).acquired
            : acquirePlaySyncLease("record", undefined, 10).status === "acquired";
        expect(nextAcquired).toBe(true);
      } finally {
        clock.mockRestore();
      }
    },
  );

  it("audit: expired takeover cannot resurrect the predecessor it superseded", () => {
    vi.stubEnv("BOARDGAME_PLAY_LEASE_DIR", mkdtempSync(resolve("tmp/review20-")));
    const clock = vi.spyOn(Date, "now").mockReturnValue(112);
    try {
      expect(acquirePlaySyncLease("record", 100, 10).status).toBe("acquired");
      const old = acquirePlaySyncLease("record", 111, 10);
      if (old.status !== "acquired") throw Error("fixture");
      let takeover: string | undefined;
      hooks.beforeRestore = () => {
        clock.mockReturnValue(10113);
        hooks.beforeRestore = () => {
          clock.mockReturnValue(10124);
        };
        takeover = acquirePlaySyncLease("record", undefined, 10).status;
      };
      const renewed = renewPlaySyncLease("record", old.ownerId, undefined, 30000);
      expect(takeover).toBe("busy");
      expect({ renewed, oldOwned: isPlaySyncLeaseOwned("record", old.ownerId, 10124) }).toEqual({
        renewed: false,
        oldOwned: false,
      });
    } finally {
      clock.mockRestore();
    }
  });
});
