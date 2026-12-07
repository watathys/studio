import { describe, expect, it } from "vitest";
import { HOOK_LETTERS, type Resolution, type ShotList } from "@lore/shared";
import { validShotList, withShot } from "@lore/shared/fixtures";
import { canonicalJson, clipPlan, videoFrames } from "../clips";
import { buildPlan } from "../lantern-pro/plan";
import { layoutShot } from "../lantern-pro/layout";
import { konbiniStory } from "../samples";

const opts: { packVersion: string; resolution: Resolution } = { packVersion: "lantern-pro-2:style-1", resolution: "540x960" };
const keys = (list: ShotList, hook: (typeof HOOK_LETTERS)[number], o = opts) => Object.fromEntries(clipPlan(list, hook, o).map((c) => [c.shotId, c.key]));
const bodyIds = (list: ShotList) => list.shots.filter((s) => s.part === "body").map((s) => s.id);

describe("clipPlan", () => {
  it("covers every frame of the video exactly once, hook shots first, then the shared body", () => {
    const list = validShotList();
    const plan = clipPlan(list, "C", opts);
    expect(plan.map((c) => c.shotId)).toEqual(["C1", "C2", "C3", ...bodyIds(list)]);
    expect(plan[0]!.from).toBe(0);
    for (let i = 1; i < plan.length; i++) expect(plan[i]!.from).toBe(plan[i - 1]!.to + 1);
    expect(plan.at(-1)!.to + 1).toBe(videoFrames(list, "C"));
    expect(plan.reduce((n, c) => n + c.frames, 0)).toBe(videoFrames(list, "C"));
  });

  it("hook shots are drawn by their own hook, body shots by the variant being planned", () => {
    const plan = clipPlan(validShotList(), "D", opts);
    expect(plan.filter((c) => c.part === "hook_D").every((c) => c.hook === "D")).toBe(true);
    expect(plan.filter((c) => c.part === "body").every((c) => c.hook === "D")).toBe(true);
  });
});

describe("clip keys", () => {
  it("a body shot has the same key under all five hooks, so it is rendered once", () => {
    const list = validShotList();
    const byHook = HOOK_LETTERS.map((l) => keys(list, l));
    for (const id of bodyIds(list)) expect(new Set(byHook.map((k) => k[id])).size, id).toBe(1);
    // ...and hook shots have their own.
    expect(byHook[0]!.A1).not.toBe(byHook[1]!.B1);
  });

  it("stays the same when a hook is longer or shorter (the body just starts later)", () => {
    const list = validShotList();
    const longer: ShotList = { ...list, hookLength: { ...list.hookLength, B: 120 } };
    const a = keys(list, "B");
    const b = keys(longer, "B");
    for (const id of bodyIds(list)) expect(b[id], id).toBe(a[id]);
    // Frame numbers do move, which is exactly what the plan reports.
    expect(clipPlan(longer, "B", opts).find((c) => c.shotId === "b1")!.from).toBe(120);
  });

  it("changes when the pack version or the resolution changes", () => {
    const list = validShotList();
    const base = keys(list, "A");
    expect(keys(list, "A", { ...opts, packVersion: "lantern-pro-3:style-1" }).b1).not.toBe(base.b1);
    expect(keys(list, "A", { ...opts, packVersion: "lantern-pro-2:style-2" }).b1).not.toBe(base.b1);
    expect(keys(list, "A", { ...opts, resolution: "1080x1920" }).b1).not.toBe(base.b1);
  });

  it("changing one shot re-renders that shot, and only the others that depend on it", () => {
    const list = validShotList();
    const before = keys(list, "A");
    const after = keys(withShot(list, "b4", { set: "cafe" }), "A");
    const changed = Object.keys(before).filter((id) => before[id] !== after[id]);
    expect(changed).toEqual(["b4"]);
  });

  it("a whip into the next shot changes this shot's last frames, so it changes this shot's key", () => {
    const list = validShotList();
    const before = keys(list, "A");
    const after = keys(withShot(list, "b5", { transition: "whip" }), "A");
    const changed = Object.keys(before).filter((id) => before[id] !== after[id]).sort();
    expect(changed).toEqual(["b4", "b5"]);
  });

  it("a match cut continues the previous shot's camera, so it depends on it (and on the one before that)", () => {
    const list = validShotList();
    const matched = withShot(withShot(list, "b3", { transition: "match" }), "b4", { transition: "match" });
    const before = keys(matched, "A");
    const after = keys(withShot(matched, "b2", { camera: { move: "pull", framing: "wide", intensity: 0.1 } }), "A");
    const changed = Object.keys(before).filter((id) => before[id] !== after[id]).sort();
    expect(changed).toEqual(["b2", "b3", "b4"]);
  });

  it("changing the caption words under a shot changes that shot only", () => {
    const list = validShotList();
    const edited: ShotList = { ...list, captions: list.captions.map((c) => (!c.part && c.w === "word6" ? { ...c, w: "other" } : c)) };
    const before = keys(list, "A");
    const after = keys(edited, "A");
    const changed = Object.keys(before).filter((id) => before[id] !== after[id]);
    expect(changed.length).toBeGreaterThan(0);
    expect(changed.every((id) => id.startsWith("b"))).toBe(true);
    expect(changed.length).toBeLessThanOrEqual(4);
  });

  it("is a sha256 hex string and does not depend on key order", () => {
    expect(keys(validShotList(), "A").b1).toMatch(/^[0-9a-f]{64}$/);
    expect(canonicalJson({ b: 1, a: [{ d: 1, c: 2 }] })).toBe(canonicalJson({ a: [{ c: 2, d: 1 }], b: 1 }));
  });
});

describe("a body shot looks the same under every hook", () => {
  it("camera and layout of each body shot do not depend on how many shots the hook has", () => {
    // Real catalog ids, and hooks with different shot counts: that used to shift the body's shot index,
    // and with it the camera side and the whip direction.
    // Hook B loses its last shot (the one before it runs on), so B has one shot fewer than the others.
    const hookB = konbiniStory.shots.filter((s) => s.part === "hook_B");
    const dropped = hookB.at(-1)!;
    const list: ShotList = {
      ...konbiniStory,
      shots: konbiniStory.shots.filter((s) => s.id !== dropped.id).map((s) => (s.id === hookB.at(-2)!.id ? { ...s, end: dropped.end } : s)),
    };
    const perHook = HOOK_LETTERS.map((l) => list.shots.filter((s) => s.part === `hook_${l}`).length);
    expect(new Set(perHook).size, "hooks of different lengths").toBeGreaterThan(1);
    const plans = HOOK_LETTERS.map((l) => buildPlan(list, l));
    // (The shift is real: the same body shot under the global index would be drawn from another side.)
    const b1 = list.shots.find((s) => s.part === "body")!;
    expect(JSON.stringify(layoutShot(b1, 4).camera)).not.toBe(JSON.stringify(layoutShot(b1, 5).camera));
    const body = (plan: ReturnType<typeof buildPlan>) =>
      plan.layouts.filter((l) => l.shot.part === "body").map((l) => JSON.stringify([l.shot.id, l.camera, l.cast.map((c) => c.at), l.crowd.length]));
    for (const p of plans) expect(body(p)).toEqual(body(plans[0]!));
    // Whips follow the shot's place in its own part too.
    const whips = (plan: ReturnType<typeof buildPlan>) => plan.whips.filter((w) => w.at >= plan.timeline.hookFrames).map((w) => w.dir);
    for (const p of plans) expect(whips(p)).toEqual(whips(plans[0]!));
  });
});
