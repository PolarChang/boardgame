import { test, expect } from "@playwright/test";

test("guest picker uses current results and is disabled for an empty search", async ({ page }) => {
  await page.goto("/");
  const search = page.getByPlaceholder("搜尋桌遊名稱（中文/英文）...");
  const pick = page.getByRole("button", { name: "幫我選一款", exact: true });
  await search.fill("港灣");
  await expect(page.getByTestId("game-grid-section").getByRole("heading")).toHaveText(["驗證港灣"]);
  await pick.click();
  const close = page.getByRole("button", { name: "關閉", exact: true });
  const result = close.locator("../..").getByRole("heading", { name: "驗證港灣", exact: true });
  await expect(result).toBeVisible();
  await page.getByRole("button", { name: /換一個/ }).click();
  await expect(result).toBeVisible();
  await close.click();
  await expect(result).toHaveCount(0);
  await search.fill("不存在的遊戲");
  await expect(pick).toBeDisabled();
});

test("local play retains a photo and multiple scores after reload and can be deleted", async ({ page }) => {
  await page.route("**/api/collection/session", route => route.fulfill({ json: { authenticated: true } }));
  const syncRequests: string[] = [];
  await page.route("**/api/players/batch", route => {
    syncRequests.push(route.request().method());
    return route.fulfill({ json: { created: [], total: 0 } });
  });
  await page.route("**/api/dashboard/plays", route => route.fulfill({ json: [] }));
  await page.route("**/api/players", route => route.fulfill({ json: [] }));
  await page.route("**/api/games", route => route.fulfill({
    json: [{ pageId: "fixture-game", name: "隔離計分遊戲", scoreFields: ["保育分", "吸引力"] }],
  }));
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "新增遊玩紀錄", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "同步新玩家到 Notion" })).not.toBeChecked();
  await page.getByRole("textbox", { name: "遊戲名稱" }).fill("隔離計分");
  await page.getByText("隔離計分遊戲", { exact: true }).click();
  await page.getByRole("textbox", { name: "玩家 1 名稱" }).fill("隔離玩家");
  await page.getByRole("spinbutton", { name: "玩家 1 保育分" }).fill("27");
  await page.getByRole("spinbutton", { name: "玩家 1 吸引力" }).fill("52");
  await page.getByLabel("下次開桌要提醒什麼？（選填）").fill("先確認補牌時點");
  const image = page.locator('input[type="file"]');
  const oversize = page.waitForEvent("dialog").then(async dialog => { const message = dialog.message(); await dialog.accept(); return message; });
  await image.setInputFiles({ name: "too-big.png", mimeType: "image/png", buffer: Buffer.alloc(5 * 1024 * 1024 + 1) });
  expect(await oversize).toContain("5MB");
  const pixel = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aJ1sAAAAASUVORK5CYII=";
  await image.setInputFiles({ name: "board.png", mimeType: "image/png", buffer: Buffer.from(pixel, "base64") });
  await expect(page.getByRole("button", { name: "移除照片" })).toBeVisible();
  await page.getByRole("button", { name: "儲存紀錄" }).click();
  await expect(page.getByRole("heading", { name: "新增遊玩紀錄" })).toHaveCount(0);
  expect(syncRequests).toEqual([]);
  await page.reload();
  await page.getByRole("searchbox").fill("隔離玩家");
  await page.getByRole("button", { name: /查看 隔離計分遊戲 .*詳情/ }).filter({ visible: true }).click();
  const detail = page.getByRole("heading", { name: "分數明細" }).locator("../..");
  await expect(detail.getByText("保育分: 27", { exact: true })).toBeVisible();
  await expect(detail.getByText("吸引力: 52", { exact: true })).toBeVisible();
  await expect(page.getByText("先確認補牌時點", { exact: false })).toBeVisible();
  await expect(detail.locator('img[src^="data:image/png"]')).toBeVisible();
  const remove = page.getByRole("button", { name: /刪除 隔離計分遊戲/ }).filter({ visible: true });
  page.once("dialog", dialog => dialog.dismiss());
  await remove.click();
  await expect(remove).toBeVisible();
  page.once("dialog", dialog => dialog.accept());
  await remove.click();
  await page.reload();
  await expect(page.getByRole("heading", { name: /找不到符合的遊玩紀錄|還沒有遊玩紀錄/ })).toBeVisible();
});

