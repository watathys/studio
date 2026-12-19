import { describe, expect, it } from "vitest";
import { scriptFromText, scriptToText } from "./script-box";

const lines = [
  { line: "In 1910 soda fountains sold syrup by the glass.", source_url: "https://example.com/a" },
  { line: "Most of it was sugar and one flavour." },
];

describe("script box", () => {
  it("puts one sentence on each line and reads it back unchanged", () => {
    const text = scriptToText(lines);
    expect(text).toBe("In 1910 soda fountains sold syrup by the glass.\nMost of it was sugar and one flavour.");
    expect(scriptFromText(text, lines)).toEqual(lines);
  });

  it("keeps a source only on lines whose words did not change, and drops blank lines", () => {
    const edited = "In 1910 soda fountains sold syrup by the glass.  \n\n  A line I wrote myself.\r\n";
    expect(scriptFromText(edited, lines)).toEqual([lines[0], { line: "A line I wrote myself." }]);

    const changed = "In 1911 soda fountains sold syrup by the glass.";
    expect(scriptFromText(changed, lines)).toEqual([{ line: changed }]);
  });

  it("reads an empty box as no lines", () => {
    expect(scriptFromText(" \n \n", lines)).toEqual([]);
  });
});
