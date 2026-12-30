import { describe, expect, it } from "vitest";
import { aimSeconds, PACE_RULES, paceFor, paceOf } from "../pace";
import { PACK, validShotList } from "./fixtures";
import { validateShotList } from "./index";

const rulesOf = (style: string) => validateShotList({ ...validShotList(), style }, PACK).map((e) => e.rule);

describe("pace", () => {
  it("belongs to the style, and is lively unless said otherwise", () => {
    expect(paceOf("watercolor")).toBe("calm");
    expect(paceOf("rubber-hose")).toBe("calm");
    expect(paceOf("existential")).toBe("calm");
    expect(paceOf("mid-century")).toBe("lively");
    expect(paceOf(undefined)).toBe("lively");
  });

  it("lets a quick list through for a lively style and sends it back for a calm one", () => {
    expect(rulesOf("mid-century")).not.toContain("body-pace");
    expect(rulesOf("watercolor")).toContain("body-pace");
  });

  it("lets a calm picture be one person and one thing, which is too empty for a lively one", () => {
    const list = validShotList();
    const bare = list.shots.map((s) => (s.id === "b2" ? { ...s, crowd: undefined, props: [{ id: s.props?.[0]?.id ?? "crate", at: [0, 0] as [number, number] }], cast: s.cast.slice(0, 1).map((c) => ({ ...c, holds: undefined })), camera: { ...s.camera, framing: "wide" as const } } : s));
    const empty = (style: string) => validateShotList({ ...list, shots: bare, style }, PACK).filter((e) => e.rule === "empty-frame" && e.shots.includes("b2"));
    expect(empty("mid-century")).toHaveLength(1);
    expect(empty("existential")).toHaveLength(0);
  });

  it("follows the topic in every style, but never rushes a calm one", () => {
    expect(paceFor("mid-century", "calm")).toBe("calm");
    expect(paceFor("mid-century", "steady")).toBe("steady");
    expect(paceFor("mid-century", undefined)).toBe("lively");
    expect(paceFor("watercolor", "steady")).toBe("steady");
    expect(paceFor("watercolor", "lively")).toBe("steady");
  });

  it("holds a video to the pace of its topic", () => {
    const rules = (pace: "calm" | "lively") => validateShotList({ ...validShotList(), style: "mid-century", pace }, PACK).map((e) => e.rule);
    expect(rules("lively")).not.toContain("body-pace");
    expect(rules("calm")).toContain("body-pace");
  });

  it("aims inside what the check allows", () => {
    for (const pace of ["lively", "steady", "calm"] as const) {
      const { avg } = PACE_RULES[pace];
      expect(aimSeconds(pace)).toBeGreaterThan(avg[0]);
      expect(aimSeconds(pace)).toBeLessThan(avg[1]);
    }
  });
});
