import { defineConfig } from "vitest/config";

// The render check starts Chrome and bundles with webpack: give it room.
export default defineConfig({ test: { include: ["src/**/*.test.ts"], environment: "node", testTimeout: 30_000, hookTimeout: 120_000 } });
