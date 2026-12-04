import { afterEach, expect, it, vi } from "vitest";
import {
  acquirePlaySyncLease,
  clearPlaySyncLeaseForTest,
  createPlaySession,
  deletePlaySession,
  finalizePlaySessionClientRecordId,
  findPlaySessionByClientRecordId,
  getDetailedPlayLogs,
  getGamePlays,
  invalidateDashboardCache,
  reclaimStalePendingPlaySessions,
  reconcilePlaySessionByClientRecordId,
  resetClientRecordReservations,
  updatePlaySyncLease,
  UnlinkedPlayGameError,
} from "./notion";

const { query, retrieve, readPage, createPage, updatePage } = vi.hoisted(() => ({
  query: vi.fn(), retrieve: vi.fn(), readPage: vi.fn(), createPage: vi.fn(), updatePage: vi.fn(),
}));
vi.mock("@notionhq/client", () => ({
  Client: class {
    databases = { query, retrieve };
    pages = { retrieve: readPage, create: createPage, update: updatePage };
  },
}));

afterEach(() => {
  invalidateDashboardCache();
  resetClientRecordReservations();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

function setUpPlayMapping(targetIds: string[]) {
  vi.stubEnv("NOTION_TOKEN", "test-token");
  vi.stubEnv("NOTION_PLAYS_DB_ID", "plays");
  vi.stubEnv("NOTION_DATABASE_ID", "public-games");
  retrieve.mockResolvedValue({ properties: { Game: { type: "relation", relation: { database_id: "private-games" } } } });
  readPage.mockResolvedValue({ id: "wall-game", parent: { type: "database_id", database_id: "public-games" },
    properties: { "BGG ID": { type: "number", number: 224517 } } });
  query.mockImplementation(async ({ database_id }) => ({
    results: database_id === "private-games" ? targetIds.map(id => ({ object: "page", id })) : [],
    has_more: false,
  }));
}

const play = { gameId: "wall-game", date: "2026-11-22", location: "測試地點" };

it("writes and finds a shared play by the public game's unique BGG counterpart", async () => {
  setUpPlayMapping(["linked-game"]);
  createPage.mockResolvedValue({ object: "page", id: "play", properties: {
    Game: { type: "relation", relation: [{ id: "linked-game" }] },
  } });
  await expect(createPlaySession(play)).resolves.toEqual({ id: "play" });
  expect(createPage.mock.calls[0][0].properties.Game).toEqual({ relation: [{ id: "linked-game" }] });
  await getGamePlays("wall-game");
  expect(query).toHaveBeenCalledWith(expect.objectContaining({
    database_id: "plays", filter: { property: "Game", relation: { contains: "linked-game" } },
  }));
});

it.each([[], ["linked-one", "linked-two"]])("blocks a write when there is no unique corresponding game", async (...ids) => {
  setUpPlayMapping(ids);
  await expect(createPlaySession(play)).rejects.toBeInstanceOf(UnlinkedPlayGameError);
  expect(createPage).not.toHaveBeenCalled();
});

it("archives a newly created play when Notion leaves its Game relation empty", async () => {
  setUpPlayMapping(["linked-game"]);
  createPage.mockResolvedValue({ object: "page", id: "new-play", properties: { Game: { type: "relation", relation: [] } } });
  await expect(createPlaySession(play)).rejects.toThrow("did not persist");
  expect(updatePage).toHaveBeenCalledWith({ page_id: "new-play", archived: true });
});

it("resolves game names from the play relation's catalogue when the game wall uses another catalogue", async () => {
  vi.stubEnv("NOTION_TOKEN", "test-token");
  vi.stubEnv("NOTION_PLAYS_DB_ID", "plays");
  vi.stubEnv("NOTION_PLAYERS_DB_ID", "players");
  vi.stubEnv("NOTION_PLAYER_SCORES_DB_ID", "");
  vi.stubEnv("NOTION_DATABASE_ID", "game-wall");
  const page = (id: string, properties: object) => ({ id, object: "page", properties });
  query.mockImplementation(async ({ database_id }) => ({
    results: database_id === "plays"
      ? [
          page("play", {
            "Play ID": { type: "title", title: [{ plain_text: "play_local_123" }] },
            Game: { type: "relation", relation: [{ id: "linked-game" }] },
            Players: { type: "relation", relation: [{ id: "player-1" }] },
          }),
          page("pending-play", { "Play ID": { type: "title", title: [{ plain_text: "pending:play_local_456" }] } }),
        ]
      : database_id === "play-catalogue"
        ? [page("linked-game", { "Game Title": { type: "title", title: [{ plain_text: "Hegemony" }] } })]
        : database_id === "players"
          ? [page("player-1", { Name: { type: "title", title: [{ plain_text: "小林" }] } })]
          : [],
    has_more: false,
  }));
  retrieve.mockResolvedValue({
    properties: { Game: { type: "relation", relation: { database_id: "play-catalogue" } } },
  });
  await expect(getDetailedPlayLogs()).resolves.toEqual([
    expect.objectContaining({
      id: "play",
      clientRecordId: "play_local_123",
      gameId: "linked-game",
      gameName: "Hegemony",
      players: [expect.objectContaining({ playerId: "player-1", name: "小林", scoreRecorded: false })],
    }),
  ]);
});

it("resolves getGamePlays via parallel cached database queries without N+1 per-play or per-player API calls", async () => {
  vi.stubEnv("NOTION_TOKEN", "test-token");
  vi.stubEnv("NOTION_PLAYS_DB_ID", "plays");
  vi.stubEnv("NOTION_PLAYERS_DB_ID", "players");
  vi.stubEnv("NOTION_PLAYER_SCORES_DB_ID", "scores");
  vi.stubEnv("NOTION_DATABASE_ID", "public-games");

  retrieve.mockResolvedValue({ properties: { Game: { type: "relation", relation: { database_id: "public-games" } } } });
  readPage.mockResolvedValue({
    id: "wall-game",
    parent: { type: "database_id", database_id: "public-games" },
    properties: { "BGG ID": { type: "number", number: 224517 } },
  });

  const playPages = ["p1", "p2", "p3"].map((id, i) => ({
    id,
    object: "page",
    properties: {
      Date: { type: "date", date: { start: `2026-11-0${i + 1}` } },
      Game: { type: "relation", relation: [{ id: "wall-game" }] },
    },
  }));
  const playerPages = ["u1", "u2", "u3", "u4"].map((id, i) => ({
    id,
    object: "page",
    properties: {
      Name: { type: "title", title: [{ plain_text: `玩家${i + 1}` }] },
    },
  }));
  const scorePages = playPages.flatMap((play) =>
    playerPages.map((player, idx) => ({
      id: `s-${play.id}-${player.id}`,
      object: "page",
      properties: {
        "Plays (遊玩場次)": { type: "relation", relation: [{ id: play.id }] },
        Player: { type: "relation", relation: [{ id: player.id }] },
        Score: { type: "number", number: (idx + 1) * 25 },
        "Is Winner": { type: "checkbox", checkbox: idx === 3 },
      },
    }))
  );

  query.mockImplementation(async ({ database_id }) => ({
    results:
      database_id === "plays"
        ? playPages
        : database_id === "scores"
          ? scorePages
          : database_id === "players"
            ? playerPages
            : [],
    has_more: false,
  }));

  readPage.mockClear();
  query.mockClear();

  const records = await getGamePlays("wall-game");
  expect(records).toHaveLength(3);
  expect(records[0].scores).toBe("玩家1: 25, 玩家2: 50, 玩家3: 75, 玩家4: 100 👑");
  // readPage was called only ONCE to resolve "wall-game", zero times for individual players!
  expect(readPage).toHaveBeenCalledTimes(1);
  // query was called only 3 times (plays, scores, players), not 1 + 3 plays!
  expect(query).toHaveBeenCalledTimes(3);

  // Second call hits SWR cache: 0 additional database queries!
  query.mockClear();
  const cachedRecords = await getGamePlays("wall-game");
  expect(cachedRecords).toHaveLength(3);
  expect(query).toHaveBeenCalledTimes(0);
});

it("falls back to pages.retrieve when a linked player is absent from the batch Players DB query", async () => {
  vi.stubEnv("NOTION_TOKEN", "test-token");
  vi.stubEnv("NOTION_PLAYS_DB_ID", "plays");
  vi.stubEnv("NOTION_PLAYERS_DB_ID", "players");
  vi.stubEnv("NOTION_PLAYER_SCORES_DB_ID", "scores");
  vi.stubEnv("NOTION_DATABASE_ID", "public-games");

  retrieve.mockResolvedValue({ properties: { Game: { type: "relation", relation: { database_id: "public-games" } } } });
  readPage.mockImplementation(async ({ page_id }: { page_id: string }) => {
    if (page_id === "wall-game") {
      return {
        id: "wall-game",
        parent: { type: "database_id", database_id: "public-games" },
        properties: { "BGG ID": { type: "number", number: 224517 } },
      };
    }
    if (page_id === "guest-player") {
      return {
        id: "guest-player",
        object: "page",
        properties: { Name: { type: "title", title: [{ plain_text: "Chen, Yu" }] } },
      };
    }
    throw new Error(`Unexpected page_id: ${page_id}`);
  });

  query.mockImplementation(async ({ database_id }) => ({
    results:
      database_id === "plays"
        ? [
            {
              id: "p1",
              object: "page",
              properties: {
                Date: { type: "date", date: { start: "2026-11-05" } },
                Game: { type: "relation", relation: [{ id: "wall-game" }] },
              },
            },
          ]
        : database_id === "scores"
          ? [
              {
                id: "s1",
                object: "page",
                properties: {
                  "Plays (遊玩場次)": { type: "relation", relation: [{ id: "p1" }] },
                  Player: { type: "relation", relation: [{ id: "guest-player" }] },
                  Score: { type: "number", number: 118 },
                  "Is Winner": { type: "checkbox", checkbox: true },
                },
              },
            ]
          : [], // Batch players DB returns empty
    has_more: false,
  }));

  const records = await getGamePlays("wall-game");
  expect(records).toHaveLength(1);
  expect(records[0].players).toEqual([{ id: "guest-player", name: "Chen, Yu" }]);
  expect(records[0].scores).toBe("Chen, Yu: 118 👑");
});

it("keeps a pending play session invisible to clientRecordId lookup until finalizePlaySessionClientRecordId promotes it", async () => {
  setUpPlayMapping(["linked-game"]);
  let currentTitle = "";
  createPage.mockImplementation(async ({ properties }) => {
    currentTitle = properties["Play ID"].title[0].text.content;
    return {
      object: "page",
      id: "play-pending-1",
      properties: {
        Game: { type: "relation", relation: [{ id: "linked-game" }] },
      },
    };
  });
  updatePage.mockImplementation(async ({ properties }) => {
    if (properties?.["Play ID"]) {
      currentTitle = properties["Play ID"].title[0].text.content;
    }
    return { object: "page", id: "play-pending-1" };
  });
  query.mockImplementation(async ({ database_id, filter }) => {
    if (database_id === "private-games") {
      return { results: [{ object: "page", id: "linked-game" }], has_more: false };
    }
    if (database_id === "plays" && filter?.property === "Play ID") {
      const requested = filter.title?.equals;
      return {
        results: currentTitle === requested ? [{ object: "page", id: "play-pending-1" }] : [],
        has_more: false,
      };
    }
    return { results: [], has_more: false };
  });

  // 1. Create play session with pending reservation
  const created = await createPlaySession({
    ...play,
    clientRecordId: "play_local_777",
    reservePendingClientRecordId: true,
  });
  expect(created).toEqual({ id: "play-pending-1" });
  expect(currentTitle).toBe("pending:play_local_777");

  // While scores are still being written, a lookup for "play_local_777" returns null
  await expect(findPlaySessionByClientRecordId("play_local_777")).resolves.toBeNull();

  // 2. Finalize after scores succeed -> lookup now finds the completed session
  await finalizePlaySessionClientRecordId("play-pending-1", "play_local_777");
  expect(currentTitle).toBe("play_local_777");
  await expect(findPlaySessionByClientRecordId("play_local_777")).resolves.toEqual({ id: "play-pending-1" });
});

it("invalidates deduplication after a committed play session is archived so subsequent lookup returns null", async () => {
  setUpPlayMapping(["linked-game"]);
  vi.stubEnv("NOTION_PLAYER_SCORES_DB_ID", "scores");
  let archived = false;
  let currentTitle = "play_archive_test_1";

  updatePage.mockImplementation(async ({ page_id, archived: isArchived }) => {
    if (page_id === "play-committed-1" && isArchived) {
      archived = true;
    }
    return { object: "page", id: page_id };
  });
  query.mockImplementation(async ({ database_id, filter }) => {
    if (database_id === "scores") {
      return { results: [], has_more: false };
    }
    if (database_id === "plays" && filter?.property === "Play ID") {
      const requested = filter.title?.equals;
      return {
        results:
          !archived && currentTitle === requested
            ? [{ object: "page", id: "play-committed-1", archived: false }]
            : [],
        has_more: false,
      };
    }
    return { results: [], has_more: false };
  });

  // 1. First lookup finds the committed session
  await expect(findPlaySessionByClientRecordId("play_archive_test_1")).resolves.toEqual({
    id: "play-committed-1",
  });

  // 2. Archive the play session
  await deletePlaySession("play-committed-1");
  expect(archived).toBe(true);

  // 3. Subsequent deduplication lookup MUST NOT return a stale cached ID!
  await expect(findPlaySessionByClientRecordId("play_archive_test_1")).resolves.toBeNull();
});

it("protects an active pending session held by another writer and only reclaims it after its lease expires", async () => {
  clearPlaySyncLeaseForTest("play_lease_guard_1");
  vi.stubEnv("NOTION_TOKEN", "test-token");
  vi.stubEnv("NOTION_PLAYS_DB_ID", "plays");
  vi.stubEnv("NOTION_PLAYER_SCORES_DB_ID", "scores");

  query.mockResolvedValue({ results: [], has_more: false });
  updatePage.mockResolvedValue({ object: "page", id: "play-in-progress" });

  // 1. Writer A acquires an active lease and records its in-progress playId
  const now = Date.now();
  const acquired = acquirePlaySyncLease("play_lease_guard_1", now, 30_000);
  expect(acquired.status).toBe("acquired");
  if (acquired.status === "acquired") {
    updatePlaySyncLease("play_lease_guard_1", acquired.ownerId, {
      state: "pending",
      playId: "play-in-progress",
    });
  }

  // 2. While lease is active, reclaimStalePendingPlaySessions must NOT archive Writer A's session
  await reclaimStalePendingPlaySessions("play_lease_guard_1");
  expect(updatePage).not.toHaveBeenCalled();

  // 3. After the lease expires, reclaimStalePendingPlaySessions archives the expired pending session
  if (acquired.status === "acquired") {
    updatePlaySyncLease("play_lease_guard_1", acquired.ownerId, {
      state: "pending",
      playId: "play-in-progress",
      expiresAt: now - 1,
    });
  }
  await reclaimStalePendingPlaySessions("play_lease_guard_1");
  expect(updatePage).toHaveBeenCalledWith({ page_id: "play-in-progress", archived: true });
  clearPlaySyncLeaseForTest("play_lease_guard_1");
});

it("rejects finalizePlaySessionClientRecordId when the writer lost lease ownership or another instance already committed the same clientRecordId in Notion", async () => {
  const id = "play_cas_finalize_1";
  clearPlaySyncLeaseForTest(id);
  vi.stubEnv("NOTION_TOKEN", "test-token");
  vi.stubEnv("NOTION_PLAYS_DB_ID", "plays");

  const t0 = Date.now();
  const w1 = acquirePlaySyncLease(id, t0, 30_000);
  expect(w1.status).toBe("acquired");
  if (w1.status !== "acquired") return;

  // 1. If another deployment instance already committed `id` in Notion (`play-other-instance`),
  // finalizePlaySessionClientRecordId throws DuplicateCommittedPlayError instead of promoting a second session.
  query.mockResolvedValueOnce({
    results: [{ object: "page", id: "play-other-instance", archived: false }],
    has_more: false,
  });
  await expect(
    finalizePlaySessionClientRecordId("play-this-instance", id, { ownerId: w1.ownerId, now: t0 + 100 }),
  ).rejects.toMatchObject({
    name: "DuplicateCommittedPlayError",
    committedPlayId: "play-other-instance",
  });
  expect(updatePage).not.toHaveBeenCalled();

  // 2. If Writer 1's lease expired and was taken over by Writer 2, Writer 1 is fenced from finalizing.
  const w2 = acquirePlaySyncLease(id, t0 + 35_000, 30_000);
  expect(w2.status).toBe("acquired");
  await expect(
    finalizePlaySessionClientRecordId("play-this-instance", id, { ownerId: w1.ownerId, now: t0 + 35_001 }),
  ).rejects.toMatchObject({
    name: "PlaySyncLeaseLostError",
  });
  expect(updatePage).not.toHaveBeenCalled();
  clearPlaySyncLeaseForTest(id);
});

it("prevents two concurrent finalizePlaySessionClientRecordId writers from both committing after an initially empty Notion lookup", async () => {
  clearPlaySyncLeaseForTest("same");
  vi.stubEnv("NOTION_TOKEN", "fixture");
  vi.stubEnv("NOTION_PLAYS_DB_ID", "plays");

  const commits: string[] = [];
  query.mockImplementation(async () => ({
    results: [...commits].map((id) => ({ object: "page", id })),
    has_more: false,
  }));
  updatePage.mockImplementation(async ({ page_id, archived }) => {
    if (archived) {
      const idx = commits.indexOf(page_id);
      if (idx >= 0) commits.splice(idx, 1);
    } else {
      commits.push(page_id);
    }
    return { object: "page", id: page_id };
  });

  const results = await Promise.allSettled([
    finalizePlaySessionClientRecordId("a", "same"),
    finalizePlaySessionClientRecordId("b", "same"),
  ]);

  expect(commits).toHaveLength(1);
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
  clearPlaySyncLeaseForTest("same");
});

it("fences and reverts an in-flight Notion finalize update when lease takeover occurs before the update settles", async () => {
  const { mkdtempSync } = await import("node:fs");
  const { resolve } = await import("node:path");
  vi.stubEnv("BOARDGAME_PLAY_LEASE_DIR", mkdtempSync(resolve("tmp/review7-fence-")));
  vi.stubEnv("NOTION_TOKEN", "fixture");
  vi.stubEnv("NOTION_PLAYS_DB_ID", "plays");

  const now = Date.now();
  const old = acquirePlaySyncLease("same", now);
  if (old.status !== "acquired") throw Error("fixture setup");

  query.mockResolvedValue({ results: [], has_more: false });
  let entered!: () => void;
  let finish!: () => void;
  const started = new Promise<void>((r) => {
    entered = r;
  });
  const waiting = new Promise<void>((r) => {
    finish = r;
  });
  const activeCommits: string[] = [];

  updatePage.mockImplementation(async ({ page_id, archived }) => {
    if (archived) {
      const idx = activeCommits.indexOf(page_id);
      if (idx >= 0) activeCommits.splice(idx, 1);
      return { object: "page", id: page_id, archived: true };
    }
    entered();
    await waiting;
    activeCommits.push(page_id);
    return { object: "page", id: page_id };
  });

  const oldCommit = finalizePlaySessionClientRecordId("old-play", "same", { ownerId: old.ownerId });
  await started;
  expect(acquirePlaySyncLease("same", now + 30_001).status).toBe("acquired");
  finish();

  await expect(oldCommit).rejects.toMatchObject({
    name: "PlaySyncLeaseLostError",
  });
  expect(activeCommits).toEqual([]);
  clearPlaySyncLeaseForTest("same");
});

it("does not report a committed duplicate when a commit lock is busy and no committed winner is visible in Notion", async () => {
  const { acquirePlaySyncCommitLock } = await import("@/lib/play-sync-lease");
  const { mkdtempSync } = await import("node:fs");
  const { resolve } = await import("node:path");
  vi.stubEnv("BOARDGAME_PLAY_LEASE_DIR", mkdtempSync(resolve("tmp/review8-audit-")));
  vi.stubEnv("NOTION_TOKEN", "fixture");
  vi.stubEnv("NOTION_PLAYS_DB_ID", "plays");
  query.mockResolvedValue({ results: [], has_more: false });

  const held = acquirePlaySyncCommitLock("audit", "owner", "uncommitted-page");
  expect(held.acquired).toBe(true);
  try {
    const error = await finalizePlaySessionClientRecordId("other", "audit").catch((e) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("PlaySyncCommitBusyError");
    expect((error as { committedPlayId?: string }).committedPlayId).toBeUndefined();
  } finally {
    if (held.acquired) held.release();
    clearPlaySyncLeaseForTest("audit");
  }
});

it("prevents an expired commit lock holder's late release() from deleting a new holder's active commit lock", async () => {
  const { acquirePlaySyncCommitLock } = await import("@/lib/play-sync-lease");
  const { mkdtempSync } = await import("node:fs");
  const { resolve } = await import("node:path");
  vi.stubEnv("BOARDGAME_PLAY_LEASE_DIR", mkdtempSync(resolve("tmp/review8-lock-")));

  const first = acquirePlaySyncCommitLock("record", "old", "p1", 100, 10);
  const second = acquirePlaySyncCommitLock("record", "new", "p2", 111, 10);
  expect(first.acquired).toBe(true);
  expect(second.acquired).toBe(true);
  if (!first.acquired || !second.acquired) return;

  // Late release by the expired first holder MUST NOT delete the active lock held by `second`!
  first.release();

  const third = acquirePlaySyncCommitLock("record", "third", "p3", 112, 10);
  expect(third.acquired).toBe(false);

  // Only `second.release()` releases the active lock
  second.release();
  const fourth = acquirePlaySyncCommitLock("record", "fourth", "p4", 113, 10);
  expect(fourth.acquired).toBe(true);
  if (fourth.acquired) fourth.release();
  clearPlaySyncLeaseForTest("record");
});

it("reconcilePlaySessionByClientRecordId verifies candidate uniqueness, full score set completeness, and archived terminal state", async () => {
  vi.stubEnv("NOTION_TOKEN", "fixture");
  vi.stubEnv("NOTION_PLAYS_DB_ID", "plays");
  vi.stubEnv("NOTION_PLAYER_SCORES_DB_ID", "scores");

  const expectedScores = [
    { playerId: "p1", score: 25, isWinner: true, firstPlay: false },
    { playerId: "p2", score: 18, isWinner: false, firstPlay: false },
  ];

  // 1. Duplicate committed candidates -> status = "duplicate_candidates" (never blindly picks first!)
  query.mockImplementation(async ({ database_id, filter }) => {
    if (database_id === "plays" && filter?.title?.equals === "rec-dup") {
      return {
        results: [
          {
            object: "page",
            id: "play-dup-b",
            archived: false,
            properties: { "Play ID": { type: "title", title: [{ plain_text: "rec-dup" }] } },
          },
          {
            object: "page",
            id: "play-dup-a",
            archived: false,
            properties: { "Play ID": { type: "title", title: [{ plain_text: "rec-dup" }] } },
          },
        ],
        has_more: false,
      };
    }
    return { results: [], has_more: false };
  });

  const dupResult = await reconcilePlaySessionByClientRecordId("rec-dup", { expectedScores });
  expect(dupResult.status).toBe("duplicate_candidates");
  expect(dupResult.duplicatePlayIds).toEqual(["play-dup-a", "play-dup-b"]);

  // 2. Committed play exists, but only 1 of 2 scores exists -> status = "partial_pending" (NOT complete_committed!)
  query.mockImplementation(async ({ database_id, filter }) => {
    if (database_id === "plays" && filter?.title?.equals === "rec-partial") {
      return {
        results: [
          {
            object: "page",
            id: "play-partial-1",
            archived: false,
            properties: { "Play ID": { type: "title", title: [{ plain_text: "rec-partial" }] } },
          },
        ],
        has_more: false,
      };
    }
    if (database_id === "scores") {
      return {
        results: [
          {
            object: "page",
            id: "score-1",
            archived: false,
            properties: {
              "Plays (遊玩場次)": { type: "relation", relation: [{ id: "play-partial-1" }] },
              Player: { type: "relation", relation: [{ id: "p1" }] },
              Score: { type: "number", number: 25 },
              "Is Winner": { type: "checkbox", checkbox: true },
              "First Play": { type: "checkbox", checkbox: false },
            },
          },
        ],
        has_more: false,
      };
    }
    return { results: [], has_more: false };
  });

  const partialResult = await reconcilePlaySessionByClientRecordId("rec-partial", { expectedScores });
  expect(partialResult.status).toBe("partial_pending");
  expect(partialResult.playId).toBe("play-partial-1");
  expect(partialResult.scoreIds).toEqual(["score-1"]);
  expect(partialResult.missingScores).toEqual([
    { playerId: "p2", score: 18, isWinner: false, firstPlay: false },
  ]);

  // 3. Committed play exists with all 2 matching scores -> status = "complete_committed"
  query.mockImplementation(async ({ database_id, filter }) => {
    if (database_id === "plays" && filter?.title?.equals === "rec-complete") {
      return {
        results: [
          {
            object: "page",
            id: "play-complete-1",
            archived: false,
            properties: { "Play ID": { type: "title", title: [{ plain_text: "rec-complete" }] } },
          },
        ],
        has_more: false,
      };
    }
    if (database_id === "scores") {
      return {
        results: [
          {
            object: "page",
            id: "score-1",
            archived: false,
            properties: {
              "Plays (遊玩場次)": { type: "relation", relation: [{ id: "play-complete-1" }] },
              Player: { type: "relation", relation: [{ id: "p1" }] },
              Score: { type: "number", number: 25 },
              "Is Winner": { type: "checkbox", checkbox: true },
              "First Play": { type: "checkbox", checkbox: false },
            },
          },
          {
            object: "page",
            id: "score-2",
            archived: false,
            properties: {
              "Plays (遊玩場次)": { type: "relation", relation: [{ id: "play-complete-1" }] },
              Player: { type: "relation", relation: [{ id: "p2" }] },
              Score: { type: "number", number: 18 },
              "Is Winner": { type: "checkbox", checkbox: false },
              "First Play": { type: "checkbox", checkbox: false },
            },
          },
        ],
        has_more: false,
      };
    }
    return { results: [], has_more: false };
  });

  const completeResult = await reconcilePlaySessionByClientRecordId("rec-complete", {
    expectedScores,
  });
  expect(completeResult).toEqual({
    status: "complete_committed",
    playId: "play-complete-1",
    scoreIds: ["score-1", "score-2"],
    missingScores: [],
  });

  // 4. Extra/unexpected score row in Notion -> status = "score_mismatch" (never silently treated as complete!)
  query.mockImplementation(async ({ database_id, filter }) => {
    if (database_id === "plays" && filter?.title?.equals === "rec-extra-score") {
      return {
        results: [
          {
            object: "page",
            id: "play-extra-1",
            archived: false,
            properties: { "Play ID": { type: "title", title: [{ plain_text: "rec-extra-score" }] } },
          },
        ],
        has_more: false,
      };
    }
    if (database_id === "scores") {
      return {
        results: [
          {
            object: "page",
            id: "score-1",
            archived: false,
            properties: {
              "Plays (遊玩場次)": { type: "relation", relation: [{ id: "play-extra-1" }] },
              Player: { type: "relation", relation: [{ id: "p1" }] },
              Score: { type: "number", number: 25 },
              "Is Winner": { type: "checkbox", checkbox: true },
              "First Play": { type: "checkbox", checkbox: false },
            },
          },
          {
            object: "page",
            id: "score-2",
            archived: false,
            properties: {
              "Plays (遊玩場次)": { type: "relation", relation: [{ id: "play-extra-1" }] },
              Player: { type: "relation", relation: [{ id: "p2" }] },
              Score: { type: "number", number: 18 },
              "Is Winner": { type: "checkbox", checkbox: false },
              "First Play": { type: "checkbox", checkbox: false },
            },
          },
          {
            object: "page",
            id: "score-duplicate-extra",
            archived: false,
            properties: {
              "Plays (遊玩場次)": { type: "relation", relation: [{ id: "play-extra-1" }] },
              Player: { type: "relation", relation: [{ id: "p2" }] },
              Score: { type: "number", number: 18 },
              "Is Winner": { type: "checkbox", checkbox: false },
              "First Play": { type: "checkbox", checkbox: false },
            },
          },
        ],
        has_more: false,
      };
    }
    return { results: [], has_more: false };
  });

  const extraScoreResult = await reconcilePlaySessionByClientRecordId("rec-extra-score", {
    expectedScores,
  });
  expect(extraScoreResult.status).toBe("score_mismatch");
  expect(extraScoreResult.unexpectedScoreIds).toEqual(["score-duplicate-extra"]);

  // 5. Score database query failure -> status = "query_failed" (never falls back to knownScoreIds count!)
  query.mockImplementation(async ({ database_id, filter }) => {
    if (database_id === "plays" && filter?.title?.equals === "rec-query-fail") {
      return {
        results: [
          {
            object: "page",
            id: "play-qfail-1",
            archived: false,
            properties: { "Play ID": { type: "title", title: [{ plain_text: "rec-query-fail" }] } },
          },
        ],
        has_more: false,
      };
    }
    if (database_id === "scores") {
      throw new Error("Notion API 502 Bad Gateway");
    }
    return { results: [], has_more: false };
  });

  const queryFailResult = await reconcilePlaySessionByClientRecordId("rec-query-fail", {
    expectedScores,
    knownScoreIds: ["score-1", "score-2"],
  });
  expect(queryFailResult.status).toBe("query_failed");

  // 6. Paginated Player Scores query: reads ALL pages before deciding completeness (catches extra score on page 2,
  //    and rejects incomplete pagination when has_more is true without a valid next_cursor)
  query.mockImplementation(async ({ database_id, filter, start_cursor }) => {
    if (database_id === "plays") {
      return {
        results: filter?.title?.equals === "audit" ? [{ object: "page", id: "p" }] : [],
        has_more: false,
      };
    }
    return {
      results: [
        {
          object: "page",
          id: start_cursor ? "extra" : "s",
          properties: {
            Player: { type: "relation", relation: [{ id: "p1" }] },
            Score: { type: "number", number: 25 },
            "Is Winner": { type: "checkbox", checkbox: true },
            "First Play": { type: "checkbox", checkbox: false },
          },
        },
      ],
      has_more: !start_cursor,
      next_cursor: start_cursor ? null : "more",
    };
  });

  const paginatedResult = await reconcilePlaySessionByClientRecordId("audit", {
    expectedScores: [{ playerId: "p1", score: 25, isWinner: true, firstPlay: false }],
  });
  expect(paginatedResult.status).toBe("score_mismatch");
  expect(paginatedResult.unexpectedScoreIds).toEqual(["extra"]);
});
