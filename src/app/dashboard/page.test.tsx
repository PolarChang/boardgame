import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import DashboardClient from "./DashboardClient";
import type { PlayLog } from "@/lib/types";

const remote: PlayLog = { id: "remote", gameId: "brass", gameName: "Brass", date: "2026-11-18", durationMinutes: 120, location: "桌遊店", players: [{ name: "小林", score: 90, isWinner: true }] };
const local: PlayLog = { ...remote, id: "local", gameName: "本機遊戲", players: [{ name: "小陳", score: 20, isWinner: false }] };
beforeEach(() => {
  localStorage.clear(); sessionStorage.clear(); window.history.replaceState(null, "", "/dashboard");
  const heldLocks = new Set<string>();
  Object.defineProperty(navigator, "locks", {
    configurable: true,
    value: {
      request: async (name: string, _opts: unknown, cb: (lock: object | null) => Promise<unknown>) => {
        if (heldLocks.has(name)) return cb(null);
        heldLocks.add(name);
        try { return await cb({ name }); }
        finally { heldLocks.delete(name); }
      },
    },
  });
  vi.stubGlobal("fetch", vi.fn(async (url: string) => ({ ok: true, json: async () => url === "/api/dashboard/plays" ? [remote] : [] })));
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it("shows both local and Notion records and restores a searchable URL", async () => {
  localStorage.setItem("boardgame_playlogs", JSON.stringify([local]));
  window.history.replaceState(null, "", "/dashboard?q=小陳");
  render(<DashboardClient />);
  await screen.findByText("找到 1 筆紀錄；統計總覽使用全部已載入紀錄");
  expect(screen.getByRole("searchbox")).toHaveValue("小陳");
  expect(screen.getAllByText("本機遊戲").length).toBeGreaterThan(0);
  expect(within(screen.getByRole("region", { name: "遊玩紀錄明細" })).queryByText("Brass")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "清除搜尋" }));
  expect(window.location.search).toBe("");
  expect(screen.getAllByText("Brass").length).toBeGreaterThan(0);
});

it("keeps local records visible through a remote failure and retries explicitly", async () => {
  localStorage.setItem("boardgame_playlogs", JSON.stringify([local]));
  let attempts = 0;
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (url !== "/api/dashboard/plays") return { ok: true, json: async () => [] };
    attempts++;
    return attempts === 1 ? { ok: false, status: 503 } : { ok: true, json: async () => [remote] };
  }));
  render(<DashboardClient />);
  expect(await screen.findByRole("alert")).toHaveTextContent("本機紀錄仍可查看");
  expect(screen.getAllByText("本機遊戲").length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole("button", { name: "重新載入 Notion 紀錄" }));
  await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  expect(screen.getAllByText("Brass").length).toBeGreaterThan(0);
});

it("clears no-match searches and exposes mobile details with text controls", async () => {
  render(<DashboardClient />);
  await screen.findByText("共 1 筆紀錄；統計總覽使用全部已載入紀錄");
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "不存在" } });
  expect(screen.getByText("找不到符合的遊玩紀錄")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "查看所有紀錄" }));
  const details = screen.getByRole("button", { name: /^查看 Brass 2026-11-18 詳情$/ });
  fireEvent.click(details);
  expect(details).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByText("分數明細")).toBeInTheDocument();
});

it("shows a newly saved local play after closing the form without a Notion write", async () => {
  render(<DashboardClient />);
  await screen.findByText("共 1 筆紀錄；統計總覽使用全部已載入紀錄");
  fireEvent.click(screen.getByRole("button", { name: /^新增遊玩紀錄$/ }));
  fireEvent.change(screen.getByLabelText("遊戲名稱"), { target: { value: "新增測試遊戲" } });
  fireEvent.change(screen.getAllByPlaceholderText("玩家名稱")[0], { target: { value: "測試玩家" } });
  fireEvent.click(screen.getByRole("button", { name: /^儲存紀錄$/ }));
  expect(await screen.findByText("已儲存至目前瀏覽器，新增紀錄已加入下方列表。")).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getAllByText("新增測試遊戲").length).toBeGreaterThan(0);
  expect(JSON.parse(localStorage.getItem("boardgame_playlogs")!)).toHaveLength(1);
  expect(vi.mocked(fetch).mock.calls.every(([, options]) => !options || !options.method || options.method === "GET")).toBe(true);
});

