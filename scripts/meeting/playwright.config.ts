import { defineConfig } from "@playwright/test";
const meetingServer = { command: "node scripts/meeting/server.mjs", cwd: "../..", url: "http://localhost:3031/meet/index.html", reuseExistingServer: false, timeout: 120000 };
const collectionSessionServer = { command: "node scripts/verification/integration-server.mjs", cwd: "../..", url: "http://127.0.0.1:3027/api/collection/session", reuseExistingServer: false, timeout: 120000 };
export default defineConfig({
  testDir: ".", testMatch: "meeting.e2e.ts", workers: 1, retries: 0,
  timeout: 60000, globalTimeout: 300000,
  expect: { timeout: 15000 },
  outputDir: "../../tmp/meeting-verification/results",
  reporter: [["list"], ["html", { outputFolder: "../../tmp/meeting-verification/report", open: "never" }], ["json", { outputFile: "../../tmp/meeting-verification/results.json" }]],
  use: { baseURL: "http://localhost:3031", trace: "off", screenshot: "only-on-failure" },
  projects: [{ name: "desktop", use: { viewport: { width: 1440, height: 900 } } }, { name: "mobile", use: { viewport: { width: 390, height: 844 } } }],
  webServer: process.env.MEETING_SESSION_BACKEND_URL ? [collectionSessionServer, meetingServer] : meetingServer,
});
