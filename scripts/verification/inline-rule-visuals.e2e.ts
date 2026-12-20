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

test("Trismegistus reader shows GitBook-style inline token & rule visuals with lightbox in light and dark modes", async ({
  page,
}, info) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  const releasePayload = await loadTrismegistusRelease();
  await page.route(
    "**/api/rules/knowledge/games/bgg-281442/editorial?public=1",
    (route) => route.fulfill({ json: releasePayload })
  );

  await page.goto("/knowledge/bgg-281442/reader");
  await expect(
    page.getByRole("heading", { name: /Trismegistus/i })
  ).toBeVisible();

  // Beginner guide TC-2 & TC-3: plain goal, 5 key terms, 2-part setup, scoring table, top glossary, 5-step sample turn
  await expect(page.getByTestId("beginner-plain-goal")).toBeVisible();
  const keyTermButtons = page
    .getByTestId("beginner-key-terms")
    .locator("button[data-key-term]");
  await expect(keyTermButtons).toHaveCount(5);

  const setupSection = page.getByTestId("beginner-setup");
  await expect(setupSection).toContainText("共用設置");
  await expect(setupSection).toContainText("每位玩家設置");
  await expect(setupSection.locator("ol")).toHaveCount(2);

  const scoringSection = page.getByTestId("beginner-scoring");
  await expect(scoringSection.locator("table")).toBeVisible();
  expect(await scoringSection.locator("tbody tr").count()).toBeGreaterThanOrEqual(5);

  // Glossary must appear BEFORE rule chapters in DOM order
  const glossaryBeforeChapters = await page.evaluate(() => {
    const glossaryEl = document.getElementById("glossary");
    const overviewEl = document.getElementById("player-overview-title");
    if (!glossaryEl || !overviewEl) return false;
    return Boolean(
      glossaryEl.compareDocumentPosition(overviewEl) &
        Node.DOCUMENT_POSITION_FOLLOWING
    );
  });
  expect(glossaryBeforeChapters).toBe(true);

  // Clicking one of the 5 key-term cards auto-opens #glossary and highlights the target term
  const glossary = page.locator("#glossary");
  await keyTermButtons.filter({ hasText: "原料與精煉材料" }).click();
  await expect(glossary).toHaveAttribute("open", "");
  await expect(glossary.locator('[data-term-id="TERM-005"]')).toHaveClass(
    /beginner-term-highlight/
  );

  // Verify 5-step illustrated sample turn images load with lazy loading and lightbox opens/closes
  const sampleTurn = page.getByTestId("beginner-sample-turn");
  await expect(sampleTurn.locator("[data-sample-step]")).toHaveCount(5);
  for (let step = 1; step <= 5; step++) {
    const stepImg = sampleTurn
      .locator(`[data-sample-step="${step}"] img`)
      .first();
    await stepImg.scrollIntoViewIfNeeded();
    await expect(stepImg).toHaveAttribute("loading", "lazy");
    await expect
      .poll(() =>
        stepImg.evaluate(
          (el) =>
            el instanceof HTMLImageElement && el.complete && el.naturalWidth > 0
        )
      )
      .toBe(true);
  }
  await sampleTurn
    .locator('[data-sample-step="3"] button.inline-visual-preview-btn')
    .click();
  const sampleDialog = page.locator("dialog.inline-visual-dialog");
  await expect(sampleDialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sampleDialog).toHaveCount(0);

  // TC-2: Verify key token visuals in glossary render with naturalWidth > 0 + lazy loading

  const keyTerms = [
    "TERM-001", // Potency
    "TERM-002", // Ethereal Die token
    "TERM-003", // Chameleon token
    "TERM-004", // Reaction token
    "TERM-005", // Raw & Refined materials
    "TERM-006", // Philosopher's Stone / Vault
    "TERM-007", // Mastery track
    "TERM-008", // Alchemical Bowl
    "TERM-009", // Essence
  ];

  for (const termId of keyTerms) {
    const termCard = glossary.locator(`[data-term-id="${termId}"]`);
    const img = termCard.locator("img").first();
    await img.scrollIntoViewIfNeeded();
    await expect(img).toHaveAttribute("loading", "lazy");
    await expect
      .poll(() =>
        img.evaluate(
          (el) =>
            el instanceof HTMLImageElement && el.complete && el.naturalWidth > 0
        )
      )
      .toBe(true);
  }

  // TC-2: Open lightbox on TERM-002 (Ethereal Die) and close with Escape, then reopen and close via button
  const term002Btn = glossary
    .locator('[data-term-id="TERM-002"] button.inline-visual-preview-btn')
    .first();
  await term002Btn.click();
  const dialog = page.locator("dialog.inline-visual-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("img")).toBeVisible();
  await expect
    .poll(() =>
      dialog
        .locator("img")
        .evaluate(
          (el) =>
            el instanceof HTMLImageElement && el.complete && el.naturalWidth > 0
        )
    )
    .toBe(true);

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  await term002Btn.click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "關閉圖文放大，返回閱讀" }).click();
  await expect(dialog).toHaveCount(0);

  // TC-3: Expand Chapter I (開局準備) and Chapter II (回合怎麼玩) and verify rule action/board visuals
  const chapterI = page.locator("#chapter-i");
  await chapterI.locator("summary").click();
  await expect(chapterI).toHaveAttribute("open", "");

  const rule001 = chapterI.locator("#RULE-001").locator("..");
  const rule001Visuals = rule001.getByTestId("inline-rule-visuals");
  await expect(rule001Visuals).toBeVisible();
  const rule001Img = rule001Visuals.locator("img").first();
  await rule001Img.scrollIntoViewIfNeeded();
  await expect(rule001Img).toHaveAttribute("loading", "lazy");
  await expect
    .poll(() =>
      rule001Img.evaluate(
        (el) =>
          el instanceof HTMLImageElement && el.complete && el.naturalWidth > 0
      )
    )
    .toBe(true);
  await expect(rule001Visuals).toContainText(/PDF 第 \d+ 頁/);

  // Original source link & FAQ expansion remain intact — actually open source viewer and return
  const sourceLink = rule001
    .getByRole("link", { name: /看原文 · 第 \d+ 頁/ })
    .first();
  await expect(sourceLink).toBeVisible();
  await sourceLink.click();
  await expect(page).toHaveURL(/\/knowledge\/bgg-281442\/reader\/source\?.*block=RULE-001/);
  await expect(
    page.getByRole("heading", { name: "開局設置、骰數調整與入碗重擲" })
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /開啟 PDF 第 \d+ 頁 ↗/ })).toBeVisible();
  await page.getByRole("link", { name: "← 查規則", exact: true }).click();
  await expect(page).toHaveURL(/\/knowledge\/bgg-281442\/reader/);

  const chapterII = page.locator("#chapter-ii");
  await chapterII.locator("summary").click();
  await expect(chapterII).toHaveAttribute("open", "");
  const rule003Visuals = chapterII
    .locator("#RULE-003")
    .locator("..")
    .getByTestId("inline-rule-visuals");
  await expect(rule003Visuals).toBeVisible();
  await rule003Visuals.locator("img").first().scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      rule003Visuals
        .locator("img")
        .first()
        .evaluate(
          (el) =>
            el instanceof HTMLImageElement && el.complete && el.naturalWidth > 0
        )
    )
    .toBe(true);

  // Verify Chapter III FAQ expansion still works smoothly
  const chapterIII = page.locator("#chapter-iii");
  await chapterIII.locator("summary").click();
  await expect(chapterIII).toHaveAttribute("open", "");
  await expect(chapterIII.locator("#FAQ-001")).toBeVisible();

  // TC-4: Check no horizontal overflow in light mode & attach light screenshot
  const lightOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(lightOverflow).toBe(false);
  await info.attach("trismegistus-inline-visuals-light", {
    body: await page.screenshot({ fullPage: false }),
    contentType: "image/png",
  });

  // TC-4: Toggle dark mode and verify contrast, visibility, and zero horizontal overflow
  await page.getByRole("button", { name: "切換為深色模式" }).click();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);

  const darkOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(darkOverflow).toBe(false);

  // Verify dark-mode caption & frame have non-inverted readable text contrast
  const darkColors = await rule003Visuals
    .locator(".inline-visual-caption-text")
    .first()
    .evaluate((el) => {
      const style = window.getComputedStyle(el);
      const card = el.closest(".inline-visual-rule-card");
      const cardStyle = card ? window.getComputedStyle(card) : null;
      return {
        color: style.color,
        bg: cardStyle?.backgroundColor ?? "",
      };
    });
  expect(darkColors.color).toBe("rgb(235, 224, 213)");
  expect(darkColors.bg).toBe("rgb(35, 30, 26)");

  // Verify lightbox works cleanly in dark mode on mobile & desktop
  await rule003Visuals
    .locator("button.inline-visual-preview-btn")
    .first()
    .click();
  await expect(dialog).toBeVisible();
  const dialogOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth
  );
  expect(dialogOverflow).toBe(false);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  expect(pageErrors, `unexpected pageerror: ${pageErrors.join("; ")}`).toEqual(
    []
  );
  await info.attach("trismegistus-inline-visuals", {
    body: await page.screenshot({ fullPage: false }),
    contentType: "image/png",
  });
});

