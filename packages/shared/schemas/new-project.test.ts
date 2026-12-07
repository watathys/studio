import { describe, expect, it } from "vitest";
import { IdeaStepSchema, titleFromIdea } from "./new-project";

describe("titleFromIdea", () => {
  it("uses the first sentence", () => {
    expect(titleFromIdea("Why the Dickens serials were sold in the street. Include the price.")).toBe("Why the Dickens serials were sold in the street");
  });
  it("cuts a long idea at a word", () => {
    const t = titleFromIdea("a ".repeat(100) + "end");
    expect(t.length).toBeLessThanOrEqual(81);
    expect(t.endsWith("…")).toBe(true);
  });
  it("never returns an empty title", () => {
    expect(titleFromIdea("...")).toBe("Untitled");
  });
});

describe("IdeaStepSchema", () => {
  it("accepts a normal idea", () => {
    expect(IdeaStepSchema.safeParse({ idea: "The history of the storyboard" }).success).toBe(true);
  });
  it("refuses empty and over-long ideas", () => {
    expect(IdeaStepSchema.safeParse({ idea: "  " }).success).toBe(false);
    expect(IdeaStepSchema.safeParse({ idea: "x".repeat(1001) }).success).toBe(false);
  });
});
