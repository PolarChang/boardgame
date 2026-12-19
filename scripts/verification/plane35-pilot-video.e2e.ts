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

test.describe("BOARD-35: Trismegistus admin pilot video", () => {
  test("guest page has no video card, no media URL in DOM, and no video requests", async ({
    page,
  }) => {
    const releasePayload = await loadTrismegistusRelease();
    const videoRequests: string[] = [];

    page.on("request", (req) => {
      if (req.url().includes("/video")) {
        videoRequests.push(req.url());
      }
    });

    await page.route(
      "**/api/rules/knowledge/games/bgg-281442/editorial?public=1",
      (route) => route.fulfill({ json: releasePayload })
    );
    await page.route("**/api/collection/session", (route) =>
      route.fulfill({ json: { authenticated: false } })
    );

    await page.goto("/knowledge/bgg-281442/reader");
    await expect(page.getByTestId("beginner-sample-turn")).toBeVisible();
    await page.waitForTimeout(300);

    await expect(page.getByTestId("admin-pilot-video-card")).toHaveCount(0);
    await expect(page.getByText("教學影片（管理員預覽）")).toHaveCount(0);

    const html = await page.content();
    expect(html).not.toContain("/api/rules/knowledge/games/bgg-281442/video");
    expect(videoRequests).toEqual([]);
  });

  test("authenticated admin sees card, loads only on click, and handles playback error gracefully", async ({
    page,
  }) => {
    const releasePayload = await loadTrismegistusRelease();
    const streamRequests: string[] = [];

    page.on("request", (req) => {
      if (req.url().endsWith("/api/rules/knowledge/games/bgg-281442/video")) {
        streamRequests.push(req.url());
      }
    });

    await page.route(
      "**/api/rules/knowledge/games/bgg-281442/editorial?public=1",
      (route) => route.fulfill({ json: releasePayload })
    );
    await page.route("**/api/collection/session", (route) =>
      route.fulfill({ json: { authenticated: true } })
    );
    await page.route(
      "**/api/rules/knowledge/games/bgg-281442/video/status",
      (route) => route.fulfill({ json: { available: true } })
    );
    await page.route(
      "**/api/rules/knowledge/games/bgg-281442/video",
      (route) =>
        route.fulfill({
          status: 503,
          headers: {
            "Cache-Control": "private, no-store, no-cache, must-revalidate",
          },
          json: { error: "暫時無法播放，請稍後再試" },
        })
    );

    await page.goto("/knowledge/bgg-281442/reader");
    const card = page.getByTestId("admin-pilot-video-card");
    await expect(card).toBeVisible();
    await expect(card).toContainText("教學影片（管理員預覽）");

    // Must not preload media before clicking play
    await expect(page.getByTestId("admin-pilot-video-player")).toHaveCount(0);
    expect(streamRequests).toEqual([]);

    // Mobile & desktop no horizontal overflow
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(overflow).toBe(false);

    // Click play -> triggers media request -> 503 shows friendly fallback without breaking page
    await page.getByTestId("admin-pilot-video-play-btn").click();
    await expect(page.getByTestId("admin-pilot-video-error")).toContainText(
      "暫時無法播放，請稍後再試"
    );
    expect(streamRequests.length).toBeGreaterThanOrEqual(1);
    await expect(page.getByTestId("beginner-sample-turn")).toBeVisible();
  });
});
