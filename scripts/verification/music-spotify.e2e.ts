import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

const evidenceDir = resolve(process.cwd(), "tmp/plane");

test("ambient European medieval BGM and Spotify recommendations work across pages without auto-playing or layout issues", async ({ page }, info) => {
  mkdirSync(evidenceDir, { recursive: true });
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.message));

  await page.route("https://open.spotify.com/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "text/html",
      body: "<!doctype html><html><body>Spotify Embed Preview</body></html>",
    })
  );

  await page.goto("/");

  // TC-1: BGM defaults to paused (no autoplay), can start/configure, and persists across client navigation
  const playBtn = page.getByRole("button", { name: "播放歐式專注背景音樂" });
  await expect(playBtn).toBeVisible();
  await expect(playBtn).toHaveAttribute("aria-pressed", "false");

  await playBtn.click();
  const pauseBtn = page.getByRole("button", { name: "暫停歐式背景音樂" });
  await expect(pauseBtn).toHaveAttribute("aria-pressed", "true");

  // Open music settings popover, switch track and adjust volume
  const settingsBtn = page.getByRole("button", { name: "背景音樂設定" });
  await settingsBtn.click();
  const panel = page.getByRole("region", { name: "歐式中古背景音樂控制面板" });
  await expect(panel).toBeVisible();
  await panel.getByRole("button", { name: /古堡豎琴弦樂/ }).click();
  await panel.getByLabel("背景音樂音量").fill("0.5");
  if (info.project.name === "desktop") {
    await page.screenshot({
      path: resolve(evidenceDir, "after-19-bgm-panel.png"),
      fullPage: false,
    });
  }
  await settingsBtn.click();

  // TC-3: Picker Modal shows Spotify recommendation without eager iframe; expanding lazy-loads iframe & pauses BGM
  await page.getByRole("button", { name: "幫我選一款" }).click();
  const spotifySection = page.getByRole("region", { name: "Spotify 配樂推薦" });
  await expect(spotifySection).toBeVisible();
  await expect(spotifySection.getByRole("link", { name: /在 Spotify App 開啟推薦歌單/ })).toHaveAttribute(
    "href",
    /^https:\/\/open\.spotify\.com\/playlist\//
  );
  await expect(spotifySection.locator("iframe")).toHaveCount(0);

  // Capture light & dark evidence screenshots with Picker Modal + Spotify recommendation visible
  const lightOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  expect(lightOverflow).toBe(false);
  await page.screenshot({
    path: resolve(evidenceDir, `after-19-${info.project.name}-light.png`),
    fullPage: false,
  });

  await page.evaluate(() => {
    document.documentElement.classList.add("dark");
  });
  // Wait for CSS transition to settle before visual capture
  await expect
    .poll(() =>
      page.evaluate(() => getComputedStyle(document.body).backgroundColor)
    )
    .not.toBe("rgb(244, 239, 230)");
  const darkOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  expect(darkOverflow).toBe(false);
  await page.screenshot({
    path: resolve(evidenceDir, `after-19-${info.project.name}-dark.png`),
    fullPage: false,
    animations: "disabled",
  });

  await page.evaluate(() => {
    document.documentElement.classList.remove("dark");
  });

  // Expanding Spotify web preview lazy-loads iframe and pauses site BGM automatically
  await spotifySection.getByRole("button", { name: /展開網頁預覽/ }).click();
  await expect(spotifySection.locator("iframe")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "播放歐式專注背景音樂" })).toHaveAttribute(
    "aria-pressed",
    "false"
  );

  // Close picker modal and verify BGM playback persists across client navigation to a game detail page
  await page.getByRole("button", { name: "關閉" }).click();
  await page.getByRole("button", { name: "播放歐式專注背景音樂" }).click();
  await expect(page.getByRole("button", { name: "暫停歐式背景音樂" })).toHaveAttribute(
    "aria-pressed",
    "true"
  );

  await page.getByTestId("game-grid-section").getByRole("link").first().click();
  await expect(page).toHaveURL(/\/games\//);
  // Persistent layout keeps BGM playing after client-side route transition
  await expect(page.getByRole("button", { name: "暫停歐式背景音樂" })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  // Detail page also shows Spotify recommendation without eager iframe
  const detailSpotify = page.getByRole("region", { name: "Spotify 配樂推薦" });
  await expect(detailSpotify).toBeVisible();
  await expect(detailSpotify.locator("iframe")).toHaveCount(0);

  // Stop ambient BGM cleanly before test teardown
  await page.getByRole("button", { name: "暫停歐式背景音樂" }).click();

  expect(pageErrors).toEqual([]);
});
