// Playwright owns the fixture process and refuses to reuse another workspace.
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const result = spawnSync(process.execPath, [
  "node_modules/@playwright/test/cli.js", "test",
  "--config", "scripts/verification/sit.config.ts",
  ...process.argv.slice(2),
], { cwd: resolve(import.meta.dirname, "../.."), stdio: "inherit", windowsHide: true });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
