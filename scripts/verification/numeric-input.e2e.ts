import { expect, test } from "@playwright/test";

test("numeric inputs in AddPlayLogModal can be cleared completely before typing new numbers", async ({ page }) => {
  await page.route("**/api/collection/session", (route) =>
    route.fulfill({ json: { authenticated: true } })
  );
  await page.route("**/api/dashboard/plays", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/players", (route) => route.fulfill({ json: [] }));
  await page.route("**/api/games", (route) => route.fulfill({ json: [] }));

  await page.goto("/dashboard");
  await page.getByRole("button", { name: "新增遊玩紀錄", exact: true }).click();

  // Duration starts at 60: select all + Backspace must stay empty (not snap back to 60)
  const duration = page.getByRole("spinbutton", { name: "遊戲時長（分鐘）" });
  await expect(duration).toHaveValue("60");
  await duration.click();
  await duration.press("Control+A");
  await duration.press("Backspace");
  await expect(duration).toHaveValue("");

  // Typing a new number produces exact value (not "6045")
  await duration.type("45");
  await expect(duration).toHaveValue("45");

  // Clearing and blurring falls back to 60
  await duration.press("Control+A");
  await duration.press("Backspace");
  await expect(duration).toHaveValue("");
  await duration.blur();
  await expect(duration).toHaveValue("60");

  // Player 1 score starts at 0: clearing stays empty, typing 82 produces "82" (not "082")
  const score = page.getByRole("spinbutton", { name: "玩家 1 分數" });
  await expect(score).toHaveValue("0");
  await score.click();
  await score.press("Control+A");
  await score.press("Backspace");
  await expect(score).toHaveValue("");
  await score.type("82");
  await expect(score).toHaveValue("82");

  // Negative score entry works smoothly
  await score.press("Control+A");
  await score.press("Backspace");
  await score.type("-5");
  await expect(score).toHaveValue("-5");

  // Keyboard ArrowUp / ArrowDown stepping works and respects bounds
  await score.press("ArrowUp");
  await expect(score).toHaveValue("-4");
  await score.press("ArrowDown");
  await expect(score).toHaveValue("-5");

  await duration.click();
  await duration.press("Control+A");
  await duration.press("Backspace");
  await duration.type("1");
  await duration.press("ArrowDown");
  await expect(duration).toHaveValue("1");
  await duration.press("ArrowUp");
  await expect(duration).toHaveValue("2");
});
