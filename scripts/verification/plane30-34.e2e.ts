import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { parseEditorial } from "../../src/lib/editorial";

test("quick picker preserves the shared table constraints and excludes empty matches", async ({page}) => {
  await page.goto("/");
  await page.getByLabel("開桌人數").selectOption("4");
  await page.getByLabel("遊玩時間上限").selectOption("90");
  await page.getByRole("button",{ name:/新手場/ }).click();
  await expect(page).toHaveURL(/maxWeight=2.5/);
  await page.reload();
  await expect(page.getByLabel("開桌人數")).toHaveValue("4");
  await expect(page.getByLabel("遊玩時間上限")).toHaveValue("90");
  await page.getByRole("button",{name:"幫我選一款"}).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading").first()).toHaveText(/驗證港灣|驗證草原/);
  await expect(dialog.getByRole("link",{ name:"看這款" })).toHaveAttribute("href",/games\/(harbor|meadow)\?.*minutes=90/);
  await dialog.getByRole("button",{name:"關閉",exact:true}).last().click();
  await page.getByLabel("遊玩時間上限").selectOption("15");
  await expect(page.getByRole("button",{name:"幫我選一款"})).toBeDisabled();
  await expect(page.getByText("沒有符合且資料完整的遊戲可抽選")).toBeVisible();
});

test("playable fallback discloses an unconfirmed best count before and after drawing", async ({page}) => {
  await page.goto("/?players=2&minutes=30&best=1");
  await expect(page.getByText(/最佳人數未確認，僅依/)).toBeVisible();
  await page.getByRole("button", {name:"幫我選一款"}).click();
  await expect(page.getByRole("dialog")).toContainText("最佳人數未確認");
});

test("reader separates FAQ selections from the total and flags missing sources", async ({page}) => {
  const {document} = parseEditorial(await readFile("docs/knowledge-drafts/trismegistus-teaching-v2.md","utf8"));
  const first = document.blocks.find(b => b.id === "RULE-001")!;
  first.fields.來源 = "";
  await page.route("**/games/bgg-281442/editorial?public=1", route => route.fulfill({json:{version:"fixture",document}}));
  await page.goto("/knowledge/bgg-281442/reader");
  // FAQ-009 was explicitly added in b8ef584: the 15 rules and original 8 FAQ now render as 24, without double-counting the review selection.
  await expect(page.getByText(/FAQ 9 · 合計 24 條/)).toBeVisible();
  await expect(page.getByText(/精選自上述 FAQ/)).toBeAttached();
  await page.getByRole("button",{ name:"展開全部章節" }).click();
  await expect(page.getByText(/未核對 · 缺少/).first()).toBeAttached();
  await expect(page.getByText("完成黑色實驗卡，是任選一個元素欄插入嗎？", {exact:true}).first()).toBeAttached();
});

