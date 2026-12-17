import { expect, test } from "@playwright/test";

test("公開分享資源、OG 尺寸與 8 頁標題", async ({ page, request }) => {
  for (const path of ["/favicon.ico", "/icon.svg", "/manifest.webmanifest", "/opengraph-image"]) {
    expect((await request.head(path)).status(), path).toBe(200);
  }
  const og = await request.get("/opengraph-image");
  expect(og.headers()["content-type"]).toContain("image/png");
  const png = await og.body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);

  for (const [path, title] of [
    ["/", "桌遊拾間 · 找到下一場好遊戲"],
    ["/knowledge", "規則庫｜桌遊拾間"],
    ["/dashboard", "遊玩紀錄｜桌遊拾間"],
    ["/picks", "精選推薦｜桌遊拾間"],
    ["/radar", "海外雷達｜桌遊拾間"],
    ["/deep-dive", "遊戲深挖｜桌遊拾間"],
    ["/search", "搜尋｜桌遊拾間"],
    ["/knowledge/harbor/reader", "驗證港灣 規則｜桌遊拾間"],
  ]) {
    await page.goto(path);
    await expect(page).toHaveTitle(title);
  }
});

test("抽選有明示目前範圍並能開啟同一款遊戲；不合人數的最佳人數留在資料不足", async ({ page }) => {
  await page.goto("/?players=2&minutes=30&best=1");
  const uncertain = page.getByRole("heading", { name: "資料不足，可能符合" }).locator("..");
  await expect(uncertain).toContainText("驗證對決");
  await expect(uncertain).not.toContainText("★");
  await page.getByRole("button", { name: "幫我選一款" }).click();
  const pick = page.getByRole("dialog", { name: "驗證對決" });
  await expect(pick).toContainText("2 人・30 分鐘內");
  await expect(pick.getByRole("button", { name: /換一個/ })).toBeVisible();
  await expect(pick.getByRole("button", { name: "關閉" })).toBeVisible();
  await pick.getByRole("link", { name: "看這款" }).click();
  await expect(page).toHaveURL(/\/games\/duel\?players=2&minutes=30&best=1$/);
  await expect(page.getByRole("heading", { name: "驗證對決" })).toBeVisible();
  await page.goto("/?players=1&best=1");
  await expect(page.getByText("沒有符合篩選條件的遊戲。")).toBeVisible();
  await page.goto("/");
  await page.getByRole("button", { name: "幫我選一款" }).click();
  await expect(page.getByRole("dialog")).toContainText("全收藏隨機");
});
