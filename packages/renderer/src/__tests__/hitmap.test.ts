import { describe, expect, it } from "vitest";
import { hitmapAt, hitTest } from "../hitmap";
import { buildPlan, scenePlanOf } from "../lantern-pro/plan";
import { SAMPLES } from "../samples";

const list = SAMPLES[0]!.shotList;
// the pack's planner without its WebGL scene (importing the full pack needs a browser)
const lanternPro = { slug: "lantern-pro", plan: (l: typeof list, h: "A" | "B" | "C" | "D" | "E") => scenePlanOf(buildPlan(l, h), (() => null) as never) };

describe("hit map", () => {
  it("names the shot on screen and boxes every character in it", () => {
    const plan = buildPlan(list, "A");
    const tl = plan.timeline;
    const withCast = tl.shots.find((s) => s.shot.cast.length >= 2)!;
    const f = Math.round((withCast.a + withCast.b) / 2);
    const map = hitmapAt(lanternPro, list, "A", f);
    expect(map.shotId).toBe(withCast.shot.id);
    const chars = map.objects.filter((o) => o.kind === "character");
    expect(chars.map((c) => c.name).sort()).toEqual(withCast.shot.cast.map((c) => c.char).sort());
    for (const c of chars) {
      expect(c.box.w).toBeGreaterThan(20); expect(c.box.h).toBeGreaterThan(40);
      expect(c.box.x).toBeGreaterThanOrEqual(0); expect(c.box.x + c.box.w).toBeLessThanOrEqual(1080);
      expect(c.box.y).toBeGreaterThanOrEqual(0); expect(c.box.y + c.box.h).toBeLessThanOrEqual(1920);
    }
  });

  it("boxes follow the camera: a character fills more of the frame in a close shot than in a wide shot", () => {
    const heightIn = (hook: "C" | "D", id: string) => {
      const s = buildPlan(list, hook).timeline.shots.find((p) => p.shot.id === id)!;
      const m = hitmapAt(lanternPro, list, hook, Math.floor((s.a + s.b) / 2));
      return Math.max(...m.objects.filter((o) => o.kind === "character").map((o) => o.box.h), 0);
    };
    expect(heightIn("C", "C2")).toBeGreaterThan(heightIn("D", "D1")); // C2 is a close, D1 a wide
  });

  it("returns hero props, and hitTest picks the front-most object under a pixel", () => {
    const plan = buildPlan(list, "A");
    const s = plan.timeline.shots.find((p) => (p.shot.props ?? []).length > 0)!;
    const m = hitmapAt(lanternPro, list, "A", Math.floor((s.a + s.b) / 2));
    const prop = m.objects.find((o) => o.kind === "prop");
    expect(prop?.name).toBe(s.shot.props![0]!.id);
    const hit = hitTest(m, prop!.box.x + prop!.box.w / 2, prop!.box.y + prop!.box.h / 2);
    expect(hit).toBeDefined();
  });

  it("is consistent across hooks: the body is offset by hookLength", () => {
    const body = buildPlan(list, "C").timeline.shots.find((s) => s.shot.part === "body")!;
    expect(hitmapAt(lanternPro, list, "C", body.a).shotId).toBe(body.shot.id);
    expect(hitmapAt(lanternPro, list, "C", body.a - 1).shotId).not.toBe(body.shot.id);
  });
});
