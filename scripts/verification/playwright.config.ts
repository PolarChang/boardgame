import { defineConfig } from "@playwright/test";

const port = Number(process.env.VERIFICATION_CALIBRATION_PORT ?? 3026);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("Invalid fixture port");
const origin = "http://127.0.0.1:" + port;

export default defineConfig({
  testDir: ".",
  testMatch: "*.e2e.ts",
  testIgnore: ["integration.e2e.ts", "model.e2e.ts", "pdf.e2e.ts", "inventory.e2e.ts"],
  workers: 1,
  retries: 0,
  forbidOnly: true,
  timeout: 45000,
  expect: { timeout: 10000 },
  globalTimeout: 300000,
  outputDir: "../../tmp/verification/results",
  reporter: [["list"], ["html", { outputFolder: "../../tmp/verification/report", open: "never" }], ["json", { outputFile: "../../tmp/verification/results.json" }]],
  use: { baseURL: origin, trace: "retain-on-failure", screenshot: "only-on-failure", serviceWorkers: "block" },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 900 } } },
    { name: "mobile", use: { viewport: { width: 390, height: 844 } } },
  ],
  webServer: { command: "node scripts/verification/server.mjs", cwd: "../..", url: origin, reuseExistingServer: false, timeout: 120000 },
});
