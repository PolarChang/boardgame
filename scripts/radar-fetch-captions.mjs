#!/usr/bin/env node
/**
 * Fetches publicly available timestamped captions from a YouTube watch page's
 * built-in "Show transcript" panel using local Playwright Chromium.
 * Outputs JSON to stdout: { ok: true, segments: number, text: string } or { ok: false, code, reason }.
 * Zero paid APIs, zero CAPTCHA bypass; returns NO_CAPTIONS cleanly if unavailable.
 */
import { createRequire } from "node:module";
import path from "node:path";

const videoId = (process.argv[2] || "").trim();
if (!/^[\w-]{11}$/.test(videoId)) {
  console.log(JSON.stringify({ ok: false, code: "INVALID_VIDEO_ID", reason: "無效的 YouTube 影片 ID。" }));
  process.exit(0);
}

const require = createRequire(path.resolve(import.meta.dirname, "../package.json"));
const { chromium } = require("playwright");

let browser;
try {
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ locale: "en-US", viewport: { width: 1280, height: 900 } });

  let panelRaw = null;
  page.on("response", async (res) => {
    if (res.url().includes("/youtubei/v1/get_panel") && res.status() === 200) {
      try {
        panelRaw = await res.text();
      } catch {
        // ignore transient read error
      }
    }
  });

  await page.goto(`https://www.youtube.com/watch?v=${videoId}&hl=en`, {
    waitUntil: "domcontentloaded",
    timeout: 45000,
  });
  await page.waitForSelector("#expand, ytd-text-inline-expander", { timeout: 15000 });
  await page.waitForTimeout(1500);

  const expand = page.locator("#expand").first();
  if (await expand.isVisible().catch(() => false)) {
    await expand.click();
    await page.waitForTimeout(1200);
  }

  const transcriptBtn = page.locator("ytd-video-description-transcript-section-renderer button").first();
  const hasTranscriptBtn = await transcriptBtn.isVisible().catch(() => false);
  if (!hasTranscriptBtn) {
    console.log(
      JSON.stringify({
        ok: false,
        code: "NO_CAPTIONS",
        reason: "此影片未提供公開字幕記錄，本次已停止，不補猜內容，未使用付費服務。",
      })
    );
    process.exit(0);
  }

  await transcriptBtn.scrollIntoViewIfNeeded();
  await transcriptBtn.click();

  for (let i = 0; i < 20 && !panelRaw; i++) {
    await page.waitForTimeout(500);
  }

  if (!panelRaw) {
    console.log(
      JSON.stringify({
        ok: false,
        code: "NO_CAPTIONS",
        reason: "無法從公開字幕面板取得內容，本次已停止，不補猜內容，未使用付費服務。",
      })
    );
    process.exit(0);
  }

  const data = JSON.parse(panelRaw);
  const lines = [];
  function walk(node) {
    if (!node || typeof node !== "object") return;
    if (node.transcriptSegmentViewModel) {
      const vm = node.transcriptSegmentViewModel;
      const ts = (vm.timestamp || "").trim();
      const txt = (vm.simpleText || "").replace(/\s+/g, " ").trim();
      if (ts && txt) lines.push(`${ts} ${txt}`);
    }
    for (const val of Object.values(node)) walk(val);
  }
  walk(data);

  if (!lines.length) {
    console.log(
      JSON.stringify({
        ok: false,
        code: "NO_CAPTIONS",
        reason: "此影片無可用公開字幕，本次已停止，不補猜內容，未使用付費服務。",
      })
    );
    process.exit(0);
  }

  console.log(JSON.stringify({ ok: true, segments: lines.length, text: lines.join("\n") }));
} catch (err) {
  console.log(
    JSON.stringify({
      ok: false,
      code: "CAPTION_FETCH_ERROR",
      reason: `地端讀取公開字幕失敗（${err instanceof Error ? err.message : "unknown"}），本次已停止，未使用付費服務。`,
    })
  );
} finally {
  if (browser) await browser.close();
}
