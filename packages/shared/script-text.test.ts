import { describe, expect, it } from "vitest";
import { bodyToLines, draftProblems, freeLetters, lettersFor, linesToBody, reletter } from "./script-text";

describe("bodyToLines", () => {
  it("makes one line per row", () => {
    expect(bodyToLines("First line.\n\nSecond line.\n")).toEqual([{ line: "First line." }, { line: "Second line." }]);
  });

  it("splits a pasted paragraph at sentence ends but not at decimals or abbreviations of one letter", () => {
    expect(bodyToLines("It cost 3.5 dollars. Dickens sold it in the street! Why? Because it worked.").map((l) => l.line)).toEqual([
      "It cost 3.5 dollars.",
      "Dickens sold it in the street!",
      "Why?",
      "Because it worked.",
    ]);
  });

  it("keeps the source link of a line that did not change", () => {
    const prev = [{ line: "Dickens sold chapters.", source_url: "https://example.com/a" }];
    expect(bodyToLines("dickens  sold chapters.\nNew line.", prev)).toEqual([
      { line: "dickens sold chapters.", source_url: "https://example.com/a" },
      { line: "New line." },
    ]);
  });

  it("round-trips with linesToBody", () => {
    const lines = [{ line: "One." }, { line: "Two." }];
    expect(bodyToLines(linesToBody(lines))).toEqual(lines);
  });

  it("returns nothing for blank text", () => {
    expect(bodyToLines("  \n \n")).toEqual([]);
  });
});

describe("hook letters", () => {
  it("counts from A", () => {
    expect(lettersFor(3)).toEqual(["A", "B", "C"]);
    expect(lettersFor(9)).toHaveLength(5);
  });
  it("lists the free letters", () => {
    expect(freeLetters(["A", "C"])).toEqual(["B", "D", "E"]);
  });
});

describe("draftProblems", () => {
  const hook = (letter: "A" | "B" | "C", spoken: string, on_screen = "") => ({ letter, formula: "Own words", spoken, on_screen });

  it("is empty for a usable draft", () => {
    expect(draftProblems({ hooks: [hook("A", "A short hook.")], body: "One line." })).toEqual([]);
  });

  it("asks for a body and for hooks", () => {
    expect(draftProblems({ hooks: [], body: " " })).toEqual(["Write or paste the body of the script.", "Add at least one hook."]);
  });

  it("names the hook that is too long, empty or repeated", () => {
    const long = "one two three four five six seven eight nine ten eleven";
    const problems = draftProblems({ hooks: [hook("A", long), hook("B", ""), hook("C", "Same.")], body: "x." });
    expect(problems).toEqual(["Hook 1 is 11 words. Keep it to 10 so it fits the first 3 seconds.", "Hook 2 is empty."]);
    expect(draftProblems({ hooks: [hook("A", "Same."), hook("B", "same.")], body: "x." })).toEqual(["Two hooks say the same thing. Make them different."]);
  });
});

describe("hook helpers", () => {
  it("re-letters in order after one is removed", () => {
    expect(reletter([{ letter: "A" as const }, { letter: "C" as const }, { letter: "D" as const }]).map((h) => h.letter)).toEqual(["A", "B", "C"]);
  });
});
