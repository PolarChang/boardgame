import { test, expect } from "@playwright/test";

test("BOARD-36 R1 search, carousel and cards keep their order and respect motion preferences", async ({ page }) => {
  await page.goto("/");
  const wall = page.getByRole("region", { name: "精選桌遊" });
  const title = wall.getByRole("heading", { level: 3 });
  const search = page.getByPlaceholder("搜尋桌遊名稱（中文/英文）...");
  const cards = page.getByTestId("game-grid-section").first();
  await expect(search).toBeEnabled();
  await expect(wall).toBeInViewport();
  const box = (await wall.boundingBox())!;
  const input = (await search.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(input.y + input.height);
  expect(box.y + box.height).toBeLessThanOrEqual((await cards.boundingBox())!.y);
  if (page.viewportSize()!.width === 1440) expect(box.y + box.height).toBeLessThanOrEqual(900);
  if (page.viewportSize()!.width < 768) {
    await expect(page.getByText("跳到桌遊清單 ↓")).toBeInViewport();
    for (const width of [390, 360]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 740 });
      const compact = (await wall.boundingBox())!;
      expect(compact.y + compact.height).toBeLessThanOrEqual(page.viewportSize()!.height);
      const shortcut = page.getByText("跳到桌遊清單 ↓");
      await shortcut.click();
      const heading = page.getByRole("heading", { name: /桌遊清單/ });
      await expect(heading).toBeFocused();
      await expect(heading).toBeInViewport();
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      await wall.getByText("收合", { exact: true }).click();
      await expect(title).toBeHidden();
      await wall.getByText("展開", { exact: true }).click();
      await expect(title).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  }
  await page.mouse.move(0, 0);
  const initial = await title.innerText();
  await expect(title).not.toHaveText(initial, { timeout: 9500 });
  await wall.getByText("暫停輪播").click();
  await page.mouse.move(0, 0);
  const held = await title.innerText();
  await page.clock.install();
  await page.clock.fastForward(6500);
  await expect(title).toHaveText(held);
  await wall.getByText("播放輪播").click();
  await page.mouse.move(0, 0);
  await expect(title).not.toHaveText(held, { timeout: 9500 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(wall.getByText("手動輪播")).toBeVisible();
  const stopped = await title.innerText();
  await page.clock.fastForward(6500);
  await expect(title).toHaveText(stopped);
  await wall.getByLabel("下一組精選").click();
  await expect(title).not.toHaveText(stopped);
  await wall.getByLabel("上一組精選").click();
  await expect(title).toHaveText(stopped);
  await wall.getByRole("group", { name: "切換精選" }).getByRole("button", { name: /擲骰/ }).click();
  await wall.getByRole("button", { name: "看「擲骰」遊戲" }).click();
  await expect(page).toHaveURL(/mechanic=/);
});

test("BOARD-36 F12 guest report sources, download, no private storage and radar referral", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("boardgame.overseas.private.v1",
    JSON.stringify([{ id: "1", game: "PRIVATE36", body: "SECRET36", kind: "私人筆記", url: "" }])));
  await page.goto("/deep-dive");
  await page.reload();
  const search = page.getByLabel("搜尋遊戲");
  for (const [game, time] of [["Timespan", "1440"], ["Dice Arcana", "2697"]]) {
    await search.fill(game);
    await page.getByRole("button", { name: game, exact: true }).click();
    await expect(page.getByRole("heading", { name: game, exact: true })).toBeVisible();
    const index = page.locator("details").filter({ hasText: "來源索引" });
    if (!(await index.locator("a").first().isVisible())) await index.locator("summary").click();
    await expect(index.locator("a").first()).toHaveAttribute("href", "https://www.youtube.com/watch?v=OPyea0CF4BY&t=" + time + "s");
    await page.getByText("預覽公開報告").click();
    await expect(page.locator("pre")).toContainText(game);
    const download = page.waitForEvent("download");
    await page.getByText("下載公開報告").click();
    expect((await download).suggestedFilename()).toBe(game + "-公開報告.txt");
    await expect(page.locator("main")).not.toContainText(/PRIVATE36|SECRET36|本機模型|Ollama|新增類別|整理草稿/);
  }
  await search.fill("PRIVATE36");
  await expect(page.getByText("沒有符合的公開報告。")).toBeVisible();
  await page.getByRole("link", { name: "海外桌遊雷達", exact: true }).click();
  await page.getByRole("link", { name: "深挖這款 · Timespan" }).click();
  await expect(page.getByText("已帶入展後影片與此遊戲的時間點。")).toBeVisible();
});

test("BOARD-36 F18 seven destinations and shared login dialog", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "主要導覽" }).getByRole("link")).toHaveCount(7);
  const menu = page.getByRole("button", { name: /更多/ });
  const dialog = page.getByRole("dialog", { name: "管理員登入" });
  if (page.viewportSize()!.width < 768) {
    await expect(menu).toBeInViewport();
    await menu.click();
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.locator("#collection-more").getByRole("button", { name: "管理員登入" }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByText("取消").click();
  } else await expect(menu).toBeHidden();
  await page.locator("footer").getByRole("button", { name: "管理員登入", exact: true }).click();
  await expect(dialog).toBeVisible();
});
