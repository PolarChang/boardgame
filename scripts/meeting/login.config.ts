import {defineConfig} from "@playwright/test";
import base from "./production.config";
export default defineConfig({
 ...base,testMatch:"login-rejection.e2e.ts",
 outputDir:"../../tmp/meeting-verification/production/login/results",
 reporter:[["list"],["json",{outputFile:"../../tmp/meeting-verification/production/login/results.json"}]],
});
