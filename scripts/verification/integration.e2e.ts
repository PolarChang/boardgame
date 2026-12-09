import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

const front = "http://127.0.0.1:3027";
const back = "http://127.0.0.1:8027";
const game = "knowledge-integration";
const base = `/api/rules/knowledge/games/${game}/editorial`;
async function login(page: Page) {
  await page.getByLabel("管理登入密碼", {exact:true}).fill("integration-only");
  await page.getByRole("button", {name:"登入",exact:true}).click();
  await expect(page.getByText("管理員已登入",{exact:true})).toBeVisible();
}

test.beforeEach(async ({context}, info) => {
  await info.attach("tested-version-and-isolated-database", {body:await readFile("tmp/verification/integration/version.json"),contentType:"application/json"});
  // No response mocking. Block external browser traffic only.
  await context.route("**/*", route => new URL(route.request().url()).origin === front ? route.continue() : route.abort("blockedbyclient"));
});

test("F05 real sessions protect private source images and revoke access on logout", async ({page,context,playwright},info) => {
  const metadata = JSON.parse(await readFile("tmp/verification/integration/version.json","utf8"));
  const imported = `${base}/imports/${metadata.fixture.import_id}`;
  const privateImage = `${imported}/pages/1/image?digest=`;
  await test.step("Anonymous direct writes and private reads are rejected", async () => {
    expect((await context.request.post(base + "/drafts",{data:{text:metadata.fixture.text}})).status()).toBe(401);
    expect((await context.request.get(imported + "/locations")).status(), "F05_ANONYMOUS_SOURCE: private locations must reject anonymous access").toBe(401);
  });
  await test.step("Collection login issues a revocable cookie without persisting the password", async () => {
    const session = "/api/collection/session";
    const fixturePassword = "integration-only";
    const unauthorized = await context.request.post("/api/players", { headers: { Origin: front }, data: {} });
    expect(unauthorized.status()).toBe(401);
    await page.goto("/");
    await page.evaluate(() => localStorage.setItem("boardgame_auth_token", '{"password":"legacy-test"}'));
    await page.reload();
    await page.getByRole("button", { name: "管理員登入", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "管理員登入" });
    await dialog.getByLabel("管理員密碼").fill("wrong");
    await dialog.getByRole("button", { name: "登入", exact: true }).click();
    await expect(dialog.getByRole("alert")).toContainText("管理密碼不正確");
    await dialog.getByLabel("管理員密碼").fill(fixturePassword);
    await dialog.getByRole("button", { name: "登入", exact: true }).click();
    const lock = page.getByRole("button", { name: "鎖定", exact: true });
    await expect(lock).toBeVisible();
    const saved = (await context.cookies()).find(cookie => cookie.name === "boardgame-collection-session")!;
    expect(saved).toMatchObject({ httpOnly: true, sameSite: "Lax" });
    expect(saved.value).toMatch(/^csession\.[a-f0-9]{64}$/);
    const remaining = saved.expires - Date.now() / 1000;
    expect(remaining).toBeGreaterThan(30 * 24 * 60 * 60 - 60);
    expect(remaining).toBeLessThanOrEqual(30 * 24 * 60 * 60);
    expect(await page.evaluate(() => ({
      legacy: localStorage.getItem("boardgame_auth_token"),
      readableCookie: document.cookie.includes("boardgame-collection-session"),
    }))).toEqual({ legacy: null, readableCookie: false });
    await page.reload();
    await expect(lock).toBeVisible();
    // A malformed same-origin write reaches input validation only with an authorized session.
    expect((await context.request.post("/api/players", { headers: { Origin: front }, data: {} })).status()).toBe(400);
    expect((await context.request.post("/api/players", { headers: { Origin: "https://example.invalid" }, data: {} })).status()).toBe(401);
    expect((await context.request.delete(session, { headers: { Origin: "https://example.invalid" } })).status()).toBe(403);
    await page.goto(`/knowledge/${game}/manage`);
    await expect(page.getByText("管理員已登入", { exact: true })).toBeVisible();
    expect((await context.request.get(imported + "/locations")).status()).toBe(200);
    await page.goto("/");
    await lock.click();
    await expect(page.getByRole("button", { name: "管理員登入", exact: true })).toBeVisible();
    const old = await playwright.request.newContext({
      baseURL: front, extraHTTPHeaders: { Cookie: `${saved.name}=${saved.value}`, Origin: front },
    });
    try {
      expect(await (await old.get(session)).json()).toEqual({ authenticated: false });
      expect((await old.post("/api/players", { data: {} })).status()).toBe(401);
      expect((await old.delete("/api/plays?id=example")).status()).toBe(401);
      expect((await old.get(imported + "/locations")).status()).toBe(401);
    } finally { await old.dispose(); }
  });
  await page.goto(`/knowledge/${game}/manage`);
  await page.getByLabel("管理登入密碼",{exact:true}).fill("incorrect-test-password");
  await page.getByRole("button",{name:"登入",exact:true}).click();
  await expect(page.getByRole("region",{name:"管理登入"}).getByRole("alert")).toBeVisible();
  await login(page);
  const locationsResponse = await context.request.get(imported + "/locations");
  expect(locationsResponse.status()).toBe(200);
  const locations = await locationsResponse.json();
  const image = await context.request.get(privateImage + locations.digest);
  expect(image.status()).toBe(200);
  expect(image.headers()["content-type"]).toBe("image/png");
  expect(image.headers()["cache-control"]).toBe("private, no-store");
  expect((await image.body()).subarray(1,4).toString()).toBe("PNG");
  expect((await context.request.get(privateImage + "0".repeat(64))).status()).toBe(409);
  expect((await context.request.get((privateImage + locations.digest).replace(`/games/${game}/`,"/games/knowledge-integration-other/"))).status()).toBe(404);
  const cookies = await context.cookies();
  await page.getByRole("button",{name:"登出管理存取",exact:true}).click();
  await expect(page.getByLabel("管理登入密碼",{exact:true})).toBeVisible();
  expect((await context.request.get(privateImage + locations.digest)).status()).toBe(401);
  const replay = await playwright.request.newContext({baseURL:front,extraHTTPHeaders:{Cookie:cookies.map(cookie => `${cookie.name}=${cookie.value}`).join("; ")}});
  try { expect((await replay.get(privateImage + locations.digest)).status()).toBe(401); }
  finally { await replay.dispose(); }
  await info.attach("logged-out",{body:await page.screenshot({fullPage:true}),contentType:"image/png"});
});

