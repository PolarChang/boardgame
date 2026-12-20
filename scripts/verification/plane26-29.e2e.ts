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

    // BOARD-36: a local draft must never become a public search result or report source.
    await page.addInitScript(() => {
      const key = "boardgame.overseas.private.v1";
      if (localStorage.getItem(key) !== null) return;
      localStorage.setItem(key, JSON.stringify([
        { id: "note", game: "Timespan", kind: "私人筆記", body: "PRIVATE_BODY_36", url: "" },
        { id: "draft", game: "PRIVATE_GAME_36", kind: "私人筆記", body: "PRIVATE_BODY_36", url: "" },
        { id: "link", game: "Timespan", kind: "公開來源書籤", body: "", url: "https://www.youtube.com/watch?v=PRIVATE_036" },
      ]));
    });
    const preview = page.getByRole("button", { name: "預覽公開報告" });
    const search = page.getByLabel("搜尋遊戲");
    const checkPublicReport = async (game: string, seconds: number) => {
      await expect(preview).toBeVisible();
      await preview.click();
      const report = page.locator("main pre");
      await expect(report).toContainText(game);
      await expect(report).toContainText("https://www.youtube.com/watch?v=OPyea0CF4BY&t=" + seconds + "s");
      await expect(page.locator("main")).not.toContainText(/PRIVATE_(BODY_36|GAME_36|036)/);
      await expect(page.getByLabel("新增類別")).toHaveCount(0);
    };

    // Visitor direct open
    await page.goto("/deep-dive");
    await expect(page.getByRole("heading", { name: "想玩清單（Wantlist）" })).toBeVisible();
    await expect(page.getByText(/不會跨裝置同步/)).toBeVisible();
    await checkPublicReport("Timespan", 1440);
    await expect(page.getByLabel("新增類別")).toHaveCount(0);
    await expect(page.getByText("貼上 YouTube 網址整理草稿")).toHaveCount(0);
    await expect(page.getByText("本機模型與手動整理")).toHaveCount(0);
    await expect(page.locator("main")).not.toContainText("Ollama");
    await expect(page.locator("main")).not.toContainText("scripts/radar-edit.py");
    await expect(page.locator("main")).not.toContainText("Google 解析已停用");

    // Visitor reload & switch game still keeps internal tools hidden
    await page.reload();
    await expect(page.getByRole("heading", { name: "想玩清單（Wantlist）" })).toBeVisible();
    await expect(search).toBeVisible();
    await search.fill("PRIVATE_GAME_36");
    await expect(page.getByText("沒有符合的公開報告。")).toBeVisible();
    await expect(page.getByRole("button", { name: /PRIVATE_GAME_36/ })).toHaveCount(0);
    await search.fill("Dice Arcana");
    await page.getByRole("button", { name: "Dice Arcana", exact: true }).click();
    await checkPublicReport("Dice Arcana", 2697);
    await expect(page.getByText("貼上 YouTube 網址整理草稿")).toHaveCount(0);
    await expect(page.getByText("本機模型與手動整理")).toHaveCount(0);

    // Authenticated admin sees parser and local manual guide
    authenticated = true;
    await page.reload();
    await expect(page.getByText("貼上 YouTube 網址整理草稿")).toBeVisible();
    await expect(page.getByText("本機模型與手動整理")).toBeVisible();
    await expect(page.getByLabel("新增類別")).toBeVisible();
    await expect(page.getByRole("button", { name: "PRIVATE_GAME_36", exact: true })).toBeVisible();
    await expect(page.locator("main")).toContainText("PRIVATE_036");
    await page.getByRole("button", { name: "Dice Arcana", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Dice Arcana", level: 2 })).toBeVisible();

    // Logged out admin immediately loses access on reload
    authenticated = false;
    await page.reload();
    await checkPublicReport("Timespan", 1440);
    await expect(page.getByText("貼上 YouTube 網址整理草稿")).toHaveCount(0);
    await expect(page.getByText("本機模型與手動整理")).toHaveCount(0);

    expect(pageErrors).toEqual([]);
  });

  test("Plane #29: search and mobile shortcut precede first-screen spotlight, then cards; footer login remains", async ({ page }, info) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/");

    // Admin login is in footer, NOT in header
    await expect(page.locator("header").getByRole("button", { name: "管理員登入", exact: true })).toHaveCount(0);
    const footerAdminBtn = page.locator("footer").getByRole("button", { name: "管理員登入", exact: true });
    await expect(footerAdminBtn).toBeVisible();

    // BOARD-36 TC1: the shortcut, not the first card, must fit above the fold on mobile.
    const checkLayout = async () => {
      const search = page.getByPlaceholder("搜尋桌遊名稱（中文/英文）...");
      const spotlight = page.getByRole("region", { name: "精選桌遊" });
      const grid = page.getByTestId("game-grid-section").first();
      await expect(search).toBeEnabled();
      await expect(spotlight).toBeVisible();
      await expect(grid).toBeVisible();
      const viewport = await page.evaluate(() => ({
        width: innerWidth, height: innerHeight, top: scrollY, contentWidth: document.documentElement.scrollWidth,
      }));
      expect(viewport.top).toBe(0);
      expect(viewport.contentWidth).toBeLessThanOrEqual(viewport.width);
      const input = (await search.boundingBox())!;
      const wall = (await spotlight.boundingBox())!;
      const cards = (await grid.boundingBox())!;
      expect(input.y).toBeGreaterThanOrEqual(0);
      expect(input.y + input.height).toBeLessThanOrEqual(viewport.height);
      expect(wall.y).toBeGreaterThanOrEqual(input.y + input.height);
      expect(wall.y + wall.height).toBeLessThanOrEqual(viewport.height);
      expect(cards.y).toBeGreaterThanOrEqual(wall.y + wall.height);
      if (info.project.name === "mobile") {
        const shortcut = page.getByRole("button", { name: /跳到桌遊清單/ });
        await expect(shortcut).toBeInViewport();
        const link = (await shortcut.boundingBox())!;
        expect(link.y).toBeGreaterThanOrEqual(input.y + input.height);
        expect(link.y + link.height).toBeLessThanOrEqual(wall.y);
      }
    };
    await checkLayout();
    if (info.project.name === "mobile") {
      await page.setViewportSize({ width: 360, height: 740 });
      await checkLayout();
    }

    // Footer admin button opens login dialog cleanly
    await footerAdminBtn.click();
    await expect(page.getByRole("dialog", { name: "管理員登入" })).toBeVisible();
    await page.getByRole("button", { name: "取消" }).click();

    expect(pageErrors).toEqual([]);
  });
});
