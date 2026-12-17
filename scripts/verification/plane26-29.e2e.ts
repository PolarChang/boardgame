import { expect, test } from "@playwright/test";

test.describe("Plane #26-#29: best-players guard, deep-dive admin gating, display formatting, and homepage layout", () => {
  test("Plane #26 & #28: out-of-range bestPlayers never shows star badge across card/grid/list; detail complexity uses 1 decimal", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/");

    // In fixture data: "驗證對決" is 2-2 players with out-of-range bestPlayers="4"; "驗證港灣" is 2-4 players with valid bestPlayers="4".
    for (const modeLabel of ["卡片檢視", "網格檢視", "清單檢視"]) {
      const modeBtn = page.getByRole("button", { name: modeLabel });
      if (await modeBtn.count()) {
        await modeBtn.click();
      }
      const grid = page.getByTestId("game-grid-section");
      const duelCard = grid.locator("article, a").filter({ hasText: "驗證對決" }).first();
      const harborCard = grid.locator("article, a").filter({ hasText: "驗證港灣" }).first();
      await expect(duelCard).toBeVisible();
      await expect(duelCard).toContainText("2–2 人");
      await expect(duelCard).not.toContainText("★");
      await expect(harborCard).toContainText("★");
    }

    // Detail page formats complexity to 1 decimal place (2.0 instead of raw integer/long decimal)
    await page.goto("/games/harbor");
    await expect(page.locator("dl")).toContainText("2.0");
    await expect(page.locator("dl")).not.toContainText("NaN");

    expect(pageErrors).toEqual([]);
  });

  test("Plane #27: /deep-dive hides internal parser & script docs from visitors, shows them to authenticated admins, and hides on logout", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    let authenticated = false;
    await page.route("**/api/collection/session", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ authenticated }),
      });
    });

    // Visitor direct open
    await page.goto("/deep-dive");
    await expect(page.getByRole("heading", { name: "想玩清單（Wantlist）" })).toBeVisible();
    await expect(page.getByText(/不會跨裝置同步/)).toBeVisible();
    await expect(page.getByRole("button", { name: "預覽公開報告" })).toHaveCount(0);
    await expect(page.getByLabel("新增類別")).toHaveCount(0);
    await expect(page.getByText("貼上 YouTube 網址整理草稿")).toHaveCount(0);
    await expect(page.getByText("本機模型與手動整理")).toHaveCount(0);
    await expect(page.locator("main")).not.toContainText("Ollama");
    await expect(page.locator("main")).not.toContainText("scripts/radar-edit.py");
    await expect(page.locator("main")).not.toContainText("Google 解析已停用");

    // Visitor reload & switch game still keeps internal tools hidden
    await page.reload();
    await expect(page.getByRole("heading", { name: "想玩清單（Wantlist）" })).toBeVisible();
    await expect(page.getByLabel("搜尋遊戲")).toHaveCount(0);
    await expect(page.getByText("貼上 YouTube 網址整理草稿")).toHaveCount(0);
    await expect(page.getByText("本機模型與手動整理")).toHaveCount(0);

    // Authenticated admin sees parser and local manual guide
    authenticated = true;
    await page.reload();
    await expect(page.getByText("貼上 YouTube 網址整理草稿")).toBeVisible();
    await expect(page.getByText("本機模型與手動整理")).toBeVisible();
    await expect(page.getByLabel("新增類別")).toBeVisible();
    await page.getByRole("button", { name: "Dice Arcana", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Dice Arcana", level: 2 })).toBeVisible();

    // Logged out admin immediately loses access on reload
    authenticated = false;
    await page.reload();
    await expect(page.getByText("貼上 YouTube 網址整理草稿")).toHaveCount(0);
    await expect(page.getByText("本機模型與手動整理")).toHaveCount(0);

    expect(pageErrors).toEqual([]);
  });

  test("Plane #29: homepage prioritizes search & catalog above the fold, moves spotlight below grid, and demotes admin login to footer", async ({ page }, info) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/");

    // Admin login is in footer, NOT in header
    await expect(page.locator("header").getByRole("button", { name: "管理員登入", exact: true })).toHaveCount(0);
    const footerAdminBtn = page.locator("footer").getByRole("button", { name: "管理員登入", exact: true });
    await expect(footerAdminBtn).toBeVisible();

    // Search box is completely visible above the fold without scrolling
    const metrics = await page.evaluate(() => {
      const search = document.querySelector('input[type="search"], input[placeholder*="搜尋"]');
      const grid = document.querySelector('[data-testid="game-grid-section"]');
      const spotlight = document.querySelector('[aria-label="精選桌遊"]');
      return {
        vh: window.innerHeight,
        vw: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        searchBottom: search ? search.getBoundingClientRect().bottom : 99999,
        gridTop: grid ? grid.getBoundingClientRect().top : 99999,
        spotlightTop: spotlight ? spotlight.getBoundingClientRect().top : -1,
      };
    });

    expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.vw);
    expect(metrics.searchBottom).toBeLessThanOrEqual(metrics.vh);
    expect(metrics.gridTop).toBeLessThan(metrics.vh);
    expect(metrics.spotlightTop).toBeGreaterThan(metrics.gridTop);

    // Extra mobile 360x740 check on mobile project
    if (info.project.name === "mobile") {
      await page.setViewportSize({ width: 360, height: 740 });
      const smallMetrics = await page.evaluate(() => {
        const search = document.querySelector('input[type="search"], input[placeholder*="搜尋"]');
        const grid = document.querySelector('[data-testid="game-grid-section"]');
        return {
          vh: window.innerHeight,
          vw: window.innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
          searchBottom: search ? search.getBoundingClientRect().bottom : 99999,
          gridTop: grid ? grid.getBoundingClientRect().top : 99999,
        };
      });
      expect(smallMetrics.scrollWidth).toBeLessThanOrEqual(smallMetrics.vw);
      expect(smallMetrics.searchBottom).toBeLessThanOrEqual(smallMetrics.vh);
      expect(smallMetrics.gridTop).toBeLessThan(smallMetrics.vh);
    }

    // Footer admin button opens login dialog cleanly
    await footerAdminBtn.click();
    await expect(page.getByRole("dialog", { name: "管理員登入" })).toBeVisible();
    await page.getByRole("button", { name: "取消" }).click();

    expect(pageErrors).toEqual([]);
  });
});
