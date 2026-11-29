import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

export default defineConfig({
  ...base, testMatch:"model.e2e.ts", testIgnore:[], timeout:240000, globalTimeout:900000,
  outputDir:"../../tmp/verification/model/results",
  reporter:[["list"],["html",{outputFolder:"../../tmp/verification/model/report",open:"never"}],["json",{outputFile:"../../tmp/verification/model/results.json"}]],
  use:{...base.use,baseURL:"http://127.0.0.1:3028",actionTimeout:10000},
  webServer:{command:"node scripts/verification/model-server.mjs",cwd:"../..",url:"http://127.0.0.1:3028/api/rules/knowledge/session",reuseExistingServer:false,timeout:120000},
});
