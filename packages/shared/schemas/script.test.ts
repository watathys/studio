import { describe, expect, it } from "vitest";
import { getAnthropicEnv } from "../env";
import { GenerateScriptInputSchema, HookSchema, countWords, isResearchedFormat } from "./script";

describe("HookSchema", () => {
  const ok = { letter: "A", formula: "Surprising Fact", spoken: "Japan's chicken exists because of bones.", on_screen: "Chicken war", score: 4 };

  it("accepts a valid hook", () => {
    expect(HookSchema.safeParse(ok).success).toBe(true);
  });
  it("limits spoken to 10 words and on_screen to 6", () => {
    expect(HookSchema.safeParse({ ...ok, spoken: "a b c d e f g h i j k" }).success).toBe(false);
    expect(HookSchema.safeParse({ ...ok, on_screen: "a b c d e f g" }).success).toBe(false);
    expect(countWords("a b c d e f g h i j")).toBe(10);
  });
  it("scores 1-5 only", () => {
    expect(HookSchema.safeParse({ ...ok, score: 0 }).success).toBe(false);
    expect(HookSchema.safeParse({ ...ok, score: 6 }).success).toBe(false);
    expect(HookSchema.safeParse({ ...ok, score: 3.5 }).success).toBe(false);
  });
});

describe("GenerateScriptInputSchema", () => {
  const base = { format: "story", lengthS: 45, styleSlug: "lantern-pro" };
  it("needs an idea or a pasted script", () => {
    expect(GenerateScriptInputSchema.safeParse(base).success).toBe(false);
    expect(GenerateScriptInputSchema.safeParse({ ...base, idea: "KitKat" }).success).toBe(true);
    expect(GenerateScriptInputSchema.safeParse({ ...base, pastedScript: "Hello." }).success).toBe(true);
  });
  it("keeps length within 30-60s", () => {
    expect(GenerateScriptInputSchema.safeParse({ ...base, idea: "x", lengthS: 90 }).success).toBe(false);
  });
});

describe("isResearchedFormat", () => {
  it("researches story, explainer and brand but not howto", () => {
    expect(["story", "explainer", "brand"].every((f) => isResearchedFormat(f as "story"))).toBe(true);
    expect(isResearchedFormat("howto")).toBe(false);
  });
});

describe("getAnthropicEnv", () => {
  it("only needs the Anthropic key", () => {
    expect(getAnthropicEnv({ ANTHROPIC_API_KEY: "k" }).ANTHROPIC_API_KEY).toBe("k");
    expect(() => getAnthropicEnv({})).toThrowError(/ANTHROPIC_API_KEY/);
  });
});
