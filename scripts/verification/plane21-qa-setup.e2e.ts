import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseEditorial } from "../../src/lib/editorial";

const DRAFT_PATH = resolve(
  process.cwd(),
  "docs/knowledge-drafts/trismegistus-teaching-v2.md"
);

async function loadTrismegistusRelease() {
  const markdown = await readFile(DRAFT_PATH, "utf8");
  const { document } = parseEditorial(markdown);
  return {
    version: "trismegistus-teaching-v2",
    document,
  };
}

test("Plane #21: structured rule Q&A card with fallback and player-count interactive setup", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  const releasePayload = await loadTrismegistusRelease();
  await page.route(
    "**/api/rules/knowledge/games/bgg-281442/editorial?public=1",
    (route) => route.fulfill({ json: releasePayload })
  );

  await page.route(
    "**/api/rules/knowledge/games/bgg-281442/editorial/ask?public=1",
    async (route) => {
      const body = route.request().postDataJSON() as { question?: string };
      if ((body.question || "").includes("轉化")) {
        await route.fulfill({
          json: {
            answer: "轉化時須消耗 1 能量並支付 1 精華或水銀，沿同色箭頭升級材料並推進對應精熟軌。",
            citations: ["RULE-004", "RULE-006"],
            kind: "faq",
          },
        });
        return;
      }
      await route.fulfill({
        json: {
          answer: "目前原文未記載此自訂變體，請直接查閱官方規則書。",
          citations: [],
          kind: "abstained",
        },
      });
    }
  );

  // TC-1 & TC-2: Structured Q&A card + expandable exceptions + source citation + fallback
  await page.goto("/knowledge/bgg-281442/reader/questions");
  const input = page.getByLabel("問題或追問");
  await input.fill("請問轉化要怎麼做？終局怎麼計分？");
  await page.getByRole("button", { name: "詢問" }).click();

  const structuredCard = page.getByTestId("qa-structured-card");
  await expect(structuredCard).toBeVisible();
  await expect(structuredCard.getByTestId("qa-structured-conclusion")).toContainText(
    "轉化時須消耗 1 能量"
  );
  await expect(structuredCard.getByTestId("qa-structured-steps").locator("li")).toHaveCount(6);
  await expect(structuredCard.getByTestId("qa-structured-table").locator("table")).toBeVisible();

  const exceptions = structuredCard.getByTestId("qa-structured-exceptions");
  await exceptions.locator("summary").click();
  await expect(exceptions).toHaveAttribute("open", "");
  await expect(exceptions).toContainText("不可不走箭頭直接把原料原地升級");

  const assertWidth = async () => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  };
  const conclusion = structuredCard.getByTestId("qa-structured-conclusion");
  for (const dark of [false, true]) {
    if (dark) await page.getByRole("button", { name: "切換為深色模式" }).click();
    await expect(conclusion).toHaveCSS("background-color", dark ? "rgb(38, 51, 46)" : "rgb(237, 242, 235)");
    await expect(conclusion.locator("p").last()).toHaveCSS("color", dark ? "rgb(235, 224, 213)" : "rgb(45, 36, 30)");
    await assertWidth();
  }
  await page.getByRole("button", { name: "切換為淺色模式" }).click();

  // Click exception's source verification link -> verify /reader/source opens
  await exceptions.getByRole("link", { name: /核對原文 · 第 \d+ 頁/ }).first().click();
  await expect(page).toHaveURL(/\/knowledge\/bgg-281442\/reader\/source\?.*block=RULE-004/);
  await expect(page.getByRole("heading", { name: "轉化材料、神器啟動與精熟軌" })).toBeVisible();

  const source = page.getByRole("region", { name: "對應條文原文" });
  await expect(source.getByText(/Pay 1 Essence token or 1 \(Mercury\), by returning it to the stock/)).toBeVisible();
  await expect(page.getByText("第 15 頁", { exact: true }).first()).toBeVisible();

  // Go back to questions and verify TC-2 abstained fallback (no structured card, raw text preserved)
  await page.goto("/knowledge/bgg-281442/reader/questions");
  await page.getByLabel("問題或追問").fill("官方有出五人擴充嗎？");
  await page.getByRole("button", { name: "詢問" }).click();
  await expect(page.getByTestId("qa-raw-fallback")).toContainText(
    "目前原文未記載此自訂變體"
  );

  // TC-3 & TC-4: Player-count interactive setup switcher + Prev/Next/Reset + stale-state clear
  await page.goto("/knowledge/bgg-281442/reader");
  const setup = page.getByTestId("beginner-setup");
  const switcher = setup.getByTestId("setup-player-switcher");

  await expect(setup).toContainText("14 顆骰");
  await switcher.getByRole("button", { name: "3 人局" }).click();
  await expect(setup).toContainText("15 顆骰");
  await switcher.getByRole("button", { name: "4 人局" }).click();
  await expect(setup).toContainText("16 顆特製骰");

  // Enter stepper mode, advance & check, then switch player count -> must reset to step 1 & uncheck
  await setup.getByRole("button", { name: "切換逐步引導" }).click();
  const stepper = setup.getByTestId("setup-stepper-view");
  await expect(stepper).toContainText("1 / 10");
  await stepper.getByRole("button", { name: "下一步 →" }).click();
  await expect(stepper).toContainText("2 / 10");
  const doneCheckbox = stepper.getByRole("checkbox", { name: "已完成這一步" });
  await doneCheckbox.check();
  await expect(doneCheckbox).toBeChecked();

  await switcher.getByRole("button", { name: "2 人局" }).click();
  await expect(stepper).toContainText("1 / 10");
  await expect(doneCheckbox).not.toBeChecked();
  await expect(setup.getByTestId("setup-reset-status")).toContainText("已切換至 2 人局並重置設置進度");

  // Verify Prev / Next / Reset controls
  await stepper.getByRole("button", { name: "下一步 →" }).click();
  await expect(stepper).toContainText("2 / 10");
  await stepper.getByRole("button", { name: "← 上一步" }).click();
  await expect(stepper).toContainText("1 / 10");
  await stepper.getByRole("button", { name: "下一步 →" }).click();
  await stepper.getByRole("button", { name: "重來" }).click();
  await expect(stepper).toContainText("1 / 10");

  // TC-5: No horizontal overflow in light & dark modes + zero pageerror
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  ).toBe(false);

  await page.getByRole("button", { name: "切換為深色模式" }).click();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
  ).toBe(false);

  const sample = page.locator("#sample-turn");
  const cards = sample.locator("[data-sample-step]");
  await expect(cards).toHaveCount(5);
  await sample.getByRole("button", { name: "切換逐步引導" }).click();
  const previous = sample.getByRole("button", { name: /上一步/ });
  const next = sample.getByRole("button", { name: /下一步/ });
  await expect(previous).toBeDisabled();
  await next.click();
  await expect(cards).toHaveAttribute("data-sample-step", "2");
  await previous.click();
  await expect(cards).toHaveAttribute("data-sample-step", "1");
  for (let i = 2; i <= 5; i++) {
    await next.click();
    await expect(cards).toHaveAttribute("data-sample-step", String(i));
  }
  await expect(next).toBeDisabled();
  await sample.getByRole("button", { name: "重來" }).click();
  await expect(cards).toHaveAttribute("data-sample-step", "1");
  await assertWidth();
  const trigger = sample.getByRole("button", { name: /放大檢視範例步驟 1/ });
  await trigger.focus();
  await trigger.press("Enter");
  const dialog = sample.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: /關閉範例放大/ })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(dialog.locator("button:focus")).toHaveCount(1);
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await assertWidth();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await sample.getByRole("button", { name: "全部展開" }).click();
  await expect(cards).toHaveCount(5);

  expect(pageErrors, `unexpected pageerror: ${pageErrors.join("; ")}`).toEqual([]);
});

test("Other games retain plain answers even with structured evidence", async ({ page }) => {
  // Hold evidence constant so only the game selection changes the presentation.
  const release = await loadTrismegistusRelease();
  const answer = "同一份測試資料仍以原文呈現。";
  await page.route("**/games/hegemony/editorial?public=1", route => route.fulfill({ json: release }));
  await page.route("**/games/hegemony/editorial/ask?public=1", route =>
    route.fulfill({ json: { answer, citations: ["RULE-004"], kind: "faq" } })
  );
  await page.goto("/knowledge/hegemony/reader/questions");
  await page.getByLabel("問題或追問").fill("測試呈現方式");
  await page.getByRole("button", { name: "詢問" }).click();
  await expect(page.getByText(answer, { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "參考原文" })).toContainText("Pay 1 Essence token");
  await expect(page.getByTestId("qa-structured-card")).toHaveCount(0);
  await expect(page.getByTestId("qa-raw-fallback")).toHaveCount(0);
});
