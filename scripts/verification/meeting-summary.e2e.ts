import { createHash } from "node:crypto";
import { clubHandler } from "../../src/meeting-service/lib/meet.js";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

const meetHtml = readFileSync(resolve(__dirname, "../../public/meet/index.html"), "utf8");

test("meeting summary distinguishes invitation, failure, empty and open registration", async ({ page }) => {
  let status = 401;
  const events: {id:string; title:string; start:string; status:string}[] = [];
  await page.route("**/api/meet?summary=1", route => route.fulfill({status, json:{kind:"open", events}}));
  await page.route("**/meet/index.html", route => route.fulfill({
    status: 200,
    contentType: "text/html; charset=utf-8",
    body: meetHtml,
  }));
  await page.route("**/api/meet?public=1", route => route.fulfill({status:200, json:{public:true, events:[]}}));
  await page.goto("/");
  const summary = page.getByRole("region", {name:"近期聚會"});
  await expect(summary.getByRole("link", {name:"使用個人邀請查看場次"})).toBeVisible();
  status = 503;
  await page.reload();
  await expect(summary).toContainText("暫時無法讀取場次");
  status = 200;
  await summary.getByRole("button", {name:"重試"}).click();
  await expect(summary).toContainText("目前沒有開放報名的場次");
  events.push({id:"open",title:"週末桌遊",start:"2099-01-01T12:00",status:"開放報名"});
  await page.reload();
  await expect(summary.getByRole("link", {name:/週末桌遊.*開放報名/})).toHaveAttribute("href","/meet/index.html?event=open");
});

test.beforeEach(async ({ page }) => {
  await page.route("**/api/rules/knowledge/games?public=1", route => route.fulfill({ json: { games: [
    { id: "phone", name: "手機帝國" }, { id: "phone-update", name: "手機帝國 Update 1.1" },
    { id: "birmingham", name: "工業革命：伯明罕" },
  ] } }));
});

test("meeting page renders public showcase, event cards, roster, wish pool, table signup, and pregame rules link", async ({ page }) => {
  let loggedIn = false;
  let voted = false;
  const eventA = {
    id: "ev-a", title: "重策雙桌夜", area: "台北大安", start: "2099-04-05T14:00", end: "2099-04-05T20:00",
    deadline: "2099-04-04T18:00", capacity: 8, minPlayers: 2, fee: 450, count: 2, waiting: 0,
    confirmed: true, published: true, reached: true,
    featuredGame: "工業革命：伯明罕", address: "台北市大安區桌遊路 1 號", travel: "大安站步行 5 分鐘", gameNotes: "準時開局",
    tables: [{ id: "t-a", name: "A桌", game: "工業革命：伯明罕", capacity: 4, selectedCount: 2 }],
    attendees: [
      { name: "小明", status: "正取", pref: "重", teachingRole: "can_teach", preferredTable: "t-a" },
      { name: "小美", status: "正取", pref: "中、重", teachingRole: "need_teaching", preferredTable: "t-a" },
    ],
    log: [],
    me: { status: "正取", pref: "重", wish: "", teachingRole: "can_teach", preferredTable: "t-a", table: "A桌｜工業革命：伯明罕", cancellationRequested: false },
  };
  const eventB = {
    id: "ev-b", title: "輕策新手團", area: "新北板橋", start: "2099-04-12T14:00", end: "2099-04-12T18:00",
    deadline: "2099-04-11T18:00", capacity: 6, minPlayers: 4, fee: 250, count: 1, waiting: 0,
    featuredGame: "璀璨寶石", tables: [], attendees: [], wishes: [], log: [], me: null,
  };

  await page.route("**/meet/index.html", route => route.fulfill({
    status: 200,
    contentType: "text/html; charset=utf-8",
    body: meetHtml,
  }));
  await page.route("**/api/meet?public=1", route => route.fulfill({
    status: 200,
    json: { public: true, events: [{ id: eventA.id, title: eventA.title, area: eventA.area, start: eventA.start, end: eventA.end, deadline: eventA.deadline, capacity: 8, minPlayers: 2, fee: 450, count: 2, waiting: 0, featuredGame: eventA.featuredGame }] },
  }));
  await page.route("**/api/meet", async route => {
    const req = route.request();
    if (req.method() === "GET" && !loggedIn) {
      return route.fulfill({ status: 401, json: { error: "請輸入個人邀請碼" } });
    }
    if (req.method() === "POST") {
      const body = req.postDataJSON();
      if (body.action === "login") loggedIn = true;
      if (body.action === "voteWish") voted = !voted;
    }
    return route.fulfill({
      status: 200,
      json: {
        admin: false,
        profile: { name: "小明", pref: "重" },
        events: [
          { ...eventA, wishes: [{ id: "w-1", game: "火星殖民", voteCount: voted ? 2 : 1, votedByMe: voted }] },
          eventB,
        ],
      },
    });
  });

  await page.goto("/meet/index.html");
  const showcase = page.getByRole("region", { name: "近期公開場次預覽" });
  await expect(showcase).toContainText("重策雙桌夜");
  await expect(showcase).toContainText("NT$450");

  await page.getByLabel("個人邀請碼").fill("a".repeat(64));
  await page.getByRole("button", { name: "進入" }).click();

  await expect(page.getByRole("region", { name: "場次列表" })).toContainText("輕策新手團");
  await expect(page.getByRole("region", { name: "目前報名陣容" })).toContainText("小明");
  await expect(page.getByRole("region", { name: "目前報名陣容" })).toContainText("可教學");
  await expect(page.getByRole("region", { name: "桌次規劃" })).toContainText("A桌");
  await expect(page.getByRole("link", { name: "預習本桌規則（知識庫）" })).toHaveAttribute("href", "/knowledge/birmingham/reader");

  const wishPool = page.getByRole("region", { name: "場次許願池" });
  await expect(wishPool).toContainText("+1 想玩");
  await wishPool.getByRole("button", { name: "+1 想玩" }).click();
  await expect(wishPool).toContainText("+2 想玩");
  await expect(wishPool.getByRole("button", { name: "已附議" })).toBeVisible();
});