it("lets mobile users cancel or confirm deletion of their local record only", async () => {
  localStorage.setItem("boardgame_playlogs", JSON.stringify([local]));
  const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  render(<DashboardClient />);
  const list = within(screen.getByRole("region", { name: "遊玩紀錄明細" })).getByRole("list");
  fireEvent.click(await within(list).findByRole("button", { name: /^查看 Brass 2026-11-18 詳情$/ }));
  expect(within(list).queryByRole("button", { name: /刪除.*Brass/ })).toBeNull();
  fireEvent.click(within(list).getByRole("button", { name: /^查看 本機遊戲 2026-11-18 詳情$/ }));
  const remove = within(list).getByRole("button", { name: "刪除 本機遊戲 2026-11-18 紀錄" });
  fireEvent.click(remove);
  expect(JSON.parse(localStorage.getItem("boardgame_playlogs")!)).toEqual([local]);
  fireEvent.click(remove);
  expect(JSON.parse(localStorage.getItem("boardgame_playlogs")!)).toEqual([]);
  expect(within(list).queryByRole("heading", { name: "本機遊戲" })).toBeNull();
  expect(confirm).toHaveBeenCalledTimes(2);
});

it("prompts for admin login via a password dialog instead of window.prompt and syncs a local play log to Notion", async () => {
  localStorage.setItem("boardgame_playlogs", JSON.stringify([local]));
  const promptSpy = vi.spyOn(window, "prompt");
  let sessionAuthenticated = false;
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/collection/session") {
      if (init?.method === "POST") {
        const body = JSON.parse(String(init.body || "{}"));
        if (body.password === "secret-admin") {
          sessionAuthenticated = true;
          return { ok: true, status: 200, json: async () => ({ authenticated: true }) };
        }
        return { ok: false, status: 401, json: async () => ({ error: "Unauthorized" }) };
      }
      return { ok: true, status: 200, json: async () => ({ authenticated: sessionAuthenticated }) };
    }
    if (url === "/api/games") {
      return { ok: true, status: 200, json: async () => [{ pageId: "notion-game-1", name: "Local Game", chineseName: "本機遊戲" }] };
    }
    if (url === "/api/players/batch") {
      return { ok: true, status: 200, json: async () => ({ created: [{ id: "player-chen", name: "小陳" }], total: 1 }) };
    }
    if (url === "/api/players") {
      return { ok: true, status: 200, json: async () => [{ id: "player-chen", name: "小陳" }] };
    }
    if (url === "/api/plays" && init?.method === "POST") {
      return {
        ok: true,
        status: 201,
        json: async () => ({ id: "notion-play-1", clientRecordId: "local", status: "committed" }),
      };
    }
    if (url === "/api/plays/reconcile" && init?.method === "POST") {
      const body = JSON.parse(String(init.body || "{}"));
      return {
        ok: true,
        status: 200,
        json: async () => ({
          status: "complete_committed",
          clientRecordId: body.clientRecordId,
          id: "notion-play-1",
          scoreCount: body.expectedScores?.length ?? 0,
        }),
      };
    }
    if (url === "/api/dashboard/plays") {
      return { ok: true, status: 200, json: async () => [remote] };
    }
    return { ok: true, status: 200, json: async () => [] };
  });
  vi.stubGlobal("fetch", fetchMock);

  render(<DashboardClient />);
  const syncBtn = await screen.findByRole("button", { name: "同步 本機遊戲 2026-11-18 至 Notion" });
  fireEvent.click(syncBtn);

  // Dialog should open without calling window.prompt
  expect(promptSpy).not.toHaveBeenCalled();
  const dialog = await screen.findByRole("dialog", { name: "管理員登入" });
  const pwInput = within(dialog).getByLabelText("管理員密碼");
  expect(pwInput).toHaveAttribute("type", "password");

  // Wrong password first
  fireEvent.change(pwInput, { target: { value: "wrong" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "登入" }));
  expect(await within(dialog).findByRole("alert")).toHaveTextContent("管理密碼不正確");

  // Correct password continues sync
  fireEvent.change(pwInput, { target: { value: "secret-admin" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "登入" }));

  expect(await screen.findByText(/已同步並核對「本機遊戲」/)).toBeInTheDocument();
  expect(JSON.parse(localStorage.getItem("boardgame_playlogs")!)).toEqual([]);
  const postPlayCall = fetchMock.mock.calls.find(([u, i]) => u === "/api/plays" && i?.method === "POST");
  expect(postPlayCall).toBeDefined();
  expect(JSON.parse(String(postPlayCall![1]!.body))).toMatchObject({
    clientRecordId: "local",
    gameId: "notion-game-1",
    date: "2026-11-18",
    playerScores: [{ playerId: "player-chen", score: 20, isWinner: false, firstPlay: false }],
  });
});

