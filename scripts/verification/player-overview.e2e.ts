import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("Player overview opens chapters on demand and preserves the original source", async ({ page }, info) => {
  await info.attach("tested-version", { body: await readFile("tmp/verification/version.json"), contentType: "application/json" });
  await page.route("**/api/rules/knowledge/games/harbor/editorial?public=1", route => route.fulfill({ json: {
    version: "overview-test-v1",
    document: { blocks: [
      { kind: "文件", id: "DOC", fields: { 遊戲: "驗證港灣" } },
      { kind: "來源", id: "S1", fields: { 名稱: "港灣測試原書 · 測試版一", 網址: "http://127.0.0.1:3026/verification-source#page-2" } },
      { kind: "規則", id: "R1", fields: { 大項: "進行遊戲", 標題: "港口移動", 內容: "每回合只能移動兩格。", 來源: "S1", PDF頁碼: "2" } },
    ] },
  } }));
  await page.goto("/knowledge/harbor/reader");
  await expect(page.getByRole("heading", { name: "大致流程" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "港口移動" })).toHaveCount(0);
  const chapter = page.locator("summary").filter({ hasText: "回合怎麼玩" });
  await chapter.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "港口移動" })).toBeVisible();
  await expect(page).toHaveURL(/chapter=/);
  await page.reload();
  await expect(page.getByRole("heading", { name: "港口移動" })).toBeVisible();
  await page.getByRole("link", { name: "看原文 · 第 2 頁" }).click();
  await expect(page).toHaveURL(/page=2.*block=R1.*version=overview-test-v1/);
  await expect(page.getByRole("link", { name: "開啟原書來源 ↗" })).toBeVisible();
  await page.getByRole("link", { name: "← 查規則", exact: true }).click();
  await expect(page.getByRole("heading", { name: "港口移動" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "大致流程" }).locator("..").getByRole("link", { name: "問細節" })).toHaveAttribute("href", "/knowledge/harbor/reader/questions");
  if (info.project.name === "mobile") await page.setViewportSize({ width: 320, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await info.attach("player-overview", { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
});
