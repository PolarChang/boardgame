import { test, expect } from "@playwright/test";
import { qaQuestion, qaQuote, qaAnswer, qaRelease } from "./qa-fixture.mjs";
import { readFile } from "node:fs/promises";

test.beforeEach(async ({ context }, info) => {
  await info.attach("tested-version", { body: await readFile("tmp/verification/version.json"), contentType: "application/json" });
  await context.route("**/*", route => new URL(route.request().url()).origin === "http://127.0.0.1:3026" ? route.continue() : route.abort("blockedbyclient"));
});

test("F06 replays the approved question, checks the original and saves a reviewed snapshot", async ({ page, context }, info) => {
  await page.goto("/knowledge/hegemony/reader/questions");
  await page.getByLabel("問題或追問", { exact: true }).fill(qaQuestion);
  await page.getByRole("button", { name: "詢問", exact: true }).click();
  const answer = page.getByRole("article", { name: "問答 1" });
  await expect(answer.getByText(qaAnswer, { exact: true })).toBeVisible();
  await expect(answer.getByRole("region", { name: "參考原文" }).getByRole("blockquote")).toHaveText(qaQuote);
  await expect(answer.getByRole("region", { name: "參考原文" }).getByRole("blockquote")).toBeVisible();
  await info.attach("answered-question", { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
  await answer.getByRole("link", { name: "查看原頁 · PDF 第 16 頁", exact: true }).click();
  const originalPromise = context.waitForEvent("page");
  await page.getByRole("link", { name: "開啟原書來源 ↗", exact: true }).click();
  const original = await originalPromise;
  await expect(original.getByRole("blockquote")).toHaveText(qaQuote);
  await expect(original.getByRole("img")).toBeVisible();
  await expect(original.getByRole("img")).toHaveJSProperty("naturalWidth", 993);
  await info.attach("original-source", { body: await original.screenshot({ fullPage: true }), contentType: "image/png" });
  await original.close();
  await page.getByRole("link", { name: "問細節", exact: true }).click();
  await expect(answer.getByRole("region", { name: "參考原文" }).getByRole("blockquote")).toBeVisible();
  await answer.getByRole("button", { name: "保存答案", exact: true }).click();
  const save = answer.getByRole("button", { name: "確認保存參考問答", exact: true });
  await expect(save).toBeDisabled();
  await answer.getByLabel("整理後的完整問題", { exact: true }).fill(qaQuestion);
  await answer.getByLabel("問題已說清楚適用情境，且我已核對以上原文支持回答", { exact: true }).check();
  await save.click();
  await answer.getByRole("link", { name: "查看這筆紀錄", exact: true }).click();
  await expect(page).toHaveURL(/\/knowledge\/records\?id=/);
  await page.reload();
  await expect(page.getByRole("heading", { name: qaQuestion, exact: true })).toBeVisible();
  await expect(page.getByText("本機參考問答：問題與原文支持已由保存者核對")).toBeVisible();
  await expect(page.getByRole("region", { name: "參考原文" }).getByRole("blockquote")).toHaveText(qaQuote);
  await expect(page.getByText(qaAnswer, { exact: true })).toBeVisible();
  await page.getByLabel("搜尋本機紀錄").fill(qaQuestion.slice(0,6));
  await page.getByRole("region",{name:"已保存答案清單"}).getByRole("link",{name:new RegExp(qaQuestion.slice(0,6))}).click();
  await expect(page.getByRole("heading",{name:qaQuestion,exact:true})).toBeVisible();
  await info.attach("reviewed-record", { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
});

test("F06 keeps unclear questions and service failures out of formal saved answers", async ({ page }) => {
  await page.goto("/knowledge/hegemony/reader/questions");
  await page.getByLabel("問題或追問", { exact: true }).fill("有罷工還能生產嗎？");
  await page.getByRole("button", { name: "詢問", exact: true }).click();
  await expect(page.getByText("請補充判斷時點與公司工資等級，不能直接判定。")).toBeVisible();
  await expect(page.getByRole("button", { name: "保存答案", exact: true })).toBeDisabled();
  await page.getByLabel("問題或追問", { exact: true }).fill("服務失敗測試");
  await page.getByRole("button", { name: "詢問", exact: true }).click();
  await expect(page.getByRole("region", { name: "規則問答", exact: true }).getByRole("alert")).toContainText("暫時無法取得回答，請稍後重試。你的問題已保留。");
  await expect(page.getByLabel("問題或追問", { exact: true })).toHaveValue("服務失敗測試");
  await page.goto("/knowledge/records");
  await expect(page.getByText("還沒有保存答案", { exact: true })).toBeVisible();
});

test("offers a game-specific external search when the rule evidence is insufficient", async ({ page }) => {
  await page.route(/\/editorial\/ask\?public=1$/, route => route.fulfill({ json: {
    kind: "abstained", answer: "找不到足夠規則來源。", citations: [],
  } }));
  await page.goto("/knowledge/hegemony/reader/questions");
  const question = "擴充的促銷卡要怎麼結算？";
  await page.getByLabel("問題或追問", { exact: true }).fill(question);
  await page.getByRole("button", { name: "詢問", exact: true }).click();
  const link = page.getByRole("link", { name: /上網查官方 FAQ 或勘誤/ });
  await expect(link).toBeVisible();
  const target = new URL((await link.getAttribute("href"))!);
  expect(target.hostname).toBe("www.google.com");
  expect(target.searchParams.get("q")).toContain(question);
  expect(target.searchParams.get("q")).toMatch(/Hegemony|霸權/i);
  await expect(page.getByRole("button", { name: "保存答案", exact: true })).toBeDisabled();
});

test("opens the original rule from the pre-game review", async ({ page, context, baseURL }) => {
  const release = qaRelease(baseURL);
  const faq = { id: "FAQ1", kind: "FAQ", fields: {
    狀態: "已確認", 問題: qaQuestion, 答案: qaAnswer, 引用: "R1", 人數: "全部", 角色: "全部", 擴充: "基本遊戲",
  } };
  await page.route(/\/editorial\?public=1$/, route => route.fulfill({ json: {
    ...release, document: { blocks: [...release.document.blocks, faq] },
  } }));
  await page.goto("/knowledge/hegemony/reader");
  const recap = page.getByRole("region", { name: "開桌前複習" });
  await recap.getByText(qaQuestion, { exact: true }).click();
  await recap.getByRole("link", { name: "看原文 · 第 16 頁" }).click();
  await expect(page).toHaveURL(/page=16.*block=R1/);
  const originalPromise = context.waitForEvent("page");
  await page.getByRole("link", { name: "開啟原書來源 ↗" }).click();
  const original = await originalPromise;
  await expect(original.getByRole("blockquote")).toHaveText(qaQuote);
  await original.close();
});

test("lookup finds a game by alias, searches its rules and FAQs, and carries an unanswered question", async ({ page, baseURL }) => {
  await page.route("**/api/rules/knowledge/games?public=1", route => route.fulfill({ json: { games: [
    { id: "hegemony", name: "Hegemony", chineseName: "霸權", aliases: ["階級鬥爭"] },
  ] } }));
  const release = qaRelease(baseURL);
  await page.route(/\/editorial\?public=1$/, route => route.fulfill({ json: {
    ...release, document: { blocks: [...release.document.blocks, { kind: "FAQ", id: "FAQ1",
      fields: { 問題: "罷工時怎麼生產？", 答案: qaAnswer, 引用: "R1", 狀態: "已確認" } }] },
  } }));
  await page.goto("/knowledge");
  await page.getByRole("searchbox").fill("階級鬥爭");
  await page.getByRole("link", { name: "霸權 Hegemony" }).click();
  const input = page.getByRole("searchbox", { name: "搜尋規則或 FAQ" });
  await input.fill("罷工");
  const results = page.getByLabel("搜尋結果", { exact: true });
  await expect(results.getByRole("button")).toHaveCount(2);
  await results.getByRole("button", { name: /常見問題.*罷工時怎麼生產/ }).click();
  await expect(page.getByRole("heading", { name: "罷工時怎麼生產？" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "原書頁碼" }).getByRole("link", { name: "看原文 · 第 16 頁" })).toHaveAttribute("href", /page=16.*block=R1/);
  await input.fill("這個行動可以延後嗎？");
  await expect(page.getByText("找不到相符規則", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "用這句話提問" }).click();
  await expect(page.getByLabel("問題或追問")).toHaveValue("這個行動可以延後嗎？");
  await expect(page.getByRole("button", { name: "詢問", exact: true })).toBeEnabled();
});
