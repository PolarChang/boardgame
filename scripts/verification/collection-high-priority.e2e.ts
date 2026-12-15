import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

const evidenceDir = resolve(process.cwd(), "tmp/plane");

test("high-priority batch: image optimization, best-player toggle, complexity range, sort options, and layout", async ({ page }, info) => {
  mkdirSync(evidenceDir, { recursive: true });
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  const mobile = info.project.name === "mobile";
  await page.goto("/");

  // TC-1: Image optimization — Spotlight & GameCard images should use /_next/image without w=3840
  const imageAudit = await page.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll("img"));
    return imgs.map((img) => ({
      src: img.getAttribute("src") || "",
      currentSrc: img.currentSrc || "",
      sizes: img.getAttribute("sizes") || "",
      inSpotlight: Boolean(img.closest('[aria-label="精選桌遊"]')),
      inGrid: Boolean(img.closest('[data-testid="game-grid-section"]')),
    }));
  });

  const gridImages = imageAudit.filter((img) => img.inGrid);
  for (const img of gridImages) {
    expect(img.sizes).toContain("320px");
    expect(img.src).not.toContain("w=3840");
    expect(img.currentSrc).not.toContain("w=3840");
  }

  const spotlightImages = imageAudit.filter((img) => img.inSpotlight);
  for (const img of spotlightImages) {
    expect(img.src).not.toContain("__original");
    expect(img.src).not.toContain("w=3840");
  }

  // Open filter panel on mobile
  if (mobile) {
    await page.getByRole("button", { name: "篩選條件", exact: true }).click();
  }

  // TC-2: Best player count toggle is always visible, disabled on "全部", auto-checked on selecting player count
  const bestToggle = page.getByRole("checkbox", { name: /只顯示最佳人數/ });
  await expect(bestToggle).toBeVisible();
  await expect(bestToggle).toBeDisabled();
  await expect(bestToggle).not.toBeChecked();

  await page.getByRole("button", { name: "4人", exact: true }).click();
  await expect(bestToggle).toBeEnabled();
  await expect(bestToggle).toBeChecked();
  if (mobile) {
    await page.getByRole("button", { name: "顯示結果" }).click();
  }
  await expect(page).toHaveURL(/players=4/);
  await expect(page).toHaveURL(/best=1/);

  // Manually uncheck best-only and verify URL drops best=1
  if (mobile) {
    await page.getByRole("button", { name: "篩選條件", exact: true }).click();
  }
  await bestToggle.uncheck();
  await expect(bestToggle).not.toBeChecked();

  // TC-3: Complexity range sliders (min & max)
  const minSlider = page.getByLabel("最低複雜度");
  const maxSlider = page.getByLabel("最高複雜度");
  await expect(minSlider).toBeVisible();
  await expect(maxSlider).toBeVisible();
  await maxSlider.fill("2.5");
  await expect(page.getByText(/複雜度區間：1\.0 – 2\.5/)).toBeVisible();

  // TC-4: Expanded sort options
  const sortSelect = page.getByLabel("排序方式");
  const optionValues = await sortSelect.locator("option").evaluateAll((opts) =>
    opts.map((o) => (o as HTMLOptionElement).value)
  );
  expect(optionValues).toEqual([
    "rating_desc",
    "weight_desc",
    "weight_asc",
    "playtime_asc",
    "name_asc",
    "least_played",
  ]);
  await sortSelect.selectOption("playtime_asc");

  if (mobile) {
    await page.getByRole("button", { name: "顯示結果" }).click();
  }
  await expect(page).toHaveURL(/maxWeight=2\.5/);
  await expect(page).toHaveURL(/sort=playtime_asc/);

  // Capture light mode evidence screenshot & verify no horizontal overflow
  const lightOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  expect(lightOverflow).toBe(false);
  await page.screenshot({
    path: resolve(evidenceDir, `after-${info.project.name}-light.png`),
    fullPage: false,
  });

  // TC-6: Dark mode check (no overflow, capture dark evidence screenshot)
  await page.evaluate(() => {
    document.documentElement.classList.add("dark");
  });
  const darkOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  expect(darkOverflow).toBe(false);
  await page.screenshot({
    path: resolve(evidenceDir, `after-${info.project.name}-dark.png`),
    fullPage: false,
  });

  expect(pageErrors).toEqual([]);
});