it("preserves the local play log in localStorage when Notion sync fails", async () => {
  localStorage.setItem("boardgame_playlogs", JSON.stringify([local]));
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/collection/session") return { ok: true, status: 200, json: async () => ({ authenticated: true }) };
    if (url === "/api/games") return { ok: true, status: 200, json: async () => [{ pageId: "notion-game-1", name: "本機遊戲" }] };
    if (url === "/api/players/batch") return { ok: true, status: 200, json: async () => ({ created: [], total: 1 }) };
    if (url === "/api/players") return { ok: true, status: 200, json: async () => [{ id: "player-chen", name: "小陳" }] };
    if (url === "/api/plays" && init?.method === "POST") {
      return { ok: false, status: 500, json: async () => ({ error: "Notion 伺服器忙碌，請稍後再試" }) };
    }
    if (url === "/api/dashboard/plays") return { ok: true, status: 200, json: async () => [remote] };
    return { ok: true, status: 200, json: async () => [] };
  }));

  render(<DashboardClient />);
  const syncBtn = await screen.findByRole("button", { name: "同步 本機遊戲 2026-11-18 至 Notion" });
  fireEvent.click(syncBtn);

  expect(await within(screen.getByRole("button", { name: "同步 本機遊戲 2026-11-18 至 Notion" }).closest("li")!).findByRole("alert")).toHaveTextContent("Notion 伺服器忙碌，請稍後再試");
  expect(JSON.parse(localStorage.getItem("boardgame_playlogs")!)).toEqual([local]);
});

it("prioritizes exact pageId match over an earlier duplicate game name and serializes rich play details into notes", async () => {
  const richLocal: PlayLog = {
    id: "local-exact-id",
    gameId: "notion-game-exact-2",
    gameName: "同名遊戲",
    date: "2026-11-19",
    durationMinutes: 95,
    location: "大安店",
    victoryCondition: "科技勝利",
    nextSessionReminder: "記得帶擴充",
    notes: "第一局心得",
    players: [
      {
        name: "小陳",
        score: 0,
        scores: [
          { label: "建設分", value: 42 },
          { label: "動物分", value: 18 },
        ],
        factionOrColor: "藍色",
        victoryCondition: "科技勝利",
        isWinner: true,
      },
    ],
  };
  localStorage.setItem("boardgame_playlogs", JSON.stringify([richLocal]));
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/collection/session") return { ok: true, status: 200, json: async () => ({ authenticated: true }) };
    if (url === "/api/games") {
      return {
        ok: true,
        status: 200,
        json: async () => [
          { pageId: "notion-game-wrong-1", name: "同名遊戲", chineseName: "同名遊戲" },
          { pageId: "notion-game-exact-2", name: "同名遊戲", chineseName: "同名遊戲" },
        ],
      };
    }
    if (url === "/api/players/batch") return { ok: true, status: 200, json: async () => ({ created: [], total: 1 }) };
    if (url === "/api/players") return { ok: true, status: 200, json: async () => [{ id: "player-chen", name: "小陳" }] };
    if (url === "/api/plays" && init?.method === "POST") {
      return {
        ok: true,
        status: 201,
        json: async () => ({ id: "synced-play", clientRecordId: "local-exact-id", status: "committed" }),
      };
    }
    if (url === "/api/plays/reconcile" && init?.method === "POST") {
      const body = JSON.parse(String(init.body || "{}"));
      return {
        ok: true,
        status: 200,
        json: async () => ({
          status: "complete_committed",
          clientRecordId: body.clientRecordId,
          id: "synced-play",
          scoreCount: body.expectedScores?.length ?? 0,
        }),
      };
    }
    if (url === "/api/dashboard/plays") return { ok: true, status: 200, json: async () => [remote] };
    return { ok: true, status: 200, json: async () => [] };
  });
  vi.stubGlobal("fetch", fetchMock);

  render(<DashboardClient />);
  fireEvent.click(await screen.findByRole("button", { name: "同步 同名遊戲 2026-11-19 至 Notion" }));

  expect(await screen.findByText(/已同步並核對「同名遊戲」/)).toBeInTheDocument();
  const postPlayCall = fetchMock.mock.calls.find(([u, i]) => u === "/api/plays" && i?.method === "POST");
  expect(postPlayCall).toBeDefined();
  const sentBody = JSON.parse(String(postPlayCall![1]!.body));
  expect(sentBody.gameId).toBe("notion-game-exact-2");
  expect(sentBody.playerScores).toEqual([{ playerId: "player-chen", score: 60, isWinner: true, firstPlay: false }]);
  expect(sentBody.notes).toContain("第一局心得");
  expect(sentBody.notes).toContain("遊玩時長：95 分鐘");
  expect(sentBody.notes).toContain("勝利方式：科技勝利");
  expect(sentBody.notes).toContain("計分明細：建設分:42 / 動物分:18");
  expect(sentBody.notes).toContain("下次開桌提醒：記得帶擴充");
});

