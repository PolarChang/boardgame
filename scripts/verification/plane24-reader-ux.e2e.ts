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

test.describe("Plane #24: Trismegistus 2019 table-side search, Anna delta, and header shortcuts", () => {
  test("T01-T03: colloquial search, p.10 source link, Anna 4->3 delta, and header intent shortcuts", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    const releasePayload = await loadTrismegistusRelease();
    await page.route(
      "**/api/rules/knowledge/games/bgg-281442/editorial?public=1",
      (route) => route.fulfill({ json: releasePayload })
    );

    await page.goto("/knowledge/bgg-281442/reader");
    await expect(page.getByTestId("reader-intent-shortcuts")).toBeVisible();

    // T03: Header intent shortcuts
    const firstPlayLink = page
      .getByTestId("reader-intent-shortcuts")
      .getByRole("link", { name: /第一次玩/ });
    const midGameBtn = page
      .getByTestId("reader-intent-shortcuts")
      .getByRole("button", { name: /玩到一半/ });
    await expect(firstPlayLink).toHaveAttribute("href", "#beginner-setup");
    await expect(midGameBtn).toBeVisible();
    await midGameBtn.click();
    const searchInput = page.locator("#rule-search-input");
    await expect(searchInput).toBeFocused();

    // T01: 3 colloquial queries pin "採 1 個原料花 1 點能量" + one-click link to 2019 p.10
    for (const q of ["採汞", "採水銀", "採汞要花幾點？"]) {
      await searchInput.fill(q);
      const pinned = page.getByTestId("table-search-pinned");
      await expect(pinned).toBeVisible();
      await expect(pinned).toContainText("採 1 個原料花 1 點能量");
      const sourceLink = pinned.getByRole("link", { name: /開啟2019 原書第 10 頁/ });
      await expect(sourceLink).toHaveAttribute("href", /page=10/);
      await expect(sourceLink).toHaveAttribute("href", /block=RULE-003/);
    }

    // T01: Unrelated query still shows no results and no pinned card
    await searchInput.fill("火箭發射馬鈴薯");
    await expect(page.getByTestId("table-search-pinned")).toHaveCount(0);
    await expect(page.locator("#rule-search")).toContainText("找不到相符規則");

    // T02: Existing keywords "水銀" and "轉化" still return matching entries
    await searchInput.fill("水銀");
    await expect(page.getByTestId("table-search-pinned")).toHaveCount(0);
    await expect(page.locator("#rule-search")).toContainText(/找到 \d+ 筆條目/);

    await searchInput.fill("轉化");
    await expect(page.getByTestId("table-search-pinned")).toHaveCount(0);
    await expect(page.locator("#rule-search")).toContainText(/找到 \d+ 筆條目/);

    // Clear search and check T02: Anna's 4->3 delta & zoomable diagram
    await searchInput.fill("");
    const deltaBox = page.getByTestId("sample-turn-state-delta");
    await expect(deltaBox).toBeVisible();
    await expect(deltaBox).toContainText("4 → 3 點｜−1 水銀｜銀 → 金｜土精熟 +1");
    await expect(deltaBox).toContainText("留到下一個自己的回合");
    await expect(deltaBox).toContainText("兩個自己的回合");

    // Light/dark overflow check
    const lightOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(lightOverflow).toBe(false);
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    const darkOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(darkOverflow).toBe(false);

    expect(pageErrors).toEqual([]);
  });

  test("T04: other games do not show Trismegistus-specific shortcuts or pinned answers", async ({
    page,
  }) => {
    await page.goto("/knowledge/harbor/reader");
    await expect(page.getByRole("heading", { name: "驗證港灣" })).toBeVisible();
    await expect(page.getByTestId("reader-intent-shortcuts")).toHaveCount(0);

    await page.locator("#rule-search-input").fill("採汞");
    await expect(page.getByTestId("table-search-pinned")).toHaveCount(0);
  });
});
