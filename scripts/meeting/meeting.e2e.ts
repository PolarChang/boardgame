import type { Page } from "@playwright/test";
import { test, expect } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import dotenv from "dotenv";

function registrationRow(page: Page, name: string) {
  return page.locator(".roster-player").filter({ has: page.getByLabel(name + "的操作", { exact: true }) });
}

async function openRegistrationActions(page: Page, name: string) {
  const row = registrationRow(page, name);
  await row.getByLabel(name + "的操作", { exact: true }).click();
  return row;
}

async function expectCancelled(page: Page, name: string) {
  const row = registrationRow(page, name);
  await expect(row).toBeHidden();
  await page.locator("summary").filter({ hasText: /^已取消（/ }).click();
  await expect(row).toContainText("已取消");
}

test("collection login manages an event, invitation signs up, player management is denied", async ({ page, browser }, info) => {
  test.setTimeout(90000);
  const production = process.env.MEETING_PRODUCTION_ACCEPTANCE === "1";
  const config = production ? dotenv.parse(readFileSync("tmp/meeting-release-boardgame/.env.production.local")) : {ADMIN_PASSWORD:"integration-only"};
  const origin = production ? "https://boardgame-olive.vercel.app" : "http://localhost:3031";
  let invitation = production ? "" : dotenv.parse(readFileSync("tmp/meeting-verification/session.env.local")).INVITE;
  const title = production ? `【整合驗收請勿報名】${Date.now()}` : `整合驗收 ${info.project.name}`;
  await page.goto("/");
  await expect(page.getByRole("link", { name: "策略桌遊聚會", exact: true })).toBeVisible();
  const acceptLegacyLogin = (dialog: import("@playwright/test").Dialog) => dialog.accept(config.ADMIN_PASSWORD);
  page.once("dialog", acceptLegacyLogin);
  await page.getByRole("button", { name: "管理員登入", exact: true }).click();
  page.off("dialog", acceptLegacyLogin);
  const loginForm = page.getByRole("dialog", { name: "管理員登入" });
  if (await loginForm.isVisible()) {
    await loginForm.getByLabel("管理員密碼", { exact: true }).fill(config.ADMIN_PASSWORD);
    await loginForm.getByRole("button", { name: "登入", exact: true }).click();
  }
  await expect(page.getByRole("button", { name: "鎖定", exact: true })).toBeVisible();
  if (!production || process.env.MEETING_SESSION_BACKEND_URL) {
    expect((await page.context().cookies()).some(cookie => cookie.name === "boardgame-collection-session" && cookie.httpOnly)).toBe(true);
    expect(await page.evaluate(() => localStorage.getItem("boardgame_auth_token"))).toBeNull();
  }
  await page.getByRole("link", { name: "團務後台", exact: true }).click();
  await expect(page.getByText("團務工具", { exact: true })).toBeVisible();
  await expect(page.getByText("更換主辦人金鑰", { exact: true })).toHaveCount(0);
  await expect(page.getByText("每行一款桌遊", { exact: true })).toHaveCount(0);
  await page.getByText("新增場次", { exact: true }).click();
  const create = page.locator('[data-schedule="schedule-create"]');
  await create.getByLabel("場次名稱", { exact: true }).fill(title);
  await create.getByLabel("地點（選填）", { exact: true }).fill("測試用台北");
  await create.getByLabel("開始時間（台灣時間）", { exact: true }).fill("2099-01-02T18:00");
  await create.getByText("其他場次設定", { exact: true }).click();
  await create.getByLabel("報名截止", { exact: true }).fill("2099-01-01T18:00");
  await create.getByLabel("鄰近捷運站或地標", { exact: true }).fill("台北車站");
  await create.locator(".schedule-game").filter({ hasText: "主選遊戲" }).getByText("手動輸入遊戲", { exact: true }).click();
  await create.getByLabel("主選遊戲", { exact: true }).fill("伯明翰");
  await create.getByLabel("預計分鐘（含教學）", { exact: true }).fill("120");
  await create.getByRole("button", { name: "＋ 加備選", exact: true }).click();
  await create.locator(".schedule-game").filter({ hasText: "備選遊戲" }).getByText("手動輸入遊戲", { exact: true }).click();
  await create.getByLabel("備選遊戲", { exact: true }).fill("璀璨寶石");
  await create.getByRole("button", { name: "儲存場次", exact: true }).click();
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await page.getByRole("button", { name: "更新名單", exact: true }).click();
  await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await page.screenshot({ path: `tmp/meeting-verification/host-${info.project.name}.png`, fullPage: true });
  if (production) {
    const data = await (await page.request.get(`${origin}/api/meet`, { headers: { "X-Boardgame-Admin": config.ADMIN_PASSWORD } })).json();
    const eventId = data.events.find((e: any) => e.title === title)?.id;
    expect(eventId).toBeTruthy();
    writeFileSync("tmp/meeting-production-test.env.local", JSON.stringify({ eventId, title }));
    await page.getByText("團務工具", { exact: true }).click();
    await page.getByText("邀請與會員管理", { exact: true }).click();
    const inviteForm = page.locator('form[data-action="invite"]');
    await inviteForm.getByLabel("受邀玩家暱稱").fill("整合驗收玩家");
    await inviteForm.getByRole("button", { name: "產生個人邀請連結" }).click();
    await expect(page.getByLabel("新邀請連結")).toBeVisible();
    const link = await page.getByLabel("新邀請連結").inputValue();
    invitation = new URLSearchParams(new URL(link).hash.slice(1)).get("invite")!;
    expect(invitation).toMatch(/^[a-f0-9]{64}$/);
    writeFileSync("tmp/meeting-production-test.env.local", JSON.stringify({ eventId, title, memberId: createHash("sha256").update(invitation).digest("hex") }));
  }

  const player = await browser.newContext({ viewport: info.project.use.viewport });
  const playerPage = await player.newPage();
  const eventId = await page.locator("#events").inputValue();
  const managementHeaders = { "X-Boardgame-Admin": config.ADMIN_PASSWORD };
  if (!production) {
    const another = await page.request.post(`${origin}/api/meet`, { headers: managementHeaders, data: {
      action: "create", title: "另一場聚會", area: "台北",
      start: "2099-02-02T18:00", end: "2099-02-02T22:00", deadline: "2099-02-01T18:00",
    } });
    expect(another.status()).toBe(200);
  }
  await playerPage.goto(`${origin}/`);
  await playerPage.getByRole("link", { name: "策略桌遊聚會", exact: true }).click();
  // Follow the invitation using the same URL shape as previously issued invitations.
  await playerPage.goto(`${origin}/meet/index.html#invite=${invitation}&event=${eventId}`);
  await expect(playerPage.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await expect(playerPage.getByRole("heading", { name: "伯明翰", exact: true })).toHaveCount(0);
  await expect(playerPage.getByText("含教學約 120 分鐘", { exact: true })).toBeVisible();
  await expect(playerPage.getByText("台北車站", { exact: true })).toBeVisible();
  await expect(playerPage.getByRole("heading", { name: "我的報名", exact: true })).toBeVisible();
  const selected = await playerPage.locator("#events option").allTextContents();
  const option = selected.find(text => text.includes(title));
  expect(option).toBeTruthy();
  await playerPage.locator("#events").selectOption({ label: option! });
  const join = playerPage.locator('form[data-action="join"]');
  await join.getByRole("button", { name: "從收藏挑選" }).click();
  const search = join.getByRole("searchbox", { name: "搜尋收藏" });
  await search.fill("Brass: Birmingham");
  await join.getByRole("button", { name: /伯明翰|Brass: Birmingham/ }).click();
  const wish = await join.getByLabel("許願遊戲（選填）").inputValue();
  expect(wish).toMatch(/伯明翰|Brass: Birmingham/);
  await join.getByLabel("中", { exact: true }).check();
  await join.getByRole("button", { name: "確認報名", exact: true }).click();
  await expect(playerPage.locator('form[data-action="registration"]')).toBeVisible();
  await expect(playerPage.getByLabel("許願遊戲（選填）")).toHaveValue(wish);
  await playerPage.reload();
  await expect(playerPage.getByRole("heading", { name: title, exact: true })).toBeVisible();
  await expect(playerPage.locator('form[data-action="registration"]')).toBeVisible();
  await expect(playerPage.getByText("團務工具", { exact: true })).toHaveCount(0);
  if (!production) {
    const expectNoInviteControls = async (visitor: Page) => {
      await expect(visitor.locator("#inviteOutput")).toHaveCount(0);
      await expect(visitor.locator("#copyInvite")).toHaveCount(0);
    };
    await expectNoInviteControls(playerPage);
    const anonymous = await browser.newContext({ viewport: info.project.use.viewport });
    try {
      const anonymousPage = await anonymous.newPage();
      await anonymousPage.goto(`${origin}/meet/index.html`);
      await expect(anonymousPage.getByRole("heading", { name: "進入受邀場次", exact: true })).toBeVisible();
      await expectNoInviteControls(anonymousPage);
    } finally {
      await anonymous.close();
    }
  }
  const before = await (await player.request.get(`${origin}/api/meet`)).json();
  for (const action of ["create", "invite", "backup", "stop"]) {
    const response = await player.request.post(`${origin}/api/meet`, { data: { action, event: before.events.find((e: any) => e.title === title).id } });
    expect(response.status(), `player management denial: ${action}`).toBe(403);
  }
  for (const action of ["rotate", "recover"]) {
    expect((await player.request.post(`${origin}/api/meet`, { data: { action } })).status()).toBe(410);
  }
  expect(await (await player.request.get(`${origin}/api/meet`)).json()).toEqual(before);
  if (production) {
    const direct = await player.request.post("https://table-night-tw-demo.vercel.app/api/club", { data: { action: "backup" }, headers: { cookie: `club=${invitation}` } });
    expect(direct.status(), "legacy service must independently deny player management").toBe(403);
  }
  await playerPage.screenshot({ path: `tmp/meeting-verification/player-${info.project.name}.png`, fullPage: true });
  await page.getByRole("button", { name: "更新名單", exact: true }).click();
  await expect(registrationRow(page, "整合驗收玩家")).toBeVisible();
  await expect(playerPage.getByRole("heading", { name: "報名成功・正取" })).toBeVisible();
  if (!production) {
    await playerPage.goto(origin + "/");
    const mine = playerPage.getByRole("region", {name:"我的近期聚會"});
    await expect(mine).toContainText("正取");
    await mine.getByRole("link", {name:new RegExp(title)}).click();
    await expect(playerPage.getByRole("heading", {name:title, exact:true})).toBeVisible();
  }
  const adminResponse = await page.request.get(`${origin}/api/meet`, { headers: managementHeaders });
  const adminState = await adminResponse.json();
  const accepted = adminState.events.find((event: any) => event.id === eventId).rows[0];
  const publish = await page.request.post(`${origin}/api/meet`, {
    headers: managementHeaders,
    data: { action: "publish", event: eventId, address: "測試地址",
      arrivalContact: "驗收主揪", teachingStart: "18:10", tables: { [accepted.id]: "第 1 桌" } },
  });
  expect(publish.status()).toBe(200);
  await playerPage.reload();
  await expect(playerPage.getByRole("link", { name: "開啟地圖" })).toHaveAttribute("href", /maps\/search/);
  await expect(playerPage.getByText("到場或遲到請找 驗收主揪", { exact: true })).toBeVisible();
  await expect(playerPage.getByText("教學開始 18:10", { exact: true })).toBeVisible();
  const download = playerPage.waitForEvent("download");
  await playerPage.getByRole("button", { name: "加入行事曆" }).click();
  const calendar = await download;
  expect(readFileSync((await calendar.path())!, "utf8")).toContain("DTSTART:20990102T100000Z");
  playerPage.once("dialog", dialog => dialog.accept());
  await playerPage.getByRole("button", { name: "申請取消", exact: true }).click();
  await expect(playerPage.getByRole("heading", { name: "取消申請待確認" })).toBeVisible();
  if (!production) {
    await page.goto("/");
    const tasks = page.getByRole("region", {name:"團務待辦"});
    await tasks.getByRole("link", {name:new RegExp(title + ".*取消申請")}).click();
    await expect(page.getByRole("heading", {name:title, exact:true})).toBeVisible();
  }
  await page.getByRole("button", { name: "更新名單", exact: true }).click();
  await openRegistrationActions(page, "整合驗收玩家");
  await expect(page.getByRole("button", { name: "確認取消申請", exact: true })).toBeVisible();
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "確認取消申請", exact: true }).click();
  await expectCancelled(page, "整合驗收玩家");
  await playerPage.reload();
  await expect(playerPage.getByRole("heading", { name: "報名已取消" })).toBeVisible();
  if (!production) {
    await playerPage.getByText("替同行者一起報名", { exact: true }).click();
    await playerPage.getByLabel("同行者暱稱（每行一位，最多五位）").fill("驗收同行");
    await join.getByLabel("中", { exact: true }).check();
    await playerPage.getByRole("button", { name: "確認團體報名", exact: true }).click();
    await playerPage.getByText("申請變更 · 驗收同行", { exact: true }).click();
    await playerPage.getByLabel("替補暱稱").fill("驗收替補");
    await playerPage.getByRole("button", { name: "申請換人", exact: true }).click();
    await expect(playerPage.getByText("待核准：更換為 驗收替補", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "更新名單", exact: true }).click();
    await page.getByRole("button", { name: "更新名單", exact: true }).click();
    await openRegistrationActions(page, "驗收同行");
    await page.getByRole("button", { name: "駁回變更", exact: true }).click();
    await expect(page.locator("#msg")).toHaveText("已更新同行申請");
    await playerPage.reload();
    const myRegistration = playerPage.locator("#my-registration");
    await expect(myRegistration.getByText("變更申請未通過")).toBeVisible();
    await myRegistration.getByText("申請變更 · 驗收同行", { exact: true }).click();
    await myRegistration.getByLabel("替補暱稱").fill("驗收替補");
    await myRegistration.getByRole("button", { name: "申請換人", exact: true }).click();
    await expect(myRegistration.getByText("待核准：更換為 驗收替補", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "更新名單", exact: true }).click();
    await page.getByRole("button", { name: "更新名單", exact: true }).click();
    await openRegistrationActions(page, "驗收同行");
    await page.getByRole("button", { name: "核准變更", exact: true }).click();
    await expect(registrationRow(page, "驗收替補")).toBeVisible();
    await playerPage.reload();
    await expect(playerPage.getByText("驗收替補", { exact: true })).toBeVisible();
    const current = (await (await player.request.get(`${origin}/api/meet`)).json()).events.find((event: { id: string }) => event.id === eventId);
    const companionId = current.me.companions[0].id;
    expect((await player.request.post(`${origin}/api/meet`, {
      data: { action: "editCompanion", event: eventId, row: companionId, kind: "remove" },
    })).status()).toBe(403);
    await openRegistrationActions(page, "驗收替補");
    await page.getByText("替換同行者", { exact: true }).click();
    await page.getByLabel("替補暱稱", { exact: true }).fill("管理者替補");
    await page.getByRole("button", { name: "儲存換人", exact: true }).click();
    await expect(registrationRow(page, "管理者替補")).toBeVisible();
    await playerPage.reload();
    await expect(playerPage.getByText("管理者替補", { exact: true })).toBeVisible();


    await test.step("Persist a payment, export CSV and restore an independent draft", async () => {
      await openRegistrationActions(page, "管理者替補");
      const playerRow = registrationRow(page, "管理者替補");
      await playerRow.getByText("出席與收款", { exact: true }).click();
      const registration = playerRow.locator('form[data-action="account"]');
      await registration.getByLabel("實收金額", { exact: true }).fill("123");
      await registration.getByRole("combobox", { name: /^出席/ }).selectOption("到場");
      const savedPayment = page.waitForResponse(response => response.url().endsWith("/api/meet")
        && response.request().method() === "POST" && response.request().postDataJSON().action === "account");
      await registration.getByRole("button", { name: "儲存出席與收款", exact: true }).click();
      expect((await savedPayment).status()).toBe(200);
      const readEvents = async () => {
        const response = await page.request.get(`${origin}/api/meet`, { headers: managementHeaders });
        expect(response.status()).toBe(200);
        return (await response.json()).events;
      };
      const source = (await readEvents()).find((event: { id: string }) => event.id === eventId);
      expect(source.rows.find((row: { name: string }) => row.name === "管理者替補")).toMatchObject({ paid: 123, attend: "到場" });

      await page.getByText("匯出", { exact: true }).click();
      const csvDownload = page.waitForEvent("download");
      await page.getByRole("button", { name: "下載名單 CSV", exact: true }).click();
      const csv = readFileSync((await (await csvDownload).path())!, "utf8");
      expect(csv.split(/\r?\n/).find(line => line.startsWith('"管理者替補","正取",'))).toMatch(/,"到場","\d+","123"$/);

      await page.locator('details:has(> summary:text-is("團務工具")):not([open]) > summary').click();
      await page.getByText("備份與還原", { exact: true }).click();
      const jsonDownload = page.waitForEvent("download");
      await page.getByRole("button", { name: "匯出團務備份 JSON", exact: true }).click();
      const backup = await jsonDownload;
      await page.getByText("從備份還原場次", { exact: true }).click();
      await page.getByLabel("選擇團務 JSON 備份").setInputFiles((await backup.path())!);
      page.once("dialog", dialog => dialog.accept());
      await page.getByRole("button", { name: `${title} · 2099-01-02T18:00`, exact: true }).click();
      const restoredTitle = `還原｜${title}`;
      await expect(page.getByRole("heading", { name: restoredTitle, exact: true })).toBeVisible();
      const events = await readEvents();
      const restored = events.find((event: { title: string }) => event.title === restoredTitle);
      expect(restored.id).not.toBe(source.id);
      expect(restored.draft).toBe(true);
      expect(events.find((event: { id: string }) => event.id === eventId).rows).toEqual(source.rows);
      const registrationFields = ({ name, status, table, attend, paid }: { name: string; status: string; table?: string; attend?: string; paid: number }) =>
        ({ name, status, table: table ?? "", attend: attend ?? "", paid });
      expect(restored.rows.map(registrationFields)).toEqual(source.rows.map(registrationFields));
      await playerPage.reload();
      await expect(playerPage.getByRole("heading", { name: title, exact: true })).toBeVisible();
      await expect(playerPage.locator("#events option").filter({ hasText: restoredTitle })).toHaveCount(0);
      // Finish the existing invitation checks with the original event selected.
      await page.locator("#events").selectOption(eventId);
    });

    await page.getByText("團務工具", { exact: true }).click();
    await page.getByText("邀請與會員管理", { exact: true }).click();
    const inviteForm = page.locator('form[data-action="invite"]');
    const inviteName = `驗收刪除 ${info.project.name}`;
    await inviteForm.getByLabel("受邀玩家暱稱", { exact: true }).fill(inviteName);
    await inviteForm.getByRole("button", { name: "產生個人邀請連結" }).click();
    const inviteOutput = page.getByLabel("新邀請連結");
    const copyInvite = page.locator("#copyInvite");
    const expectInviteControls = async () => {
      await expect(inviteOutput).toBeVisible();
      await expect(inviteOutput.locator("xpath=ancestor::details")).toHaveCount(2);
      await expect(inviteOutput.locator("xpath=ancestor::details[@open]")).toHaveCount(2);
      await expect(copyInvite).toBeVisible();
      await expect(copyInvite).toBeEnabled();
      const link = await inviteOutput.inputValue();
      expect(URL.canParse(link)).toBe(true);
      const url = new URL(link);
      expect(url.origin === origin).toBe(true);
      expect(url.pathname === "/meet/index.html").toBe(true);
      const invite = new URLSearchParams(url.hash.slice(1)).get("invite");
      expect(/^[a-f0-9]{64}$/.test(invite ?? "")).toBe(true);
      return link;
    };
    const oldLink = await expectInviteControls();
    const clipboardPermission = await page.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin })
      .then(() => true, () => false);
    await page.bringToFront();
    await copyInvite.click();
    const copyStatus = page.locator("#msg");
    await expect(copyStatus).toHaveText(/^(邀請連結已複製|請手動複製已選取的連結)$/);
    if (await copyStatus.textContent() === "邀請連結已複製" && clipboardPermission) {
      const clipboardMatches = await inviteOutput.evaluate(async (element: HTMLTextAreaElement) => {
        try {
          return (await navigator.clipboard.readText()) === element.value;
        } catch {
          return null;
        }
      });
      if (clipboardMatches === null) {
        console.log("NOT_RUN: clipboard read unavailable");
      } else {
        expect(clipboardMatches).toBe(true);
      }
    } else {
      console.log("NOT_RUN: clipboard permission unavailable or manual copy fallback");
    }
    page.once("dialog", dialog => dialog.accept());
    await page.locator(".row").filter({ hasText: inviteName }).getByRole("button", { name: "刪除邀請" }).click();
    await expect(page.getByText("邀請已刪除", { exact: true })).toBeVisible();
    const token = new URLSearchParams(new URL(oldLink).hash.slice(1)).get("invite");
    expect((await player.request.post(`${origin}/api/meet`, {
      data: { action: "login", key: token },
    })).status()).toBe(401);
    for (const title of ["團務工具", "邀請與會員管理"]) {
      const summary = page.locator("summary").getByText(title, { exact: true });
      const fold = page.locator(`details:has(> summary:text-is("${title}"))`);
      if (!(await fold.evaluate((element: HTMLDetailsElement) => element.open))) {
        await fold.locator(":scope > summary").click();
      }
    }
    await page.getByText("已刪除的邀請", { exact: true }).click();
    page.once("dialog", dialog => dialog.accept());
    await page.locator(".row").filter({ hasText: inviteName }).getByRole("button", { name: "恢復並產生新連結" }).click();
    const restoredLink = await expectInviteControls();
    expect(restoredLink !== oldLink).toBe(true);
    const restoredToken = new URLSearchParams(new URL(restoredLink).hash.slice(1)).get("invite");
    expect(restoredToken !== token).toBe(true);

    await test.step("Keep a group together on the waitlist and promote both when seats open", async () => {
      const adminPost = (data: Record<string, unknown>) =>
        page.request.post(`${origin}/api/meet`, { headers: managementHeaders, data });
      const groupTitle = `團體候補驗收 ${info.project.name}`;
      const created = await adminPost({ action: "create", title: groupTitle, area: "測試用台北", capacity: 3,
        start: "2099-04-02T18:00", end: "2099-04-02T22:00", deadline: "2099-04-01T18:00" });
      expect(created.status()).toBe(200);
      const groupEvent = (await created.json()).selected;
      for (const name of ["占位玩家一", "占位玩家二"]) {
        expect((await adminPost({ action: "guest", event: groupEvent, name, pref: ["中"] })).status()).toBe(200);
      }
      const invited = await adminPost({ action: "invite", name: "稍後報名玩家" });
      expect(invited.status()).toBe(200);
      const laterInvite = (await invited.json()).invite;
      const laterContext = await browser.newContext({ viewport: info.project.use.viewport });
      laterContext.setDefaultTimeout(15000);
      try {
        await playerPage.reload();
        await playerPage.locator("#events").selectOption(groupEvent);
        await expect(playerPage.getByRole("heading", { name: groupTitle, exact: true })).toBeVisible();
        await playerPage.getByText("替同行者一起報名", { exact: true }).click();
        await playerPage.getByLabel("同行者暱稱（每行一位，最多五位）").fill("候補同行");
        await join.getByLabel("中", { exact: true }).check();
        await playerPage.getByRole("button", { name: "整團登記候補", exact: true }).click({ timeout: 10000 });
        await expect(playerPage.getByRole("heading", { name: "候補第 1 位", exact: true })).toBeVisible();

        const laterPage = await laterContext.newPage();
        await laterPage.goto(`${origin}/meet/index.html#invite=${laterInvite}&event=${groupEvent}`);
        await expect(laterPage.getByRole("heading", { name: groupTitle, exact: true })).toBeVisible();
        await laterPage.locator('form[data-action="join"]').getByLabel("中", { exact: true }).check();
        await laterPage.getByRole("button", { name: "登記候補", exact: true }).click();
        await expect(laterPage.getByRole("heading", { name: "候補第 2 位", exact: true })).toBeVisible();

        await page.getByRole("button", { name: "更新名單", exact: true }).click();
        await page.locator("#events").selectOption(groupEvent);
        const readGroup = async () => {
          const result = await page.request.get(`${origin}/api/meet`, { headers: managementHeaders });
          expect(result.status()).toBe(200);
          return (await result.json()).events.find((event: { id: string }) => event.id === groupEvent);
        };
        const queued = await readGroup();
        const leader = queued.rows.find((row: { groupLeader?: boolean }) => row.groupLeader);
        const promote = page.getByRole("button", { name: "整團轉正取", exact: true });
        await expect(promote).toHaveCount(0);
        const early = await adminPost({ action: "promote", event: groupEvent, row: leader.id });
        expect(early.status()).toBe(400);
        expect((await early.json()).error).toContain("空位不足");
        expect((await readGroup()).rows).toEqual(queued.rows);

        await openRegistrationActions(page, "占位玩家一");
        page.once("dialog", dialog => dialog.accept());
        await page.locator(".roster-player").filter({ hasText: "占位玩家一" }).getByRole("button", { name: "取消報名", exact: true }).click();
        await expectCancelled(page, "占位玩家一");
        await promote.click();
        await expect(registrationRow(page, "候補同行")).toBeVisible();
        await expect(page.getByRole("heading", { name: "本場報名名單 · 正取 3／3 人 · 候補 1 人", exact: true })).toBeVisible();
        const updated = await readGroup();
        expect(updated.rows.filter((row: { groupId?: string }) => row.groupId === leader.groupId).map((row: { status: string }) => row.status))
          .toEqual(["正取", "正取"]);
        await playerPage.reload();
        await expect(playerPage.getByRole("heading", { name: "報名成功・正取", exact: true })).toBeVisible();
        await laterPage.reload();
        await expect(laterPage.getByRole("heading", { name: "候補第 1 位", exact: true })).toBeVisible();
        await openRegistrationActions(page, "候補同行");
        page.once("dialog", dialog => dialog.accept());
        await page.getByRole("button", { name: "取消此同行者", exact: true }).click();
        await expectCancelled(page, "候補同行");
        const reduced = await readGroup();
        expect(reduced.count).toBe(2);
        expect(reduced.rows.find((row: { id: string }) => row.id === leader.id).status).toBe("正取");
      } finally {
        await laterContext.close();
      }
    });
  }
  await playerPage.setViewportSize({ width: 320, height: 844 });
  expect(await playerPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await playerPage.getByText("帳戶與報名紀錄", { exact: true }).click();
  await playerPage.getByRole("button", { name: "登出", exact: true }).click();
  await expect(playerPage.getByRole("heading", { name: "進入受邀場次" })).toBeVisible();
  expect((await player.request.get(`${origin}/api/meet`)).status()).toBe(401);
  // Forged/expired Boardgame credentials must not grant a role, even with a player cookie.
  expect((await page.request.get(`${origin}/api/meet`, { headers: { "X-Boardgame-Admin": "invalid" } })).status()).toBe(401);
  await player.close();
  if (!production || process.env.MEETING_SESSION_BACKEND_URL) {
    const previous = (await page.context().cookies()).find(cookie => cookie.name === "boardgame-collection-session")!;
    await page.getByRole("button", { name: "登出", exact: true }).click();
    await expect(page.getByRole("button", { name: "管理員登入", exact: true })).toBeVisible();
    const replay = await page.request.get(`${origin}/api/meet`, { headers: {
      "X-Boardgame-Admin-Session": "1", Cookie: `${previous.name}=${previous.value}`,
    } });
    expect(replay.status()).toBe(401);
  }
});

