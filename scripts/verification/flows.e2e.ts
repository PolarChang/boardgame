import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

test.beforeEach(async ({ context, baseURL }, info) => {
  const origin = new URL(baseURL!);
  if (origin.protocol !== "http:" || origin.hostname !== "127.0.0.1") throw new Error("Expected loopback fixture");
  await info.attach("tested-version", { body: await readFile(resolve("tmp/verification/version.json")), contentType: "application/json" });
  await context.route("**/*", route => {
    const url = new URL(route.request().url());
    return url.origin === origin.origin ? route.continue() : route.abort("blockedbyclient");
  });
});

test("F01 finds the exact set and preserves it across views", async ({ page }, info) => {
  await test.step("Open collection and set four players / sixty minutes", async () => {
    await page.goto("/");
    if (info.project.name === "mobile") await page.getByRole("button", { name: "篩選條件", exact:true }).click();
    await page.getByRole("button", { name: "4人", exact: true }).click();
    await page.getByRole("slider", { name: /最長時間/ }).fill("60");
    if (info.project.name === "mobile") {
      await expect(page.getByTestId("game-grid-section").getByRole("heading")).toHaveCount(4);
      await page.getByRole("button", {name:"顯示結果"}).click();
    }
  });
  for (const title of ["網格", "卡片", "清單"]) {
    await test.step(`Check exact game set in ${title}`, async () => {
      await page.getByTitle(title, { exact: true }).click();
      await expect(page.getByTestId("game-grid-section").getByRole("heading")).toHaveText(["驗證港灣", "驗證草原"]);
    });
  }
  await test.step("No-result search can be cleared", async () => {
    await page.getByPlaceholder("搜尋桌遊名稱（中文/英文）...").fill("不存在的遊戲");
    await expect(page.getByText(/找不到符合「不存在的遊戲」/)).toBeVisible();
    await page.getByTitle("清除搜尋", {exact:true}).click();
    await expect(page.getByTestId("game-grid-section").getByRole("heading")).toHaveText(["驗證港灣", "驗證草原"]);
  });
  await info.attach("completed-flow", {body:await page.screenshot({fullPage:true}),contentType:"image/png"});
});

test("F04 reads a rule, checks the original and returns", async ({ page, context }, info) => {
  await page.goto("/");
  await page.getByPlaceholder("搜尋桌遊名稱（中文/英文）...").fill("港灣");
  await page.getByRole("link", {name:"查看遊戲 · 驗證港灣"}).click();
  await expect(page.getByRole("heading", {name:"遊戲介紹"})).toBeVisible();
  await page.getByRole("link", {name:"查看規則", exact:true}).click();
  await expect(page.getByRole("heading", {name:"大致流程",exact:true})).toBeVisible();
  for (const title of ["開局準備", "回合怎麼玩", "遊戲結束與計分"]) {
    const chapter = page.locator("details").filter({has: page.locator("summary", {hasText:title})});
    await expect(chapter).not.toHaveAttribute("open");
  }
  await page.getByText("回合怎麼玩", {exact:true}).click();
  await expect(page.getByText("此章節尚未整理，可先看原書或問細節。", {exact:true})).toBeVisible();
  await page.getByLabel("搜尋規則或 FAQ").fill("港口移動");
  await page.getByRole("button", {name:/規則條文.*港口移動/}).click();
  await expect(page.getByRole("heading", {name:"港口移動",exact:true})).toBeVisible();
  await page.getByRole("link", {name:"看原文 · 第 2 頁",exact:true}).click();
  await expect(page).toHaveURL(/page=2.*block=R1.*version=verification-v1/);
  const popupPromise = context.waitForEvent("page");
  await page.getByRole("link", {name:"開啟原書來源 ↗",exact:true}).click();
  const original = await popupPromise;
  await original.waitForLoadState();
  await expect(original).toHaveURL(/verification-source#page-2$/);
  await expect(original.getByRole("heading", {name:"港灣測試原書 · 測試版一",exact:true})).toBeVisible();
  await expect(original.locator(":target")).toContainText("Move exactly two spaces each turn.");
  await info.attach("original-page", {body:await original.screenshot({fullPage:true}),contentType:"image/png"});
  await original.close();
  await page.getByRole("link", {name:"← 查規則",exact:true}).click();
  await expect(page.getByRole("heading", {name:"港口移動",exact:true})).toBeVisible();
});

test("F04 rejects stale source versions and handles unpublished games", async ({ page }) => {
  await page.goto("/knowledge/harbor/reader/source?block=R1&page=2&version=old-version");
  await expect(page.getByText("規則已更新。請回到「查規則」重新開啟原文。")).toBeVisible();
  await expect(page.getByRole("link", {name:"開啟原書來源 ↗"})).toHaveCount(0);
  await page.goto("/knowledge/unpublished/reader");
  await expect(page.getByRole("heading", {name:"尚無正式版"})).toBeVisible();
});
test("Collection tags preserve unknowns and the rules entry can recover", async ({page}, info) => {
  await page.goto("/");
  const mobile = info.project.name === "mobile";
  if (mobile) await page.getByRole("button", {name:"篩選條件"}).click();
  await page.getByLabel("遊戲機制", {exact:true}).selectOption("路線建設");
  await page.getByLabel("遊玩感受", {exact:true}).selectOption("緊湊");
  if (mobile) await page.getByRole("button", {name:"顯示結果"}).click();
  await expect(page.getByTestId("game-grid-section").getByRole("heading")).toHaveText(["驗證港灣"]);
  await expect(page.getByTestId("possible-game-grid").getByText("缺少遊戲機制、遊玩感受")).toBeVisible();
  await page.getByRole("link", {name:"查看遊戲 · 驗證草原"}).click();
  await expect(page.getByText("尚未找到對應的公開規則。", {exact:false})).toBeVisible();
  await page.goto("/games/harbor");
  await expect(page.getByRole("link", {name:"查看規則"})).toBeVisible();
  await page.route("**/api/rules/knowledge/games?public=1", route => route.fulfill({status:503,body:"unavailable"}));
  await page.reload();
  await expect(page.getByRole("button", {name:"規則庫讀取失敗，重試"})).toBeVisible();
  await page.unroute("**/api/rules/knowledge/games?public=1");
  await page.getByRole("button", {name:"規則庫讀取失敗，重試"}).click();
  await expect(page.getByRole("link", {name:"查看規則"})).toBeVisible();
});
