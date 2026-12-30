import { describe, expect, it } from "vitest";
import { swapLine } from "../script-box";

describe("putting other words in the place of a line", () => {
  it("changes only that line, and can put it back", () => {
    const script = "He opened the shop.\n  It sold 900 cakes. \nThen it rained.";
    const fixed = swapLine(script, "It sold 900 cakes.", "It sold out.");
    expect(fixed).toBe("He opened the shop.\nIt sold out.\nThen it rained.");
    expect(swapLine(fixed, "It sold out.", "It sold 900 cakes.")).toContain("900 cakes");
  });

  it("does not touch a line that only contains the words", () => {
    expect(swapLine("It sold 900 cakes. Then more.", "It sold 900 cakes.", "x")).toBe("It sold 900 cakes. Then more.");
  });
});