test("event overview recovers from a read failure and opens the selected task", async ({ page }, info) => {
  test.skip(process.env.MEETING_PRODUCTION_ACCEPTANCE === "1", "Isolated UI fixture");
  const event = {
    id: "overview", title: "總覽驗收", area: "測試區", start: "2099-01-02T12:00",
    end: "2099-01-02T16:00", deadline: "2099-01-01T12:00", capacity: 4,
    count: 4, waiting: 2, log: [], rows: [
      ...["甲", "乙", "丙", "丁"].map((name, i) => ({ id: String(i), name, status: "正取", paid: 0 })),
      ...["候補甲", "候補乙"].map((name, i) => ({ id: "w" + i, name, status: "候補", groupId: "pair", groupLeader: i === 0 })),
    ],
  };
  let failRead = true;
  await page.route("**/api/meet", route => route.fulfill(failRead
    ? { status: 503, json: { error: "暫時無法讀取" } }
    : { json: { admin: true, members: {}, events: [event] } }));
  await page.goto("/meet/index.html?manage");
  await expect(page.getByRole("status")).toContainText("場次資料讀取失敗");
  failRead = false;
  await page.getByRole("button", { name: "重新讀取場次" }).click();
  await expect(page.getByText("正取 4／4 人 · 候補 2 人", { exact: false })).toBeVisible();
  await expect(page.getByRole("heading", { name: /^本場報名名單/ })).toBeVisible();
  const first = registrationRow(page, "甲");
  await expect(first).toContainText("未分桌");
  await expect(first.getByRole("button", { name: "取消報名", exact: true })).toBeHidden();
  await first.getByLabel("甲的操作", { exact: true }).press("Enter");
  await expect(first.getByRole("button", { name: "取消報名", exact: true })).toBeVisible();
  await page.getByText("行前資訊（選填）", { exact: true }).press("Enter");
  await expect(page.getByRole("textbox", { name: "集合地址", exact: true })).toBeVisible();
  await page.setViewportSize({ width: 320, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'tmp/meeting-verification/overview-' + info.project.name + '.png' });
});
