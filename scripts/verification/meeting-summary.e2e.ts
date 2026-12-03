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