it("rejects ambiguous duplicate game names and blocks lossy deletion when a local record contains an endgame photo", async () => {
  const ambiguousLog: PlayLog = {
    ...local,
    id: "local-ambiguous",
    gameId: "unlinked-slug",
    gameName: "重名遊戲",
  };
  const photoLog: PlayLog = {
    ...local,
    id: "local-photo",
    gameId: "notion-game-1",
    gameName: "照片遊戲",
    endgamePhotoUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  };
  localStorage.setItem("boardgame_playlogs", JSON.stringify([ambiguousLog, photoLog]));
  const fetchMock = vi.fn(async (url: string) => {
    if (url === "/api/collection/session") return { ok: true, status: 200, json: async () => ({ authenticated: true }) };
    if (url === "/api/games") {
      return {
        ok: true,
        status: 200,
        json: async () => [
          { pageId: "dup-1", name: "重名遊戲" },
          { pageId: "dup-2", name: "重名遊戲" },
          { pageId: "notion-game-1", name: "照片遊戲" },
        ],
      };
    }
    if (url === "/api/dashboard/plays") return { ok: true, status: 200, json: async () => [remote] };
    return { ok: true, status: 200, json: async () => [] };
  });
  vi.stubGlobal("fetch", fetchMock);

  render(<DashboardClient />);

  // 1. Ambiguous game name is rejected without calling POST /api/plays
  fireEvent.click(await screen.findByRole("button", { name: "同步 重名遊戲 2026-11-18 至 Notion" }));
  expect(await within(screen.getByRole("button", { name: "同步 重名遊戲 2026-11-18 至 Notion" }).closest("li")!).findByRole("alert")).toHaveTextContent("Notion 遊戲庫中有多款同名遊戲「重名遊戲」");

  // 2. Photo record is protected from lossy sync deletion
  fireEvent.click(screen.getByRole("button", { name: "同步 照片遊戲 2026-11-18 至 Notion" }));
  expect(await within(screen.getByRole("button", { name: "同步 照片遊戲 2026-11-18 至 Notion" }).closest("li")!).findByRole("alert")).toHaveTextContent("此筆本機紀錄包含終局盤面照片");

  const fetchCalls: ReadonlyArray<[url: string, init?: RequestInit]> = fetchMock.mock.calls;
  expect(fetchCalls.some(([u, i]) => u === "/api/plays" && i?.method === "POST")).toBe(false);
  expect(JSON.parse(localStorage.getItem("boardgame_playlogs")!)).toHaveLength(2);
});

