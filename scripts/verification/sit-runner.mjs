import { spawn, execFileSync } from "node:child_process";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "../..");
const serverUrl = "http://127.0.0.1:3026";
const startupTimeoutMs = 120_000;

function killTree(pid) {
  if (!pid) return;
  try {
    if (process.platform === "win32") {
      execFileSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" });
    } else {
      process.kill(-pid, "SIGTERM");
    }
  } catch {
    // Process already exited.
  }
}

async function waitForServer(url, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (res.status < 500) return;
    } catch {
      // Server still booting.
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`SIT server did not become ready at ${url} within ${timeoutMs}ms`);
}

const server = spawn(process.execPath, ["scripts/verification/server.mjs"], {
  cwd: root,
  stdio: "inherit",
  windowsHide: true,
  detached: process.platform !== "win32",
});

let exitCode = 1;
const cleanup = () => killTree(server.pid);
process.on("SIGINT", () => {
  cleanup();
  process.exit(130);
});
process.on("SIGTERM", () => {
  cleanup();
  process.exit(143);
});

try {
  await waitForServer(serverUrl, startupTimeoutMs);
  const extraArgs = process.argv.slice(2);
  exitCode = await new Promise((done, reject) => {
    const pw = spawn(
      process.execPath,
      [
        "node_modules/@playwright/test/cli.js",
        "test",
        "--config",
        "scripts/verification/sit.config.ts",
        ...extraArgs,
      ],
      { cwd: root, stdio: "inherit", windowsHide: true }
    );
    pw.on("error", reject);
    pw.on("exit", (code) => done(code ?? 1));
  });
} finally {
  cleanup();
}

process.exit(exitCode);
