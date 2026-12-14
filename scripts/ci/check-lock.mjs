import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";

const manifest = JSON.parse(readFileSync("package.json", "utf8"));
const root = JSON.parse(readFileSync("package-lock.json", "utf8")).packages?.[""];
if (!root) throw new Error("Missing package-lock.json root entry");

// npm ci may accept removed dependencies or compatible range changes.
for (const group of ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"]) {
  if (!isDeepStrictEqual(manifest[group] ?? {}, root[group] ?? {})) {
    throw new Error(`Lock mismatch in ${group}. Run npm install --package-lock-only and review the diff.`);
  }
}

// Ask the same npm that launched this script to validate the resolved tree.
// Isolate even the dry run from the developer's installed modules.
const cwd = mkdtempSync(join(tmpdir(), "boardgame-lock-"));
try {
  for (const file of ["package.json", "package-lock.json"]) {
    copyFileSync(file, join(cwd, file));
  }
  execFileSync(process.execPath, [
    process.env.npm_execpath, "ci", "--dry-run", "--ignore-scripts", "--no-audit", "--no-fund", "--loglevel=error",
  ], { cwd, stdio: ["ignore", "ignore", "inherit"] });
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