test("player history groups sessions, keeps ambiguous identities separate, and opens a co-player", async ({ page }, testInfo) => {
  const play = { gameId: "heat", gameName: "Heat", date: "2026-12-04", durationMinutes: 45 };
  const alice = { playerId: "alice-a", name: "小林", score: 15, isWinner: true };
  const bob = { playerId: "bob", name: "阿哲", score: 12, isWinner: false };
  const remote = [
    { ...play, id: "cloud-heat", clientRecordId: "play_local_duplicate", players: [alice, bob], notes: "測試場次備註" },
    { ...play, id: "cloud-older", date: "2026-12-02", players: [{ ...alice, score: 4, isWinner: false }] },
    { ...play, id: "cloud-same-name", gameId: "other", gameName: "別的遊戲", date: "2026-12-01", players: [{ ...alice, playerId: "alice-b" }] },
    { ...play, id: "cloud-second-game", gameId: "spirit", gameName: "Spirit Island", date: "2026-12-03", players: [{ ...alice, score: 0, scoreRecorded: false, isWinner: false }] },
  ];
  await page.addInitScript(({ play, alice }) => {
    localStorage.setItem("boardgame_playlogs", JSON.stringify([
      { ...play, id: "play_local_duplicate", players: [{ name: alice.name, score: 15, isWinner: true }] },
      { ...play, id: "play_legacy", date: "2026-11-30", players: [{ name: alice.name, score: 0, isWinner: false }] },
    ]));
  }, { play, alice });
  await page.route("**/api/dashboard/plays", route => route.fulfill({ json: remote }));
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "依玩家", exact: true }).click();
  const history = page.getByRole("region", { name: "依玩家瀏覽" });
  const search = history.getByRole("searchbox", { name: "搜尋玩家" });
  await search.fill("不存在");
  await expect(history.getByText("找不到符合的玩家")).toBeVisible();
  await search.fill("小林");
  await expect(history.getByRole("button", { name: /小林/ })).toHaveCount(3);
  await expect(history.getByText("（身分未確認）")).toBeVisible();
  await history.getByRole("button", { name: /小林.*3 場/ }).click();
  await expect(history.getByText(/3 場遊玩 · 2 款遊戲/)).toBeVisible();
  await expect(history.getByText(/1 勝／1 場有勝負紀錄/)).toBeVisible();
  await expect(history.getByText("未記錄分數 · 未標記勝負")).toBeVisible();
  await history.getByLabel("篩選遊戲").selectOption({ label: "Heat" });
  await expect(history.getByRole("heading", { name: "Spirit Island" })).toHaveCount(0);
  await history.getByRole("button", { name: "依遊戲分組" }).click();
  await history.getByText(/Heat · 2 場/).click();
  await history.getByRole("button", { name: /看完整場次 Heat 2026-12-04/ }).click();
  await expect(history.getByText(/測試場次備註/)).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("player-history.png"), fullPage: true });
  await history.getByRole("button", { name: "阿哲", exact: true }).click();
  await expect(history.getByRole("heading", { name: "阿哲", exact: true })).toBeFocused();
  await expect(history.getByText(/1 場遊玩 · 1 款遊戲/)).toBeVisible();

  if (testInfo.project.name === "mobile") {
    await page.setViewportSize({ width: 320, height: 780 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  }
  const back = history.getByRole("button", { name: "返回玩家列表" });
  if (await back.isVisible()) {
    await back.click();
    await expect(search).toBeFocused();
  }
  await page.getByRole("button", { name: "依場次", exact: true }).click();
  await expect(page.getByRole("searchbox", { name: "搜尋遊玩紀錄" })).toBeVisible();
});
