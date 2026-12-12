import { expect, test } from "@playwright/test";

test("theme toggle switches dark mode, persists across reload, and exposes unified navigation", async ({ page }) => {
  await page.goto("/");

  // Unified navigation includes meetup entry and global search button
  const nav = page.getByRole("navigation", { name: "主要導覽" });
  await expect(nav.getByRole("link", { name: "聚會", exact: true })).toHaveAttribute("href", "/meet/index.html");
  await expect(page.getByRole("link", { name: "全站搜尋", exact: true })).toHaveAttribute("href", "/search");

  // Toggle dark mode on and verify html.dark + softened contrast colors + persistence across reload
  const toDark = page.getByRole("button", { name: "切換為深色模式" });
  await toDark.click();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await expect(page.getByRole("button", { name: "切換為淺色模式" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(15, 16, 20)");
  await expect(page.locator("body")).toHaveCSS("color", "rgb(208, 214, 224)");
  await expect(page.locator("header.site-header")).toHaveCSS("background-color", "rgba(24, 25, 31, 0.95)");

  await page.reload();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await expect(page.getByRole("button", { name: "切換為淺色模式" })).toHaveAttribute("aria-pressed", "true");

  // Toggle back to light mode and verify persistence across reload
  await page.getByRole("button", { name: "切換為淺色模式" }).click();
  await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);

  await page.reload();
  await expect(page.locator("html")).not.toHaveClass(/\bdark\b/);

  // Game detail page sets dynamic page title, and missing games show friendly 404 recovery
  await page.goto("/games/harbor");
  await expect(page).toHaveTitle(/驗證港灣.*桌遊拾間/);

  await page.goto("/games/does-not-exist-404");
  await expect(page.getByRole("heading", { name: "找不到這個頁面或遊戲" })).toBeVisible();
  await expect(page.getByRole("link", { name: "返回找遊戲" })).toHaveAttribute("href", "/");
});
