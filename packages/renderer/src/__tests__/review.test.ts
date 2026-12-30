import { describe, expect, it } from "vitest";
import { filmShotList, notesForHook, shotAt } from "@lore/shared";
import { FRAME_H, FRAME_W, hitmapAt } from "../hitmap";
import { buildPlan, scenePlanOf } from "../lantern-pro/plan";
import { SAMPLES } from "../samples";
import { HIT_SLOP_PX, locate, reviewTimeline } from "../review";

const list = SAMPLES[0]!.shotList;

describe("review timeline", () => {
  it("matches the renderer's own timeline, hook first and then the body", () => {
    const tl = reviewTimeline(list, "B");
    const own = buildPlan(list, "B").timeline;
    expect(tl.totalFrames).toBe(own.totalFrames);
    expect(tl.shots.map((s) => [s.id, s.a, s.b])).toEqual(own.shots.map((p) => [p.shot.id, p.a, p.b]));
    expect(tl.shots[0]!.part).toBe("hook_B");
    expect(shotAt(tl, tl.hookFrames)?.part).toBe("body");
  });

  it("shows a body note on every hook, at the same moment of the body", () => {
    const a = reviewTimeline(list, "A");
    const c = reviewTimeline(list, "C");
    const body = a.shots.find((s) => s.part === "body")!;
    const note = { id: "n", renderId: "r", hook: "A" as const, frame: body.a + 5, x: 0.5, y: 0.5, w: null, h: null, shotId: body.id, objectId: null, note: "x", kind: "pin" as const, status: "open" as const, createdAt: "2026-12-03T10:00:00Z" };
    const onC = notesForHook([note], { A: a, C: c }, "C");
    expect(onC[0]!.frame).toBe(c.shots.find((s) => s.id === body.id)!.a + 5);
  });
});

describe("a film built in code", () => {
  const film = filmShotList({
    look: "style-short", hook: "A", seconds: 6, hookWords: 1,
    shots: [{ id: "diary", start: 0, end: 2, what: "A dad opens a diary" }, { id: "dog", start: 2, end: 6, what: "A dog eats" }],
    words: [{ w: "Hi", s: 0, e: 1.8, p: "." }, { w: "there", s: 2.1, e: 5.7, p: "." }],
  });
  it("has a timeline, and says which shot a click is in but not on what", () => {
    expect(reviewTimeline(film, "A")).toMatchObject({ totalFrames: 180, hookFrames: 60, shots: [{ id: "diary", a: 0, b: 60 }, { id: "dog", a: 60, b: 180 }] });
    expect(locate(film, "A", 59, 0.5, 0.5)).toEqual({ shotId: "diary", object: null });
    expect(locate(film, "A", 60, 0.5, 0.5)).toEqual({ shotId: "dog", object: null });
    expect(locate(film, "A", 500, 0.5, 0.5).shotId).toBe("dog");
  });
});

describe("locate (the /api/hit lookup)", () => {
  const planner = { slug: "lantern-pro", plan: (l: typeof list, h: "A") => scenePlanOf(buildPlan(l, h), (() => null) as never) };
  const plan = buildPlan(list, "A");
  const placed = plan.timeline.shots.find((s) => s.shot.cast.length >= 1)!;
  const frame = Math.floor((placed.a + placed.b) / 2);
  const objects = hitmapAt(planner, list, "A", frame).objects;
  const target = objects.filter((o) => o.kind === "character").sort((p, q) => q.box.w * q.box.h - p.box.w * p.box.h)[0]!;

  it("names the shot on screen", () => {
    expect(locate(list, "A", frame, 0.5, 0.5).shotId).toBe(placed.shot.id);
  });

  it("returns the object under the click", () => {
    const found = locate(list, "A", frame, (target.box.x + target.box.w / 2) / FRAME_W, (target.box.y + target.box.h / 2) / FRAME_H);
    expect(found.object).not.toBeNull();
    expect(objects.map((o) => o.id)).toContain(found.object!.id);
  });

  it("forgives a click that just misses an object, but not one far away", () => {
    const justLeft = Math.max(0, target.box.x - HIT_SLOP_PX / 2);
    if (target.box.x - justLeft > 0) {
      const near = locate(list, "A", frame, justLeft / FRAME_W, (target.box.y + target.box.h / 2) / FRAME_H);
      expect(near.object).not.toBeNull();
    }
    let empty: { x: number; y: number } | null = null;
    for (let y = 0; y < FRAME_H && !empty; y += 60) {
      for (let x = 0; x < FRAME_W && !empty; x += 60) {
        const d = (o: (typeof objects)[number]) => Math.hypot(Math.max(o.box.x - x, 0, x - (o.box.x + o.box.w)), Math.max(o.box.y - y, 0, y - (o.box.y + o.box.h)));
        if (objects.every((o) => d(o) > HIT_SLOP_PX * 2)) empty = { x, y };
      }
    }
    expect(empty).not.toBeNull();
    expect(locate(list, "A", frame, empty!.x / FRAME_W, empty!.y / FRAME_H).object).toBeNull();
  });
});
