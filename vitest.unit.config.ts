import { defineConfig } from "vitest/config";
import path from "path";

/**
 * Fast unit-test configuration for pure logic, parsers, caching, auth/session,
 * and API boundary tests — runs in Node without jsdom overhead.
 * UI flows are covered by Playwright SIT (`npm run sit`).
 */
export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    setupFiles: ["./src/test/node-setup.ts"],
    include: [
      "src/lib/**/*.test.ts",
      "src/app/api/**/*.test.ts",
      "src/meeting-service/**/*.test.ts",
      "scripts/**/*.test.ts",
    ],
    exclude: ["**/node_modules/**", "**/tmp/**", "**/*.e2e.ts", "**/*.test.tsx"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
