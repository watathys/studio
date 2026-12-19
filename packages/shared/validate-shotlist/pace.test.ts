import { describe, expect, it } from "vitest";
import { aimSeconds, PACE_RULES, paceOf } from "../pace";
import { PACK, validShotList } from "./fixtures";
import { validateShotList } from "./index";

const rulesOf = (style: string) => validateShotList({ ...validShotList(), style }, PACK).map((e) => e.rule);

describe("pace", () => {
  it("belongs to the style, and is lively unless said otherwise", () => {
    expect(paceOf("watercolor")).toBe("calm");
    expect(paceOf("rubber-hose")).toBe("calm");
    expect(paceOf("mid-century")).toBe("lively");
    expect(paceOf(undefined)).toBe("lively");
  });

  it("lets a quick list through for a lively style and sends it back for a calm one", () => {
    expect(rulesOf("mid-century")).not.toContain("body-pace");
    expect(rulesOf("watercolor")).toContain("body-pace");
  });

  it("aims inside what the check allows", () => {
    for (const pace of ["lively", "calm"] as const) {
      const { avg } = PACE_RULES[pace];
      expect(aimSeconds(pace)).toBeGreaterThan(avg[0]);
      expect(aimSeconds(pace)).toBeLessThan(avg[1]);
    }
  });
});
