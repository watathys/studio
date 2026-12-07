import { defineConfig } from "vitest/config";

// Several tests run ffmpeg (mixing, joining clips); on a busy machine they need more than vitest's 5 s.
export default defineConfig({ test: { testTimeout: 60_000, hookTimeout: 60_000 } });