it("prompts re-login on expired session (401), does not auto-retry after login, and syncs only on explicit retry", async () => {
  localStorage.setItem("boardgame_playlogs", JSON.stringify([local]));
  let sessionAuthenticated = true;
  let batchCalls = 0;
  let playPostCalls = 0;
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/collection/session") {
      if (init?.method === "POST") {
        sessionAuthenticated = true;
        return { ok: true, status: 200, json: async () => ({ authenticated: true }) };
      }
      return { ok: true, status: 200, json: async () => ({ authenticated: sessionAuthenticated }) };
    }
    if (url === "/api/games") {
      return { ok: true, status: 200, json: async () => [{ pageId: "notion-game-1", name: "本機遊戲" }] };
    }
    if (url === "/api/players/batch") {
      batchCalls += 1;
      if (batchCalls === 1) {
        sessionAuthenticated = false;
        return { ok: false, status: 401, json: async () => ({ error: "Unauthorized" }) };
      }
      return { ok: true, status: 200, json: async () => ({ created: [], total: 1 }) };
    }
    if (url === "/api/players") {
      return { ok: true, status: 200, json: async () => [{ id: "player-chen", name: "小陳" }] };
    }
    if (url === "/api/plays" && init?.method === "POST") {
      playPostCalls += 1;
      return {
        ok: true,
        status: 201,
        json: async () => ({ id: "notion-play-retry", clientRecordId: "local", status: "committed" }),
      };
    }
    if (url === "/api/plays/reconcile" && init?.method === "POST") {
      const body = JSON.parse(String(init.body || "{}"));
      return {
        ok: true,
        status: 200,
        json: async () => ({
          status: "complete_committed",
          clientRecordId: body.clientRecordId,
          id: "notion-play-retry",
          scoreCount: body.expectedScores?.length ?? 0,
        }),
      };
    }
    if (url === "/api/dashboard/plays") {
      return {
        ok: true,
        status: 200,
        json: async () =>
          playPostCalls > 0
            ? [remote, { ...local, id: "notion-play-retry", clientRecordId: "local" }]
            : [remote],
      };
    }
    return { ok: true, status: 200, json: async () => [] };
  });
  vi.stubGlobal("fetch", fetchMock);

  render(<DashboardClient />);
  const syncBtn = await screen.findByRole("button", { name: "同步 本機遊戲 2026-11-18 至 Notion" });
  fireEvent.click(syncBtn);

  // 401 triggers inline error on the clicked record and opens login dialog
  expect(await within(syncBtn.closest("li")!).findByRole("alert")).toHaveTextContent("管理登入已失效");
  const dialog = await screen.findByRole("dialog", { name: "管理員登入" });
  expect(playPostCalls).toBe(0);
  expect(JSON.parse(localStorage.getItem("boardgame_playlogs")!)).toEqual([local]);

  // Re-login succeeds but MUST NOT auto-resubmit the sync request
  fireEvent.change(within(dialog).getByLabelText("管理員密碼"), { target: { value: "secret-admin" } });
  fireEvent.click(within(dialog).getByRole("button", { name: "登入" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(batchCalls).toBe(1);
  expect(playPostCalls).toBe(0);
  expect(JSON.parse(localStorage.getItem("boardgame_playlogs")!)).toEqual([local]);

  // Explicit user retry completes sync and clears local record only after committed read-back
  fireEvent.click(syncBtn);
  expect(await screen.findByText(/已同步並核對「本機遊戲」/)).toBeInTheDocument();
  expect(batchCalls).toBe(2);
  expect(playPostCalls).toBe(1);
  expect(JSON.parse(localStorage.getItem("boardgame_playlogs")!)).toEqual([]);
});

it("blocks same-tick double clicks and preserves local record when response is uncertain or lost", async () => {
  localStorage.setItem("boardgame_playlogs", JSON.stringify([local]));
  let playPostCalls = 0;
  let resolvePlayPost!: (value: unknown) => void;
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/collection/session") return { ok: true, status: 200, json: async () => ({ authenticated: true }) };
    if (url === "/api/games") return { ok: true, status: 200, json: async () => [{ pageId: "notion-game-1", name: "本機遊戲" }] };
    if (url === "/api/players/batch") return { ok: true, status: 200, json: async () => ({ created: [], total: 1 }) };
    if (url === "/api/players") return { ok: true, status: 200, json: async () => [{ id: "player-chen", name: "小陳" }] };
    if (url === "/api/plays" && init?.method === "POST") {
      playPostCalls += 1;
      return new Promise((resolve) => { resolvePlayPost = resolve; });
    }
    if (url === "/api/dashboard/plays") return { ok: true, status: 200, json: async () => [remote] };
    return { ok: true, status: 200, json: async () => [] };
  });
  vi.stubGlobal("fetch", fetchMock);

  render(<DashboardClient />);
  const syncBtn = await screen.findByRole("button", { name: "同步 本機遊戲 2026-11-18 至 Notion" });

  // Rapid same-tick double click must only dispatch one POST
  fireEvent.click(syncBtn);
  fireEvent.click(syncBtn);
  await waitFor(() => expect(playPostCalls).toBe(1));

  // Uncertain response (missing status: "committed") keeps local record untouched
  resolvePlayPost({
    ok: true,
    status: 200,
    json: async () => ({ id: "pending-play", clientRecordId: "local", status: "pending" }),
  });

  expect(await within(syncBtn.closest("li")!).findByRole("alert")).toHaveTextContent("待確認");
  expect(JSON.parse(localStorage.getItem("boardgame_playlogs")!)).toEqual([local]);
  expect(JSON.parse(localStorage.getItem("boardgame_play_sync_state_v1")!).local.state).toBe("pending_confirmation");
});