test("dashboard prefills AddPlayLogModal from meeting post-game link", async ({ page }) => {
  await page.goto("/dashboard?prefillPlay=1&game=%E5%B7%A5%E6%A5%AD%E9%9D%A9%E5%91%BD&date=2026-12-03&location=%E5%8F%B0%E5%8C%97%E5%A4%A7%E5%AE%89&players=%E5%B0%8F%E6%98%8E,%E5%B0%8F%E7%BE%8E");
  const dialog = page.getByRole("dialog", { name: "新增遊玩紀錄" });
  await expect(dialog.getByRole("textbox", { name: "遊戲名稱" })).toHaveValue("工業革命");
  await expect(dialog.getByRole("textbox", { name: "遊玩日期" })).toHaveValue("2026-12-03");
  await expect(dialog.getByRole("textbox", { name: "遊玩地點" })).toHaveValue("台北大安");
  await expect(dialog.getByRole("textbox", { name: "玩家 1 名稱" })).toHaveValue("小明");
  await expect(dialog.getByRole("textbox", { name: "玩家 2 名稱" })).toHaveValue("小美");
});

test("organizer edits a seated player's assignment from the roster", async ({ page }) => {
  const rows = [
    { id: "first", name: "阿明", status: "正取", preferredTable: "a", assignedTableId: "b", table: "B 桌", paid: 100 },
    { id: "second", name: "小美", status: "正取", assignedTableId: "a", table: "A 桌" },
    { id: "waiting", name: "候補玩家", status: "候補" },
    { id: "cancelled", name: "取消玩家", status: "取消" },
  ];
  const event = {
    id: "roster", title: "分桌驗收", area: "台北", start: "2099-04-05T14:00", end: "2099-04-05T20:00",
    deadline: "2099-04-04T18:00", capacity: 4, minPlayers: 2, count: 2, waiting: 1, published: true,
    address: "測試地址", log: [], wishes: [], attendees: [], tables: [{ id: "a", name: "A 桌", capacity: 2, minutes: 180 }, { id: "b", name: "B 桌", capacity: 2 }], rows,
  };
  await page.route("**/meet/index.html?manage", route => route.fulfill({
    contentType: "text/html; charset=utf-8",
    body: meetHtml,
  }));
  await page.route("**/api/games", route => route.fulfill({ json: [] }));
  const submissions: unknown[] = [];
  let reads = 0;
  let rejected = false;
  await page.route("**/api/meet", async route => {
    const request = route.request();
    expect(request.headers()["x-boardgame-admin-session"]).toBe("1");
    if (request.method() === "GET") {
      reads++;
      if (reads === 1) {
        await route.fulfill({ status: 500, json: { error: "讀取失敗" } });
        return;
      }
    } else {
      const payload = request.postDataJSON();
      submissions.push(payload);
      if (payload.action === "edit") {
        for (const [index, roster] of payload.tableRosters.entries()) {
          for (const id of roster.players) {
            const row = rows.find(player => player.id === id)!;
            row.assignedTableId = event.tables[index].id;
            row.table = event.tables[index].name;
          }
        }
      } else if (payload.action === "publish" && !rejected) {
        rejected = true;
        await route.fulfill({ status: 500, json: { error: "公布失敗，請重試" } });
        return;
      }
    }
    await route.fulfill({ json: { admin: true, events: [event], members: {}, selected: event.id } });
  });
  await page.goto("/meet/index.html?manage");
  await expect(page.getByText("場次資料讀取失敗，請重新讀取。")).toBeVisible();
  await page.getByRole("button", { name: "重新讀取場次" }).click();
  const settings = page.getByRole("region", { name: "場次設定與桌次" });
  const first = settings.locator('[data-plan="a"]').getByRole("checkbox", { name: "阿明" });
  const second = settings.locator('[data-plan="b"]').getByRole("checkbox", { name: "阿明" });
  await expect(second).toBeChecked();
  await page.getByLabel("阿明的操作").click();
  await page.locator('[data-registration-id="first"]').getByText("報名資料", { exact: true }).click();
  await expect(page.getByText("偏好桌次：A 桌", { exact: true })).toBeVisible();
  await page.getByLabel("阿明的操作").click();
  await expect(settings.getByRole("checkbox", { name: /候補玩家|取消玩家/ })).toHaveCount(0);
  await first.check();
  await expect(second).not.toBeChecked();
  const publish = page.getByRole("button", { name: "公布給玩家" });
  const publishStatus = page.locator('form[data-action="publish"]').getByRole("status");
  await publish.click();
  await expect(publishStatus).toHaveText("請先儲存場次，再公布給玩家。");
  expect(submissions).toHaveLength(0);
  await page.getByRole("button", { name: "儲存場次", exact: true }).click();
  await expect(page.getByText("已儲存場次", { exact: true })).toBeVisible();
  expect(submissions[0]).toMatchObject({
    action: "edit", event: "roster", rosterSnapshot: { first: "B 桌", second: "A 桌" },
    tableRosters: [{ players: ["first", "second"], names: [] }, { players: [], names: [] }],
  });
  await publish.click();
  await expect(publishStatus).toHaveText("公布失敗，請重試");
  await expect(first).toBeChecked();
  await publish.click();
  await expect(publishStatus).toHaveText("已公布給玩家");
  expect(submissions).toHaveLength(3);
  expect(submissions[2]).toEqual(submissions[1]);
  expect(submissions[2]).toMatchObject({
    action: "publish", event: "roster", address: "測試地址", useSavedTables: true,
  });
  expect(reads).toBe(3);
  await page.reload();
  await expect(first).toBeChecked();
  await expect(second).not.toBeChecked();
  expect(reads).toBe(4);
});
test("organizer manages each table through the meeting service and reloads saved seats", async ({ page }) => {
  const bridge = "isolated-roster-test";
  process.env.MEETING_ADMIN_BRIDGE_SECRET = bridge;
  const original = {
    id: "original", uid: "original-uid", name: "阿明", status: "正取", table: "A 桌｜伯明翰",
    paid: 100, attend: "到場",
  };
  const memberToken = "a".repeat(64);
  const event = {
    id: "roster", title: "各桌名單驗收", area: "台北", start: "2099-04-05T14:00", end: "2099-04-05T20:00",
    deadline: "2099-04-04T18:00", capacity: 5, minPlayers: 2, published: true, address: "測試地址", log: [],
    tables: [{ id: "a", name: "A 桌", game: "伯明翰", capacity: 2 }, { id: "b", name: "B 桌", capacity: 2 }],
    rows: [original, { id: "other", uid: "other-uid", name: "小美", status: "正取", paid: 0 }],
  };
  let stored = JSON.stringify({ members: { [createHash("sha256").update(memberToken).digest("hex")]: { active: true } }, events: [event] });
  const handler = clubHandler("fake-blob", {
    get: async () => ({ stream: stored, blob: { etag: "test-version" } }),
    put: async (_path: string, contents: string) => { stored = contents; },
  });
  async function call(method: string, body: unknown, admin: boolean) {
    let status = 200;
    let json: unknown;
    const res = {
      setHeader: () => undefined,
      status: (code: number) => { status = code; return res; },
      json: (value: unknown) => { json = value; },
    };
    await handler({
      method, url: "/api/meet", body,
      headers: admin ? { "x-meeting-admin": bridge } : { cookie: "club=" + memberToken },
    }, res);
    return { status, json };
  }
  expect((await call("POST", { action: "editTableRoster", event: "roster", kind: "add", tableId: "a", name: "未授權" }, false)).status).toBe(403);
  await page.route("**/meet/index.html?manage", route => route.fulfill({
    contentType: "text/html; charset=utf-8", body: meetHtml,
  }));
  await page.route("**/api/games", route => route.fulfill({ json: [] }));
  await page.route("**/api/meet", async route => {
    const request = route.request();
    await route.fulfill(await call(request.method(), request.method() === "POST" ? request.postDataJSON() : undefined, true));
  });
  await page.goto("/meet/index.html?manage");
  const settings = page.getByRole("region", { name: "場次設定與桌次" });
  const table = settings.locator('[data-plan="a"]');
  const save = page.getByRole("button", { name: "儲存場次", exact: true });
  const status = page.locator(".managed-event [data-schedule-status]");
  await expect(table.getByRole("checkbox", { name: "阿明" })).toBeChecked();
  await table.getByLabel("桌名").fill("策略桌");
  await table.getByLabel("預計分鐘（含教學）").fill("180");
  await table.getByRole("button", { name: "＋ 加備選" }).click();
  const backup = table.locator("[data-backup]");
  await backup.getByText("手動輸入遊戲").click();
  await backup.getByLabel("備選遊戲").fill("璀璨寶石");
  await backup.getByLabel("預估分鐘").fill("60");
  await table.getByText("修改玩家暱稱").click();
  await table.getByRole("textbox", { name: "阿明", exact: true }).fill("阿明改名");
  await table.getByText("手動新增玩家").click();
  await table.getByLabel("新玩家暱稱（每行一位）").fill("新玩家");
  await save.click();
  await expect(status).toHaveText("已儲存場次");
  const saved = JSON.parse(stored).events[0];
  expect(saved.end).toBe("2099-04-05T17:00");
  expect(saved.published).toBe(true);
  expect(saved.tables[0]).toMatchObject({ id: "a", name: "策略桌", minutes: 180, backups: [{ game: "璀璨寶石", minutes: 60 }] });

  const renamed = table.getByRole("checkbox", { name: "阿明改名" });
  const replacement = table.getByRole("checkbox", { name: "小美" });
  await expect(renamed).toBeChecked();
  await expect(table.getByRole("checkbox", { name: "新玩家" })).toBeChecked();
  const fullRoster = stored;
  await replacement.check();
  const rejected = page.waitForResponse(response => response.url().endsWith("/api/meet") && response.request().method() === "POST");
  await save.click();
  expect((await rejected).status()).toBe(400);
  await expect(status).toHaveText("本桌已滿，請調整桌次名額");
  expect(stored).toBe(fullRoster);
  await renamed.uncheck();
  await save.click();
  await expect(status).toHaveText("已儲存場次");
  await expect(replacement).toBeChecked();
  await expect(settings.getByText("未分桌：阿明改名", { exact: true })).toBeVisible();
  await replacement.uncheck();
  await replacement.check();
  await expect(replacement).toBeChecked();
  await replacement.uncheck();
  const savedRemoval = page.waitForResponse(response => response.url().endsWith("/api/meet") && response.request().method() === "POST");
  await save.click();
  expect((await savedRemoval).status()).toBe(200);
  await expect(status).toHaveText("已儲存場次");
  await page.reload();
  await expect(table.getByLabel("桌名")).toHaveValue("策略桌");
  await expect(backup.getByText("璀璨寶石", { exact: true })).toBeVisible();
  await expect(table.getByRole("checkbox", { name: "新玩家" })).toBeChecked();
  await expect(replacement).not.toBeChecked();
  await expect(renamed).not.toBeChecked();
  expect(JSON.parse(stored).events[0].rows.find((row: { id: string }) => row.id === "original")).toMatchObject({
    ...original, name: "阿明改名", table: "",
  });

  await page.getByText("新增場次", { exact: true }).click();
  const create = page.locator('[data-schedule="schedule-create"]');
  await expect(create.locator("[data-plan]")).toHaveCount(1);
  await create.getByLabel("場次名稱").fill("雙桌新場次");
  await create.getByLabel("開始時間（台灣時間）").fill("2099-04-06T14:00");
  await create.getByLabel("地點（選填）", { exact: true }).fill("台北");
  await create.getByRole("button", { name: "＋ 新增一桌" }).click();
  await expect(create.locator("[data-plan]")).toHaveCount(2);
  await create.locator("[data-plan]").last().getByLabel("預計分鐘（含教學）").fill("240");
  await expect(create.getByText("全場 8 席 · 預計結束 2099-04-06 18:00")).toBeVisible();
  await create.getByRole("button", { name: "儲存場次" }).click();
  await expect(page.getByRole("heading", { name: "雙桌新場次", exact: true })).toBeVisible();
  expect(JSON.parse(stored).events.find((entry: { title: string }) => entry.title === "雙桌新場次")).toMatchObject({
    capacity: 8, end: "2099-04-06T18:00", tables: [{ name: "A 桌" }, { name: "B 桌" }],
  });
});

