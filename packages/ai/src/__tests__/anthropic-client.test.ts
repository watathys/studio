import { expect, it } from "vitest";
import { longestWait } from "../clients/anthropic";

it("waits longer for a longer answer, never the ten minutes of the SDK, unless it searches the web", () => {
  expect(longestWait({ max_tokens: 800 })).toBe(120_000);
  expect(longestWait({ max_tokens: 14_000 })).toBe(210_000);
  expect(longestWait({ max_tokens: 4000, tools: [{ type: "web_search_20250305", name: "web_search" }] })).toBe(600_000);
});
