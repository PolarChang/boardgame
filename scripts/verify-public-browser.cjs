#!/usr/bin/env node
/**
 * Parameterized anonymous Playwright Chromium verification for a published rulebook reader page.
 * Usage:
 *   node scripts/verify-public-browser.cjs <gameId> [--faq-text <substr>] [--expect-answer <substr>] [--screenshot <path>] [--host <url>]
 */
const { chromium } = require("playwright");

function parseArgs(argv) {
  const args = {
    gameId: argv[2],
    host: "https://boardgame-olive.vercel.app",
    faqText: "",
    expectAnswer: "",
    screenshot: "",
  };
  for (let i = 3; i < argv.length; i++) {
    const key = argv[i];
    const val = argv[i + 1];
    if (key === "--host" && val) { args.host = val; i++; }
    else if (key === "--faq-text" && val) { args.faqText = val; i++; }
    else if (key === "--expect-answer" && val) { args.expectAnswer = val; i++; }
    else if (key === "--screenshot" && val) { args.screenshot = val; i++; }
  }
  if (!args.gameId || !/^bgg-\d+$/.test(args.gameId)) {
    console.error("Usage: node scripts/verify-public-browser.cjs <bgg-ID> [--faq-text ...] [--expect-answer ...] [--screenshot ...]");
    process.exit(2);
  }
  if (!args.screenshot) {
    args.screenshot = `tmp/${args.gameId}-public-reader.png`;
  }
  return args;
}

(async () => {
  const opts = parseArgs(process.argv);
  const url = `${opts.host.replace(/\/$/, "")}/knowledge/${opts.gameId}/reader`;
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const pageErrors = [];
  const sourceImageStatuses = [];

  page.on("pageerror", (e) => pageErrors.push(e.message));
  page.on("response", (res) => {
    const u = res.url();
    if (u.includes("/public-release") || u.includes("/editorial/visuals") || u.includes("/editorial/pages") || u.endsWith(".png")) {
      sourceImageStatuses.push({ url: u, status: res.status() });
    }
  });

  await page.goto(url, { waitUntil: "networkidle", timeout: 45000 });
  const heading = (await page.locator("h1, h2").first().innerText().catch(() => "")).trim();

  // Expand FAQ if requested or expand the first FAQ button on the page
  let faqVerified = false;
  if (opts.faqText) {
    const target = page.getByText(opts.faqText).first();
    if (await target.count()) {
      await target.click();
      await page.waitForTimeout(350);
      const body = await page.locator("body").innerText();
      faqVerified = opts.expectAnswer ? body.includes(opts.expectAnswer) : true;
    }
  } else {
    const firstFaq = page.locator("button, summary").filter({ hasText: "？" }).first();
    if (await firstFaq.count()) {
      await firstFaq.click();
      await page.waitForTimeout(350);
      faqVerified = true;
    }
  }

  // Try clicking a rule citation / source page trigger (e.g. "原書" or "第 ... 頁")
  let sourceTriggerClicked = false;
  let pdfHref = null;
  const sourceBtn = page.locator("button, a").filter({ hasText: /查看原書|原書第|PDF/ }).first();
  if (await sourceBtn.count()) {
    await sourceBtn.click();
    await page.waitForTimeout(800);
    sourceTriggerClicked = true;
  }
  const pdfLink = page.locator('a[href*=".pdf"]').first();
  if (await pdfLink.count()) {
    pdfHref = await pdfLink.getAttribute("href");
  }

  await page.screenshot({ path: opts.screenshot, fullPage: false });
  await browser.close();

  const summary = {
    url,
    heading,
    faqVerified,
    sourceTriggerClicked,
    pdfHref,
    sourceImageStatuses: sourceImageStatuses.slice(0, 5),
    pageErrors,
    screenshot: opts.screenshot,
    status: pageErrors.length === 0 && Boolean(heading) && faqVerified ? "PASS" : "FAIL",
  };
  console.log(JSON.stringify(summary, null, 2));
  process.exit(summary.status === "PASS" ? 0 : 1);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