test("player sees the published game first and clears private details on read failure or revocation", async ({ page }) => {
  const event = {
    id: "mine", title: "週末聚會", area: "台北", start: "2099-04-05T14:00", end: "2099-04-05T16:00",
    deadline: "2099-04-04T18:00", capacity: 6, minPlayers: 2, count: 2, waiting: 0, published: true,
    featuredGame: "策略遊戲", address: "私人集合地點", log: [], attendees: [], wishes: [],
    tables: [{ id: "a", name: "A 桌", game: "策略遊戲", capacity: 3 }, { id: "b", name: "B 桌", game: "手機帝國", capacity: 3 }],
    me: { status: "正取", preferredTable: "a", table: "B 桌｜手機帝國｜小王教" },
  };
  let status = 503;
  const logins: string[] = [];
  await page.route(url => url.pathname === "/meet/index.html", route => route.fulfill({ contentType: "text/html; charset=utf-8", body: meetHtml }));
  await page.route("**/api/meet?public=1", route => route.fulfill({ json: { events: [] } }));
  await page.route("**/api/meet", route => {
    if (route.request().method() === "POST") logins.push(route.request().postDataJSON().key);
    const other = { ...event, id: "other", title: "另一場", me: null, address: "" };
    return route.fulfill({ status, json: status === 200
      ? { regular: true, profile: {}, events: [other, event] }
      : { error: "服務中斷" } });
  });
  const key = "a".repeat(64);
  await page.goto("/meet/index.html#invite=" + key + "&event=mine");
  await expect(page.getByText(/讀取失敗/)).toBeVisible();
  status = 200;
  await page.getByRole("button", { name: "重新讀取場次" }).click();
  const card = page.getByRole("region", { name: "我的這一桌" });
  await expect(card).toContainText("B 桌｜手機帝國");
  await expect(page.locator("body")).not.toContainText("策略遊戲");
  await expect(page.locator("body")).not.toContainText("A 桌");
  event.published = false;
  await page.reload();
  await expect(card).toContainText("主辦人尚未發布");
  await expect(page.locator("body")).not.toContainText("手機帝國");
  await expect(page.locator("body")).not.toContainText("策略遊戲");
  event.published = true;
  await page.reload();
  await expect(card).toContainText("B 桌｜手機帝國");
  expect(logins).toEqual([key, key]);
  await expect(card).toBeInViewport({ ratio: 1 });
  await expect(card.getByRole("link", { name: "教學" })).toHaveAttribute("href", "/knowledge/phone/reader");
  await card.getByText("集合資訊").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".arrival").filter({ hasText: "私人集合地點" })).toBeFocused();
  await page.locator("#events").selectOption("other");
  await expect(card).toHaveCount(0);
  await page.locator("#events").selectOption("mine");
  await expect(card).toBeVisible();

  event.me.table = "B 桌|手機帝國|教學";
  await page.reload();
  await expect(card.getByRole("link", { name: "教學" })).toHaveAttribute("href", "/knowledge/phone/reader");
  event.me.table = "B 桌";
  event.tables[1].game = "";
  await page.reload();
  await expect(card).toContainText("待定");
  await expect(card.getByRole("link", { name: "教學" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /預習本桌規則/ })).toHaveCount(0);

  status = 503;
  await page.getByText("帳戶與報名紀錄", { exact: true }).click();
  await page.getByRole("button", { name: "更新狀態" }).click();
  await expect(page.getByText(/讀取失敗/)).toBeVisible();
  await expect(page.locator("body")).not.toContainText("私人集合地點");
  status = 200;
  await page.getByRole("button", { name: "重新讀取場次" }).click();
  await expect(card).toBeVisible();
  status = 401;
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.getByText("此邀請已失效")).toBeVisible();
  await expect(card).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText("私人集合地點");
  expect(logins).toEqual([key, key]);
});

