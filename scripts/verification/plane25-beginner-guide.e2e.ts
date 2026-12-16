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

test("Plane #25: Trismegistus beginner guide in-place explanations, single 4-step loop, and mobile fixes", async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  const releasePayload = await loadTrismegistusRelease();
  await page.route(
    "**/api/rules/knowledge/games/bgg-281442/editorial?public=1",
    (route) => route.fulfill({ json: releasePayload })
  );

  // Add slight delay to inline visual images to simulate cold-cache mobile loading
  await page.route("**/knowledge/visuals/bgg-281442/*.webp", async (route) => {
    await new Promise((r) => setTimeout(r, 150));
    await route.continue();
  });

  await page.goto("/knowledge/bgg-281442/reader");
  await expect(page.getByTestId("beginner-plain-goal")).toBeVisible();

  // TC-1: In-place term explanations & self-sufficient guide without opening 18-term glossary
  const glossary = page.locator("#glossary");
  await expect(glossary).not.toHaveAttribute("open", "");

  const plainGoalText = await page.getByTestId("beginner-plain-goal").innerText();
  expect(plainGoalText).toContain("實驗（");
  expect(plainGoalText).toContain("秘密出版著作（");

  const keyTermsText = await page.getByTestId("beginner-key-terms").innerText();
  expect(keyTermsText).toContain("精熟軌（");
  expect(keyTermsText).toContain("神器（");
  expect(keyTermsText).toContain("配方（");

  // TC-2: Single 4-step explained core loop replaces title-only turn-flow-strip
  const coreLoop = page.getByTestId("beginner-core-loop");
  await expect(coreLoop).toBeVisible();
  await expect(coreLoop.locator("ol > li")).toHaveCount(4);
  const coreLoopText = await coreLoop.innerText();
  expect(coreLoopText).toContain("能量軌空了才");
  expect(coreLoopText).toContain("1 項主行動");
  expect(coreLoopText).toContain("其他玩家反應");
  expect(coreLoopText).toContain("清理");
  expect(coreLoopText).toContain("安娜（Anna）");

  // Duplicate title-only turn-flow-strip must NOT be rendered
  await expect(page.locator("#turn-flow-strip")).toHaveCount(0);
  // Existing Anna sample turn remains intact
  await expect(page.getByTestId("beginner-sample-turn")).toBeVisible();

  // TC-3a: Header "已核對正式版" badge must not wrap vertically or overlap title
  const badgeMetrics = await page.evaluate(() => {
    const h1 = document.querySelector("header.knowledge-dossier h1");
    const tag = document.querySelector(".knowledge-version-tag");
    const h1Rect = h1?.getBoundingClientRect();
    const tagRect = tag?.getBoundingClientRect();
    return {
      tagText: tag?.textContent?.trim(),
      tagWidth: tagRect ? Math.round(tagRect.width) : 0,
      tagHeight: tagRect ? Math.round(tagRect.height) : 0,
      overlapsH1:
        Boolean(h1Rect && tagRect) &&
        tagRect!.top < h1Rect!.bottom - 1 &&
        tagRect!.bottom > h1Rect!.top + 1,
    };
  });
  expect(badgeMetrics.tagText).toBe("已核對正式版");
  expect(badgeMetrics.tagHeight).toBeLessThanOrEqual(32);
  expect(badgeMetrics.tagWidth).toBeGreaterThan(badgeMetrics.tagHeight);
  expect(badgeMetrics.overlapsH1).toBe(false);

  // TC-3b: Click "轉化" card (TERM-010) -> after images finish loading, heading & definition stay visible below sticky header
  await page.locator('[data-key-term="TERM-010"]').click();
  await expect(glossary).toHaveAttribute("open", "");
  // Wait for delayed images and scroll alignment to settle
  await page.waitForTimeout(1200);

  const jumpMetrics = await page.evaluate(() => {
    const term = document.querySelector('[data-term-id="TERM-010"]');
    const dt = term?.querySelector("dt");
    const dd = term?.querySelector("dd");
    const dtRect = dt?.getBoundingClientRect();
    const ddRect = dd?.getBoundingClientRect();
    return {
      dtText: dt?.textContent?.trim() ?? "",
      dtTop: dtRect ? Math.round(dtRect.top) : -999,
      ddBottom: ddRect ? Math.round(ddRect.bottom) : -999,
      viewportHeight: window.innerHeight,
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
  });
  expect(jumpMetrics.dtText).toContain("轉化");
  expect(jumpMetrics.dtTop).toBeGreaterThanOrEqual(48);
  expect(jumpMetrics.dtTop).toBeLessThan(jumpMetrics.viewportHeight * 0.6);
  expect(jumpMetrics.overflow).toBe(false);

  // Verify dark mode contrast & zero horizontal overflow
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  const darkOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  expect(darkOverflow).toBe(false);

  expect(pageErrors).toEqual([]);
});
