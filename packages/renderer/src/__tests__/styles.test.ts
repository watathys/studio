import { describe, expect, it, vi } from "vitest";

// Lantern Pro draws into a canvas made when its module loads, which needs a browser. Ink Mill loads for real.
vi.mock("../lantern-pro", () => ({ lanternPro: { slug: "lantern-pro", Composition: () => null } }));

import { DEFAULT_STYLE, FIRST_PARTY_STYLES, styleFor, UnknownStyleError } from "../styles";

describe("styleFor", () => {
  it("draws a list with no recorded style as Lantern Pro, as every list was before", () => {
    expect(DEFAULT_STYLE).toBe("lantern-pro");
    expect(styleFor(undefined).slug).toBe("lantern-pro");
  });

  it("finds each first-party style by the slug the planner recorded", () => {
    expect(styleFor("ink-mill").slug).toBe("ink-mill");
    expect(styleFor("lantern-pro").slug).toBe("lantern-pro");
    for (const slug of FIRST_PARTY_STYLES) expect(typeof styleFor(slug).Composition).toBe("function");
  });

  it("refuses a style it has no drawing code for, instead of drawing it in the wrong one", () => {
    expect(() => styleFor("paper-cut-noir")).toThrow(UnknownStyleError);
    expect(() => styleFor("paper-cut-noir")).toThrow(/paper-cut-noir/);
  });
});
