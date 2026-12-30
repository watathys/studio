import { describe, expect, it } from "vitest";
import { countSentences, lineProblems, targetBodyWords, validateScript, hasSignOff } from "../script/validate";

const lineOfWords = (n: number) => `${Array.from({ length: n - 1 }, () => "word").join(" ")} end.`;

describe("targetBodyWords", () => {
  it("uses 3.7 words/s minus the 3 s hook", () => {
    expect(targetBodyWords(45)).toBe(155);
    expect(targetBodyWords(30)).toBe(100);
  });
});

describe("countSentences", () => {
  it("counts one sentence", () => {
    expect(countSentences("2.6 billion sold.")).toBe(1);
    expect(countSentences("Sound familiar?")).toBe(1);
    expect(countSentences("They waited... and then it happened.")).toBe(1);
  });
  it("counts two", () => {
    expect(countSentences("No bone. Juicy thigh meat.")).toBe(2);
  });
});

describe("lineProblems", () => {
  it("knows 'at the end of' is not a goodbye", () => {
    expect(hasSignOff("Take the quiz at the end of the episode.")).toBe(false);
    expect(hasSignOff("The end.")).toBe(true);
  });

  it("flags sign-offs, narrated pictures, long lines and double sentences", () => {
    expect(lineProblems("And that's the market lore.", "L")).not.toEqual([]);
    expect(lineProblems("Follow for more.", "L")).not.toEqual([]);
    expect(lineProblems("As you can see, the store is huge.", "L")).not.toEqual([]);
    expect(lineProblems("One. Two.", "L")).not.toEqual([]);
    expect(lineProblems(lineOfWords(30), "L")).not.toEqual([]);
  });
  it("passes a clean line", () => {
    expect(lineProblems("Konbini sold about half of Japan's fried chicken.", "L")).toEqual([]);
  });
});

describe("validateScript", () => {
  const url = "https://example.com/a";
  const body = (n: number, source?: string) =>
    Array.from({ length: n }, () => ({ line: lineOfWords(10), ...(source ? { source_url: source } : {}) }));

  it("accepts a sourced script on target", () => {
    expect(validateScript(body(15, url), { lengthS: 45, requireSources: true, allowedUrls: new Set([url]) })).toEqual([]);
  });

  it("rejects a wrong word count", () => {
    const out = validateScript(body(5, url), { lengthS: 45, requireSources: true });
    expect(out.join()).toMatch(/Total is 50 words/);
  });

  it("requires source_url on researched formats and only accepts searched URLs", () => {
    expect(validateScript(body(15), { lengthS: 45, requireSources: true }).join()).toMatch(/missing source_url/);
    const out = validateScript(body(15, "https://made.up/x"), {
      lengthS: 45,
      requireSources: true,
      allowedUrls: new Set([url]),
    });
    expect(out.join()).toMatch(/not returned by the web search/);
  });

  it("does not need sources for how-to formats", () => {
    expect(validateScript(body(15), { lengthS: 45, requireSources: false })).toEqual([]);
  });

  it("knows a sign-off from an ordinary end", () => {
    expect(hasSignOff("At the end, you can ask for a quiz about what you heard.")).toBe(false);
    expect(hasSignOff("And that's the end.")).toBe(true);
    expect(hasSignOff("The end!")).toBe(true);
  });
});
