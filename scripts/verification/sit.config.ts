import { defineConfig } from "@playwright/test";
import browser from "./playwright.config";

/**
 * Streamlined System Integration Test (SIT) configuration:
 * - Parallel workers for fast feedback (~30-60s instead of 3+ min serial)
 * - Full core user journeys on desktop + layout-critical journeys on mobile
 * - Isolated fixture server (same adapter as `verify`, does not touch production data)
 */
export default defineConfig({
  webServer: browser.webServer,
  testDir: ".",
  testMatch: "*.e2e.ts",
  testIgnore: ["integration.e2e.ts", "model.e2e.ts", "pdf.e2e.ts", "inventory.e2e.ts"],
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: 0,
  forbidOnly: true,
  timeout: 45000,
  expect: { timeout: 10000 },
  // 92 browser journeys: preserve each 45s test limit; allow setup and the expanded suite time.
  globalTimeout: 240000,
  outputDir: "../../tmp/verification/sit-results",
  reporter: [
    ["list"],
    ["json", { outputFile: "../../tmp/verification/sit-results.json" }],
  ],
  use: {
    baseURL: "http://127.0.0.1:3026",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    serviceWorkers: "block",
  },
  projects: [
    {
      name: "desktop",
      use: { viewport: { width: 1440, height: 900 } },
    },
    {
      name: "mobile",
      testMatch: [
        "flows.e2e.ts",
        "analyzer-profile.e2e.ts",
        "collection-return.e2e.ts",
        "collection-high-priority.e2e.ts",
        "inline-rule-visuals.e2e.ts",
        "music-spotify.e2e.ts",
        "picks-comparison.e2e.ts",
        "plane21-qa-setup.e2e.ts",
        "plane24-reader-ux.e2e.ts",
        "plane25-beginner-guide.e2e.ts",
        "plane26-29.e2e.ts",
        "plane30-34.e2e.ts",
        "plane35-pilot-video.e2e.ts",
        "site-search.e2e.ts",
        "theme-navigation.e2e.ts",
        "public-site-repair.e2e.ts",
      ],
      use: { viewport: { width: 390, height: 844 } },
    },
  ],
});