test("a delayed invitation cannot replace the next player's seat or be replayed after logout", async ({ page }) => {
  const a = "a".repeat(64);
  const b = "b".repeat(64);
  const actions: string[] = [];
  let release!: () => void;
  const slow = new Promise<void>(resolve => { release = resolve; });
  await page.route(url => url.pathname === "/meet/index.html", route =>
    route.fulfill({ contentType: "text/html; charset=utf-8", body: meetHtml }));
  await page.route("**/api/meet?public=1", route => route.fulfill({ json: { events: [] } }));
  await page.route("**/api/meet", async route => {
    const input = route.request().postDataJSON();
    actions.push(input?.action ?? "read");
    if (input?.action === "logout") return route.fulfill({ json: { ok: true } });
    if (input?.key === a) await slow;
    const table = input?.key === a ? "A 桌｜甲" : "B 桌｜手機帝國";
    await route.fulfill({ json: { profile: {}, events: [{
      id: "event", title: "換邀請", published: true, start: "2099-04-05T14:00", deadline: "2099-04-04T18:00",
      capacity: 4, count: 2, waiting: 0, log: [], wishes: [], attendees: [], tables: [], me: { status: "正取", table },
    }] } });
  });
  const first = page.waitForRequest(request => request.url().endsWith("/api/meet"));
  await page.goto("/meet/index.html#invite=" + a);
  await first;
  await expect(page.getByText("正在讀取分桌…")).toBeVisible();
  await page.evaluate(key => { location.hash = "invite=" + key; }, b);
  const card = page.getByRole("region", { name: "我的這一桌" });
  await expect(card).toContainText("B 桌｜手機帝國");
  release();
  await expect(page.locator("body")).not.toContainText("A 桌｜甲");
  await page.getByText("帳戶與報名紀錄", { exact: true }).click();
  await page.getByRole("button", { name: "登出" }).click();
  await expect(page.getByLabel("個人邀請碼")).toBeVisible();
  await expect(card).toHaveCount(0);
  expect(actions).toEqual(["login", "login", "logout"]);
});
