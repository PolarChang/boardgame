import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

export default defineConfig({
  ...base, testMatch:"inventory.e2e.ts",testIgnore:[],timeout:90000,
  outputDir:"../../tmp/verification/inventory/results",
  reporter:[["list"],["html",{outputFolder:"../../tmp/verification/inventory/report",open:"never"}],["json",{outputFile:"../../tmp/verification/inventory/results.json"}]],
  use:{...base.use,baseURL:"http://127.0.0.1:3038",actionTimeout:10000},
  webServer:{command:"node scripts/verification/inventory-server.mjs",cwd:"../..",url:"http://127.0.0.1:3038/api/rules/knowledge/session",reuseExistingServer:false,timeout:120000},
});
