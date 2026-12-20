import { expect, test } from "@playwright/test";

test("Multi-game spotlight respects reduced motion below search, switches dimensions, applies filters, and fits desktop & mobile viewports", async ({ page }) => {
  await page.clock.install();
  await page.goto("/");

  const spotlight = page.getByRole("region", { name: "精選桌遊" });
  const search = page.getByPlaceholder("搜尋桌遊名稱（中文/英文）...");
  await expect(spotlight).toBeVisible();
  await expect(search).toBeVisible();

  // Positioned below the search control bar so search & catalog appear first (Plane #29)
  const spotlightBox = await spotlight.boundingBox();
  const searchBox = await search.boundingBox();
  expect(spotlightBox).not.toBeNull();
  expect(searchBox).not.toBeNull();
  expect(spotlightBox!.y).toBeGreaterThanOrEqual(searchBox!.y + searchBox!.height);

  // First slide (輕鬆入門) shows multiple game cards (4 matching fixture games)
  const shelf = spotlight.locator(".collection-spotlight-shelf");
  await expect(shelf.getByRole("link")).toHaveCount(4);

  // Switch via next button to BGG 高分精選 (2 games: 驗證長局, 驗證港灣)
  await spotlight.getByRole("button", { name: "下一組精選" }).click();
  await expect(spotlight.getByRole("heading", { level: 3, name: "BGG 高分精選" })).toBeVisible();
  await expect(shelf.getByRole("link")).toHaveCount(2);

  // BOARD-36: let a full rotation interval elapse without hover or focus holding the slide.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.mouse.move(0, 0);
  await spotlight.getByRole("button", { name: "下一組精選" }).blur();
  await page.clock.fastForward(6500);
  const heading = spotlight.getByRole("heading", { level: 3 });
  await expect(heading).toHaveText("BGG 高分精選");
  await spotlight.getByRole("button", { name: "下一組精選" }).click();
  await expect(heading).toHaveText("機制焦點：擲骰");
  await spotlight.getByRole("button", { name: "上一組精選" }).click();
  await expect(heading).toHaveText("BGG 高分精選");
  await spotlight.getByRole("button", { name: "上一組精選" }).blur();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.mouse.move(0, 0);
  await expect(heading).toHaveText("機制焦點：擲骰", { timeout: 8000 });

  // Switch via tab to dynamic collection mechanic facet (擲骰) and apply filter
  await spotlight.getByRole("group", { name: "切換精選" }).getByRole("button", { name: /擲骰/ }).click();
  await expect(spotlight.getByRole("heading", { level: 3, name: "機制焦點：擲骰" })).toBeVisible();
  await expect(shelf.getByRole("link")).toHaveCount(2);

  await spotlight.getByRole("button", { name: "看「擲骰」遊戲" }).click();
  await expect(page).toHaveURL(/mechanic=/);
  const grid = page.getByTestId("game-grid-section");
  await expect(grid.getByRole("heading")).toHaveCount(2);

  // Reset filters restores all 4 fixture games
  await page.getByRole("button", { name: "重設所有條件" }).click();
  await expect(grid.getByRole("heading")).toHaveCount(4);

  // No page-level horizontal overflow on desktop (1440), mobile (390), and narrow mobile (320)
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(1);
  }
});
