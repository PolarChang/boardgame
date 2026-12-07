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
  await expect(page.getByRole("link", { name: "預習本桌規則（知識庫）" })).toHaveAttribute("href", /\/knowledge\?q=/);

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
    { id: "first", name: "阿明", status: "正取", preferredTable: "a", table: "B 桌", paid: 100 },
    { id: "second", name: "小美", status: "正取", table: "A 桌" },
    { id: "waiting", name: "候補玩家", status: "候補" },
    { id: "cancelled", name: "取消玩家", status: "取消" },
  ];
  const event = {
    id: "roster", title: "分桌驗收", area: "台北", start: "2099-04-05T14:00", end: "2099-04-05T20:00",
    deadline: "2099-04-04T18:00", capacity: 4, minPlayers: 2, count: 2, waiting: 1, published: true,
    address: "測試地址", log: [], wishes: [], attendees: [], tables: [{ id: "a", name: "A 桌" }, { id: "b", name: "B 桌" }], rows,
  };
  await page.route("**/meet/index.html?manage", route => route.fulfill({
    contentType: "text/html; charset=utf-8",
    body: meetHtml,
  }));
  await page.route("**/api/games", route => route.fulfill({ json: [] }));
  let rejected = false;
  const submissions: unknown[] = [];
  await page.route("**/api/meet", async route => {
    if (route.request().method() === "POST") {
      const payload = route.request().postDataJSON();
      submissions.push(payload);
      if (!rejected) {
        rejected = true;
        await route.fulfill({ status: 500, json: { error: "公布失敗，請重試" } });
        return;
      }
      rows[0].table = payload.tables.first;
    }
    await route.fulfill({ json: { admin: true, events: [event], members: {}, selected: event.id } });
  });
  await page.goto("/meet/index.html?manage");
  await expect(page.locator("summary").filter({ hasText: "偏好桌次：A 桌 · 已安排桌次：B 桌" })).toBeVisible();
  await expect(page.getByRole("button", { name: /編輯 (候補玩家|取消玩家) 的分桌/ })).toHaveCount(0);
  await page.getByRole("button", { name: "編輯 阿明 的分桌" }).click();
  const assignment = page.getByLabel("阿明 的桌次、遊戲與教學者");
  await expect(assignment).toBeFocused();
  const publish = page.getByRole("button", { name: "公布集合地址與全場分桌" });
  await assignment.fill("");
  await publish.click();
  await expect(assignment).toBeFocused();
  expect(submissions).toHaveLength(0);
  await assignment.fill("A 桌｜改派");
  const publishStatus = page.locator('form[data-action="publish"]').getByRole("status");
  await publish.click();
  await expect(publishStatus).toHaveText("公布失敗，請重試");
  await expect(assignment).toHaveValue("A 桌｜改派");
  await publish.click();
  await expect(publishStatus).toBeVisible();
  await expect(publishStatus).toHaveText("已公布集合地址與全場分桌");
  expect(submissions[1]).toMatchObject({
    action: "publish", event: "roster", address: "測試地址", tables: { first: "A 桌｜改派", second: "A 桌" },
  });
  await page.reload();
  await expect(page.locator("summary").filter({ hasText: "已安排桌次：A 桌｜改派" })).toBeVisible();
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
  const table = settings.locator('[data-table-roster="a"]');
  await expect(table.getByText("玩家 1／2")).toBeVisible();
  await table.getByLabel("桌名").fill("策略桌");
  await table.getByLabel("預計分鐘（含教學）").fill("180");
  await table.getByRole("button", { name: "＋ 加備選" }).click();
  await table.getByLabel("備選遊戲").fill("璀璨寶石");
  await table.getByLabel("預估分鐘").fill("60");

  const firstPlayer = table.locator(".roster-entry").filter({ hasText: "阿明" });
  await firstPlayer.getByRole("button", { name: "改名" }).click();
  await firstPlayer.getByRole("textbox", { name: "新暱稱" }).fill("阿明改名");
  await firstPlayer.getByRole("textbox", { name: "新暱稱" }).press("Enter");
  await expect(table.getByText("阿明改名", { exact: true })).toBeVisible();
  await expect(table.getByLabel("桌名")).toHaveValue("策略桌");
  await expect(table.getByLabel("備選遊戲")).toHaveValue("璀璨寶石");
  await settings.getByRole("button", { name: "儲存場次" }).click();
  await expect(settings.getByText("已儲存場次", { exact: true })).toBeVisible();
  const saved = JSON.parse(stored).events[0];
  expect(saved.end).toBe("2099-04-05T17:00");
  expect(saved.published).toBe(true);
  expect(saved.tables[0]).toMatchObject({ id: "a", name: "策略桌", minutes: 180, backups: [{ game: "璀璨寶石", minutes: 60 }] });

  await table.getByRole("button", { name: "＋ 加人" }).click();
  await table.getByRole("combobox", { name: "玩家暱稱" }).fill("新玩家");
  await table.getByRole("combobox", { name: "玩家暱稱" }).press("Enter");
  await expect(table.getByText("玩家 2／2")).toBeVisible();
  await expect(table.getByRole("button", { name: "＋ 加人" })).toHaveCount(0);
  expect((await call("POST", { action: "editTableRoster", event: "roster", kind: "add", tableId: "a", playerId: "other" }, true)).status).toBe(400);

  await table.locator(".roster-entry").filter({ hasText: "阿明改名" }).getByRole("button", { name: "換人" }).click();
  await table.getByRole("combobox", { name: "替換玩家" }).fill("小美");
  await table.getByRole("combobox", { name: "替換玩家" }).press("Enter");
  await expect(table.getByText("小美", { exact: true })).toBeVisible();
  await expect(page.getByText("未分桌：阿明改名", { exact: true })).toBeVisible();

  const secondPlayer = table.locator(".roster-entry").filter({ hasText: "小美" });
  await secondPlayer.getByRole("button", { name: "移除" }).click();
  await expect(table.getByText("已移出本桌", { exact: true })).toBeVisible();
  await table.getByRole("button", { name: "復原移除" }).click();
  await expect(table.getByText("小美", { exact: true })).toBeVisible();
  await secondPlayer.getByRole("button", { name: "移除" }).click();
  await expect(table.getByText("已移出本桌", { exact: true })).toBeVisible();

  await page.reload();
  await expect(table.getByText("玩家 1／2")).toBeVisible();
  await expect(table.getByLabel("桌名")).toHaveValue("策略桌");
  await expect(table.getByLabel("備選遊戲")).toHaveValue("璀璨寶石");
  await expect(table.getByText("新玩家", { exact: true })).toBeVisible();
  expect(JSON.parse(stored).events[0].rows.find((row: { id: string }) => row.id === "original")).toMatchObject({
    ...original, name: "阿明改名", table: "",
  });

  await page.getByText("建立場次", { exact: true }).click();
  const create = page.locator('[data-schedule="schedule-create"]');
  await expect(create.locator("[data-plan]")).toHaveCount(1);
  await create.getByLabel("場次名稱").fill("雙桌新場次");
  await create.getByLabel("開始時間（台灣時間）").fill("2099-04-06T14:00");
  await create.getByLabel("地點", { exact: true }).fill("台北");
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