test("F05 real browser edits, saves and publishes; fresh reader and SQLite readback agree", async ({page,browser,context,playwright},info) => {
  const beforeResponse = await context.request.get(base + "?public=1");
  expect(beforeResponse.status()).toBe(200);
  const before = await beforeResponse.json();
  const title = `支付資源（${info.project.name}整合校驗）`;
  await page.goto(`/knowledge/${game}/manage?step=import`);
  await login(page);
  await page.getByRole("button",{name:"以正式版建立校對稿",exact:true}).click();
  await page.getByRole("button",{name:"備份目前稿並套用匯入",exact:true}).click();
  await page.getByRole("button",{name:"匯入與備份",exact:true}).click();
  const manuscript = page.getByRole("textbox",{name:"整理稿文字",exact:true});
  const originalText = await manuscript.inputValue();
  expect(originalText).toMatch(/標題：支付資源/);
  await manuscript.fill(originalText.replace(/標題：支付資源[^\n]*/,`標題：${title}`));
  await page.getByRole("button",{name:"預覽",exact:true}).click();
  await expect(page.getByRole("button",{name:new RegExp(title.replace(/[（）]/g,"."))})).toBeVisible();
  await page.getByRole("button",{name:"前往發布",exact:true}).click();
  const publish = page.getByRole("button",{name:"發布已確認版本",exact:true});
  await expect(publish).toBeDisabled();
  await page.getByText("只儲存草稿",{exact:true}).click();
  const saveResponsePromise = page.waitForResponse(response => response.url().endsWith(base + "/drafts") && response.request().method() === "POST");
  await page.getByRole("button",{name:"儲存伺服器草稿",exact:true}).click();
  const savedResponse = await saveResponsePromise;
  expect(savedResponse.status()).toBe(200);
  const saved = await savedResponse.json();
  await expect(page.getByText("草稿已儲存到伺服器，尚未發布。",{exact:true})).toBeVisible();
  expect((await (await context.request.get(base + "?public=1")).json()).version).toBe(before.version);
  // A private draft has no public pending representation until explicitly submitted.
  expect((await context.request.get(base + `/pending?public=1&identifier=${saved.version}`)).status()).toBe(404);
  await page.getByRole("button", {name:"送審並顯示待審規則",exact:true}).click();
  await expect(page.getByText("已送審，玩家可勾選查看此待審版本。", {exact:true})).toBeVisible();
  const pending = await context.request.get(base + `/pending?public=1&identifier=${saved.version}`);
  expect(pending.status()).toBe(200);
  expect((await pending.json()).document.blocks.find((block:{id:string}) => block.id === "R1").fields.標題).toBe(title);
  const pendingReader = await browser.newContext();
  await pendingReader.route("**/*",route => new URL(route.request().url()).origin === front ? route.continue() : route.abort("blockedbyclient"));
  try {
    const reader = await pendingReader.newPage();
    await reader.goto(`${front}/knowledge/${game}/reader?block=R1`);
    const checkbox = reader.getByRole("checkbox", {name:"查看待審規則",exact:true});
    await expect(checkbox).not.toBeChecked();
    await expect(reader.getByRole("heading", {name:before.document.blocks.find((block:{id:string}) => block.id === "R1").fields.標題,exact:true})).toBeVisible();
    await checkbox.check();
    await expect(reader.getByRole("heading", {name:title,exact:true})).toBeVisible();
    await expect(reader.getByText("待審", {exact:true})).toBeVisible();
    await reader.reload();
    await expect(reader.getByRole("heading", {name:title,exact:true})).toBeVisible();
    await reader.getByRole("checkbox", {name:"查看待審規則",exact:true}).uncheck();
    await expect(reader.getByText("正式版", {exact:true})).toBeVisible();
    const otherBase = base.replace(game, "knowledge-integration-other");
    const other = await context.request.post(otherBase + "/drafts", {headers:{Origin:front},data:{text:originalText,base_version:""}});
    expect(other.status()).toBe(200);
    const otherVersion = (await other.json()).version;
    expect((await context.request.post(otherBase + "/submit", {headers:{Origin:front},data:{version:otherVersion}})).status()).toBe(200);
    await reader.goto(`${front}/knowledge/knowledge-integration-other/reader`);
    await expect(reader.getByText("尚無正式版", {exact:true})).toBeVisible();
    await expect(reader.getByText("待審", {exact:true})).toBeVisible();
    await expect(reader.getByRole("heading", {name:"大致流程",exact:true})).toBeVisible();
    await info.attach("pending-without-formal", {body:await reader.screenshot({fullPage:true}),contentType:"image/png"});
  } finally { await pendingReader.close(); }
  const early = await context.request.post(`${back}/api/knowledge/games/${game}/editorial/publish`, {headers:{"X-Knowledge-Admin":"integration-only"},data:{version:saved.version,expected_version:before.version,confirmed:true}});
  expect(early.status()).toBe(422);
  const chapterButtons = page.getByRole("region", {name:"逐章審核"}).getByRole("button").filter({hasText:"待審"});
  await expect(chapterButtons.first()).toBeVisible();
  const chapterCount = await chapterButtons.count();
  for (let index = 0; index < chapterCount; index++) {
    await chapterButtons.first().click();
    await expect(page.getByRole("complementary", {name:"原規則對照"})).toBeVisible();
    if (index === 0) {
      await expect(page.getByRole("complementary", {name:"原規則對照"}).getByRole("blockquote").first()).toContainText("Pay two resources");
      await info.attach("chapter-source-comparison", {body:await page.screenshot({fullPage:true}),contentType:"image/png"});
    }
    const response = page.waitForResponse(item => item.url().endsWith(base + "/review") && item.request().method() === "POST");
    await page.getByRole("button", {name:"確認本章通過",exact:true}).click();
    expect((await response).status()).toBe(200);
    await expect(page.getByRole("button", {name:"確認本章通過",exact:true})).toBeEnabled();
    await expect(chapterButtons).toHaveCount(chapterCount - index - 1);
  }
  // Read saved approvals from the real backend after the browser writes.
  const review = await (await context.request.get(base + `/review/${saved.version}`)).json();
  expect(review.chapters.length).toBeGreaterThan(1);
  expect(review.chapters.every((chapter:{approved:number}) => chapter.approved === 1)).toBe(true);
  await page.getByRole("checkbox",{name:"我已逐項核對原文、中文、數字、條件及例外，並確認以上差異可發布。",exact:true}).check();
  const publishResponsePromise = page.waitForResponse(response => response.url().endsWith(base + "/publish") && response.request().method() === "POST");
  await publish.click();
  expect((await publishResponsePromise).status()).toBe(200);
  await expect(page.getByText("正式版本已更新，讀者現在可查詢此版本。",{exact:true})).toBeVisible();
  const fresh = await browser.newContext();
  await fresh.route("**/*",route => new URL(route.request().url()).origin === front ? route.continue() : route.abort("blockedbyclient"));
  try {
    const reader = await fresh.newPage();
    await reader.goto(`${front}/knowledge/${game}/reader?block=R1`);
    await expect(reader.getByRole("heading",{name:title,exact:true}), "F05_PUBLISHED_READER: a fresh reader must see the saved published revision").toBeVisible();
    await reader.reload();
    await expect(reader.getByRole("heading",{name:title,exact:true})).toBeVisible();
    await info.attach("fresh-reader-after-reload",{body:await reader.screenshot({fullPage:true}),contentType:"image/png"});
  } finally { await fresh.close(); }
  const direct = await playwright.request.newContext({baseURL:back});
  try {
    const directResponse = await direct.get(`/api/knowledge/games/${game}/editorial?public=1`);
    expect(directResponse.status()).toBe(200);
    const stored = await directResponse.json();
    expect(stored.version).toBe(saved.version);
    expect(stored.document.blocks.find((block:{id:string}) => block.id === "R1").fields.標題).toBe(title);
    await info.attach("direct-backend-readback",{body:JSON.stringify(stored),contentType:"application/json"});
  } finally { await direct.dispose(); }
  const body = {version:saved.version,expected_version:before.version,confirmed:true};
  // Cookie-authenticated writes without the browser's same-origin header must be rejected.
  expect((await context.request.post(base + "/publish",{data:body})).status()).toBe(403);
  const conflict = await context.request.post(base + "/publish",{headers:{Origin:front},data:body});
  expect(conflict.status()).toBe(409);

  await test.step("Restore the former publication and verify it as an anonymous reader", async () => {
    const originalRule = before.document.blocks.find((block:{id:string}) => block.id === "R1");
    await page.getByRole("button", { name: "讀取版本紀錄", exact: true }).click();
    const older = page.getByRole("listitem").filter({ hasText: before.version.slice(0, 10) });
    await older.getByRole("button", { name: "預覽此版本", exact: true }).click();
    await expect(page.getByRole("button", { name: /規則 · R1/ }).filter({ hasText: originalRule.fields.標題 })).toBeVisible();
    await page.getByRole("button", { name: "前往發布", exact: true }).click();
    const restore = page.getByRole("button", { name: "確認還原此版本", exact: true });
    await expect(restore).toBeDisabled();
    expect((await (await context.request.get(base + "?public=1")).json()).version).toBe(saved.version);
    await page.getByRole("checkbox", { name: /我已逐項核對原文/ }).check();
    const restoredResponse = page.waitForResponse(response => response.url().endsWith(base + "/publish") && response.request().method() === "POST");
    await restore.click();
    expect((await restoredResponse).status()).toBe(200);

    const anonymous = await browser.newContext({ viewport: info.project.use.viewport });
    await anonymous.route("**/*", route => new URL(route.request().url()).origin === front ? route.continue() : route.abort("blockedbyclient"));
    try {
      const reader = await anonymous.newPage();
      await reader.goto(`${front}/knowledge/${game}/reader?block=R1`);
      await expect(reader.getByRole("heading", { name: originalRule.fields.標題, exact: true })).toBeVisible();
      await reader.reload();
      await expect(reader.getByRole("heading", { name: originalRule.fields.標題, exact: true })).toBeVisible();
      const published = await (await anonymous.request.get(`${front}${base}?public=1`)).json();
      expect(published.version).toBe(before.version);
      expect(published.document.blocks.find((block:{id:string}) => block.id === "R1")).toEqual(originalRule);
      await info.attach("restored-reader", { body: await reader.screenshot(), contentType: "image/png" });
    } finally {
      await anonymous.close();
    }
  });
});