it("persists pending marker across uncertain outcome and uses pure read-only reconcile POST without re-writing", async () => {
  localStorage.setItem("boardgame_playlogs", JSON.stringify([local]));
  localStorage.setItem(
    "boardgame_play_sync_state_v1",
    JSON.stringify({
      local: {
        clientRecordId: "local",
        state: "pending_confirmation",
        gameId: "brass",
        date: "2026-11-18",
        expectedScores: [{ playerId: "player-chen", score: 20, isWinner: false, firstPlay: false }],
        updatedAt: "2026-12-20T00:00:00.000Z",
        reason: "awaiting_write_confirmation",
      },
    })
  );
  let reconcileCalls = 0;
  let writePostCalls = 0;
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/collection/session") return { ok: true, status: 200, json: async () => ({ authenticated: true }) };
    if (url === "/api/plays/reconcile" && init?.method === "POST") {
      reconcileCalls += 1;
      const body = JSON.parse(String(init.body || "{}"));
      expect(body).toEqual({
        clientRecordId: "local",
        gameId: "brass",
        date: "2026-11-18",
        expectedScores: [{ playerId: "player-chen", score: 20, isWinner: false, firstPlay: false }],
      });
      if (reconcileCalls === 1) {
        return { ok: true, status: 200, json: async () => ({ status: "field_mismatch", clientRecordId: "local" }) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ status: "complete_committed", clientRecordId: "local", id: "notion-late-1", scoreCount: 1 }),
      };
    }
    if ((url === "/api/plays" || url === "/api/players/batch") && init?.method === "POST") {
      writePostCalls += 1;
      return { ok: false, status: 500, json: async () => ({ error: "should never write" }) };
    }
    if (url === "/api/dashboard/plays") return { ok: true, status: 200, json: async () => [remote] };
    return { ok: true, status: 200, json: async () => [] };
  });
  vi.stubGlobal("fetch", fetchMock);

  render(<DashboardClient />);
  const reconcileBtn = await screen.findByRole("button", { name: "同步 本機遊戲 2026-11-18 至 Notion" });
  expect(reconcileBtn).toHaveTextContent("核對 Notion");

  // First reconcile: field_mismatch -> keeps local record & marker, zero write POSTs
  fireEvent.click(reconcileBtn);
  expect(await within(reconcileBtn.closest("li")!).findByRole("alert")).toHaveTextContent("不一致");
  expect(writePostCalls).toBe(0);
  expect(JSON.parse(localStorage.getItem("boardgame_playlogs")!)).toEqual([local]);
  expect(JSON.parse(localStorage.getItem("boardgame_play_sync_state_v1")!).local.state).toBe("pending_confirmation");

  // Second reconcile: exact match -> clears local & marker, zero write POSTs
  fireEvent.click(reconcileBtn);
  expect(await screen.findByText(/已核對「本機遊戲」在 Notion 的唯一完整紀錄/)).toBeInTheDocument();
  expect(reconcileCalls).toBe(2);
  expect(writePostCalls).toBe(0);
  expect(JSON.parse(localStorage.getItem("boardgame_playlogs")!)).toEqual([]);
  expect(localStorage.getItem("boardgame_play_sync_state_v1")).toBeNull();
});

it("refuses to send any write when Web Locks is unavailable", async () => {
  localStorage.setItem("boardgame_playlogs", JSON.stringify([local]));
  Object.defineProperty(navigator, "locks", { configurable: true, value: undefined });
  let postWriteCalls = 0;
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/collection/session") return { ok: true, status: 200, json: async () => ({ authenticated: true }) };
    if (init?.method === "POST") postWriteCalls += 1;
    if (url === "/api/dashboard/plays") return { ok: true, status: 200, json: async () => [remote] };
    return { ok: true, status: 200, json: async () => [] };
  }));

  render(<DashboardClient />);
  const syncBtn = await screen.findByRole("button", { name: "同步 本機遊戲 2026-11-18 至 Notion" });
  fireEvent.click(syncBtn);
  expect(await within(syncBtn.closest("li")!).findByRole("alert")).toHaveTextContent("跨分頁原子同步鎖");
  expect(postWriteCalls).toBe(0);
  expect(JSON.parse(localStorage.getItem("boardgame_playlogs")!)).toEqual([local]);
});
