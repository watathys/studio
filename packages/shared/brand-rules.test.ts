import { describe, expect, it } from "vitest";
import { briefSourceUrls, findAvoidedWords, normalizeSourceUrl } from "./brand-rules";

describe("findAvoidedWords", () => {
  it("finds whole words and phrases, ignoring case", () => {
    expect(findAvoidedWords("A Revolutionary new way to game-change", ["revolutionary", "game-changer", "game-change"])).toEqual([
      "revolutionary",
      "game-change",
    ]);
    expect(findAvoidedWords("it is the best  in class", ["best in class"])).toEqual(["best in class"]);
  });
  it("does not match inside another word", () => {
    expect(findAvoidedWords("a secure login", ["cure"])).toEqual([]);
    expect(findAvoidedWords("a cure.", ["cure"])).toEqual(["cure"]);
  });
  it("is safe with characters that mean something in a pattern", () => {
    expect(findAvoidedWords("it costs $5 (really)", ["$5", "(really)"])).toEqual(["$5", "(really)"]);
    expect(findAvoidedWords("anything", [".*", ""])).toEqual([]);
  });
  it("works with accented words", () => {
    expect(findAvoidedWords("das ist über", ["über"])).toEqual(["über"]);
    expect(findAvoidedWords("überall", ["über"])).toEqual([]);
  });
});

describe("source urls", () => {
  it("treats the same page as the same url", () => {
    expect(normalizeSourceUrl("https://Homesodabar.com/pricing/#top")).toBe("https://homesodabar.com/pricing");
  });
  it("lists the pages the facts came from, not founder-written facts", () => {
    const urls = briefSourceUrls({
      facts: [
        { fact: "Sold on Etsy", source: "https://homesodabar.com/" },
        { fact: "Started in 2025", source: null },
      ],
    });
    expect([...urls]).toEqual(["https://homesodabar.com"]);
  });
});
