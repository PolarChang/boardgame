import { expect, test } from "@playwright/test";

test.describe("Plane #22: /picks 2-3 game side-by-side comparison", () => {
  test("TC-1 & TC-2: single read, 2-3 side-by-side comparison, unknown fields, limit-3, order preserved", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/picks?count=2");
    await expect(page.getByRole("heading", { name: "精選推薦" })).toBeVisible();

    // Verify original card order before selection
    const cardIdsBefore = await page
      .locator("article[data-pick-bgg-id]")
      .evaluateAll((els) => els.map((el) => el.getAttribute("data-pick-bgg-id")));
    expect(cardIdsBefore).toEqual(["1", "202", "203", "204"]);

    const card1 = page.locator('article[data-pick-bgg-id="1"]');
    const card2 = page.locator('article[data-pick-bgg-id="202"]');
    const card3 = page.locator('article[data-pick-bgg-id="203"]');
    const card4 = page.locator('article[data-pick-bgg-id="204"]');

    // TC-2: Select 1 game -> single reading card with prompt
    await card1.getByRole("button", { name: /加入比較/ }).click();
    const singleView = page.getByTestId("picks-comparison-single");
    await expect(singleView).toBeVisible();
    await expect(singleView).toContainText("Harbor Pick");
    await expect(singleView).toContainText("2–4人（最佳 2人）");
    await expect(singleView).toContainText("60 分鐘");
    await expect(singleView).toContainText("2.8 / 5");
    await expect(singleView).toContainText("BGG #42");
    await expect(page.locator("#picks-comparison")).toContainText("再選 1–2 款即可並排比較");

    // TC-1: Select 2nd and 3rd game (3rd has missing fields -> 未知)
    await card2.getByRole("button", { name: /加入比較/ }).click();
    await card3.getByRole("button", { name: /加入比較/ }).click();

    const isMobile = (page.viewportSize()?.width ?? 1440) < 768;
    const comparisonView = isMobile
      ? page.getByTestId("picks-comparison-mobile")
      : page.getByTestId("picks-comparison-table");
    await expect(comparisonView).toBeVisible();
    await expect(comparisonView).toContainText("Harbor Pick");
    await expect(comparisonView).toContainText("Clockwork Guild");
    await expect(comparisonView).toContainText("Mystery Box");
    await expect(comparisonView).toContainText("90 分鐘");
    await expect(comparisonView).toContainText("3.6 / 5");
    await expect(comparisonView).toContainText("BGG #18");
    // Missing fields in Mystery Box must explicitly show 未知
    await expect(comparisonView).toContainText("未知");

    // 4th card button must be disabled at max 3
    await expect(card4.getByRole("button", { name: /已達 3 款上限/ })).toBeDisabled();

    // Original order must remain completely unchanged
    const cardIdsAfter = await page
      .locator("article[data-pick-bgg-id]")
      .evaluateAll((els) => els.map((el) => el.getAttribute("data-pick-bgg-id")));
    expect(cardIdsAfter).toEqual(["1", "202", "203", "204"]);

    // Removing one re-enables 4th card
    await page.getByRole("button", { name: "從比較移除 Mystery Box" }).click();
    await expect(card4.getByRole("button", { name: /加入比較/ })).toBeEnabled();

    // Clear resets to 0 / 3
    await page.getByRole("button", { name: "清空比較" }).click();
    await expect(page.locator("#picks-comparison")).toContainText("（0 / 3）");

    expect(pageErrors).toEqual([]);
  });

  test("TC-2: 0-results state displays adjust-filter entry", async ({ page }) => {
    await page.goto("/picks?count=6");
    const emptyState = page.getByTestId("picks-empty-state");
    await expect(emptyState).toBeVisible();
    await expect(emptyState).toContainText("目前沒有符合 6 人的推薦遊戲");

    const resetLink = emptyState.getByRole("link", { name: /調整條件/ });
    await expect(resetLink).toBeVisible();
    await resetLink.click();
    await expect(page).toHaveURL(/\/picks$/);
    await expect(page.locator("article[data-pick-bgg-id]").first()).toBeVisible();
  });

  test("TC-3: light/dark mode contrast, keyboard focus, and zero horizontal overflow", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/picks?count=2");
    await page.locator('article[data-pick-bgg-id="1"]').getByRole("button", { name: /加入比較/ }).click();
    await page.locator('article[data-pick-bgg-id="202"]').getByRole("button", { name: /加入比較/ }).click();
    await page.locator('article[data-pick-bgg-id="203"]').getByRole("button", { name: /加入比較/ }).click();

    // Verify no horizontal overflow in light mode
    const lightOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(lightOverflow).toBe(false);

    // Toggle dark mode and verify no overflow + readable comparison panel
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    const darkMetrics = await page.evaluate(() => {
      const panel = document.getElementById("picks-comparison");
      const style = panel ? getComputedStyle(panel) : null;
      return {
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        bg: style?.backgroundColor ?? "",
        color: style?.color ?? "",
      };
    });
    expect(darkMetrics.overflow).toBe(false);
    expect(darkMetrics.bg).not.toBe("rgb(255, 255, 255)");
    expect(darkMetrics.bg).not.toBe(darkMetrics.color);

    // Keyboard focus check on Clear button
    const clearBtn = page.getByRole("button", { name: "清空比較" });
    await clearBtn.focus();
    await expect(clearBtn).toBeFocused();

    expect(pageErrors).toEqual([]);
  });
});
