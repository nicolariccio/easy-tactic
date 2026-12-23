import { defineConfig } from "vitest/config";

// The browser tests in e2e/ are run by Playwright, not by Vitest.
export default defineConfig({ test: { include: ["tests/**/*.test.ts"] } });
