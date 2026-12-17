import { test, expect } from "@playwright/test";

test.use({ launchOptions: process.env.RADAR_CHROMIUM ? { executablePath: process.env.RADAR_CHROMIUM } : {} });
test("從主導覽走完雷達、深挖、去重與私人資料隔離", async ({page}, info) => {
  await page.route("**/api/collection/session", route => route.fulfill({ json: { authenticated: true } }));
  await page.goto("/");
  await page.getByRole("link", {name:"海外雷達"}).click();
  await expect(page.getByRole("heading", {name:"60 秒快讀"})).toBeVisible();
  await page.screenshot({path:info.outputPath("radar.png")});
  await page.getByRole("link", {name:"深挖這款 · Timespan"}).click();
  await expect(page.getByText("已帶入展後影片與此遊戲的時間點。")).toBeVisible();
  const url = page.getByLabel("BGG 或影片網址");
  const save = page.getByRole("button", {name:"儲存", exact:true});
  await url.fill("https://youtu.be/UDH-JQwC8wM?t=111");
  await save.click();
  await expect(page.getByRole("status")).toContainText("追加時間點");
  await url.fill("https://www.youtube.com/watch?v=UDH-JQwC8wM&t=111s");
  await save.click();
  await expect(page.getByRole("status")).toContainText("已有相同來源");
  await page.getByLabel("新增類別").selectOption("LINE 摘要");
  const sentinel = "只留本機的驗證字串";
  const requests:string[] = [];
  page.on("request", r => requests.push(r.url()+(r.postData() || "")));
  await page.getByLabel("LINE 摘要內容").fill(sentinel);
  await save.click();
  await page.reload();
  await page.getByText("LINE 摘要 · 使用者筆記").click();
  await expect(page.getByText(sentinel)).toBeVisible();
  await page.getByRole("button", {name:"預覽公開報告"}).click();
  await expect(page.locator("pre")).not.toContainText(sentinel);
  await expect(page.locator("pre")).toContainText("t=111s");
  expect(requests.join(" ")).not.toContain(sentinel);
  await expect(page.getByText("本機模型與手動整理")).toBeVisible();
  await expect(page.getByText("貼上 YouTube 網址整理草稿")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("button", {name:"刪除此筆"}).click();
  await page.reload();
  const fromRadar = page.getByText("已帶入展後影片與此遊戲的時間點。");
  await expect(fromRadar).toBeVisible();
  // A retained bookmark proves local storage was read before checking absence.
  await expect(page.getByText("公開來源書籤 · https://www.youtube.com/watch?v=UDH-JQwC8wM&t=111s", { exact: true })).toBeVisible();
  await expect(page.getByText("LINE 摘要 · 使用者筆記")).toHaveCount(0);
  await page.getByRole("link", {name:"遊戲深挖", exact:true}).click();

  // Both workspaces have the same controls. Wait for the new one to replace the old one.
  await expect(page).toHaveURL("/deep-dive");
  await expect(fromRadar).toHaveCount(0);
  const search = page.getByLabel("搜尋遊戲");
  await search.fill("dice");
  await expect(search).toHaveValue("dice");
  await expect(page.getByRole("button", { name: "Timespan", exact: true })).toHaveCount(0);
  const dice = page.getByRole("button", { name: "Dice Arcana", exact: true });
  await dice.click();
  await expect(dice).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "Dice Arcana", exact: true, level: 2 })).toBeVisible();
});
