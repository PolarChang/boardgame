import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
process.env.MEETING_PRODUCTION_ACCEPTANCE = "1";
export default defineConfig({
  ...base,
  webServer: undefined,
  projects: [{ name: "desktop", use: { viewport: { width: 1440, height: 900 } } }],
  use: { ...base.use, baseURL: "https://boardgame-olive.vercel.app" },
  outputDir: "../../tmp/meeting-verification/production/results",
  reporter: [["list"], ["html", { outputFolder: "../../tmp/meeting-verification/production/report", open: "never" }], ["json", { outputFile: "../../tmp/meeting-verification/production/results.json" }]],
});