test("BOARD-36 late glossary image preserves the subsequent sample turn location", async ({ page }) => {
  const release = await loadTrismegistusRelease();
  await page.route("**/api/rules/knowledge/games/bgg-281442/editorial?public=1",
    route => route.fulfill({ json: release }));
  let resume!: () => void;
  const pending = new Promise<void>(resolve => { resume = resolve; });
  await page.route("**/materials-raw-refined.webp", async route => {
    await pending;
    await route.continue();
  });
  await page.goto("/knowledge/bgg-281442/reader");
  const term = page.locator('[data-term-id="TERM-005"]');
  const first = page.getByTestId("beginner-sample-turn").locator('[data-sample-step="1"] img').first();
  try {
    await page.getByTestId("beginner-key-terms").getByRole("button", { name: /原料與精煉材料/ }).click();
    await expect(term).toBeInViewport();
    // Synchronize the second navigation with the real image's load event, before
    // the glossary receives it, without mocking image dimensions or scroll APIs.
    await first.evaluate(sample => {
      document.addEventListener("load", function navigate(event) {
        if (!(event.target instanceof HTMLImageElement) ||
            !event.target.closest('[data-term-id="TERM-005"]') ||
            !event.target.src.endsWith("/materials-raw-refined.webp")) return;
        document.removeEventListener("load", navigate, true);
        sample.scrollIntoView({ block: "center" });
      }, true);
    });
  } finally {
    resume();
  }
  await expect.poll(() => term.locator("img").first().evaluate(
    el => el instanceof HTMLImageElement && el.complete && el.naturalWidth > 0
  )).toBe(true);
  await expect(first).toBeInViewport();
  await expect.poll(() => first.evaluate(
    el => el instanceof HTMLImageElement && el.complete && el.naturalWidth > 0
  )).toBe(true);
  await first.evaluate(el => (el as HTMLImageElement).decode());
  await expect(term).not.toBeInViewport();
});
