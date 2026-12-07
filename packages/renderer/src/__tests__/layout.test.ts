import { describe, expect, it } from "vitest";
import type { Shot } from "@lore/shared";
import { BOARD_CLEARANCE, clearBoards, layoutShot, visibleCrowd } from "../lantern-pro/layout";
import { CROWD_MIN_CAMERA_DIST } from "../lantern-pro/crowds";
import { SET_SPECS } from "../lantern-pro/sets";
import { cameraAtProgress, EASE_KEEP } from "../lantern-pro/camera";
import { glide } from "../engine/moves";
import { SIGN_BACK_DEPTH, panePlacement } from "../lantern-pro/sign-geometry";
import { LIGHT_LOOKS } from "../lantern-pro/lighting";

const base = (over: Partial<Shot>): Shot => ({
  id: "t1", part: "body", start: 0, end: 2, set: "living_room_kotatsu_xmas", light: "night",
  cast: [{ char: "mom", pose: "rest", face: "neutral", at: [0.75, -2.6] }],
  camera: { move: "push", framing: "medium", intensity: 0.5 }, ...over,
});

describe("people stand >= 0.5 m in front of boards", () => {
  it("clearBoards pushes a person out from the wall", () => {
    expect(clearBoards(0.7, -2.6, [{ x: [0.5, 1.0], z: -2.68 }])).toBeCloseTo(-2.68 + BOARD_CLEARANCE);
    expect(clearBoards(-1.5, -2.6, [{ x: [0.5, 1.0], z: -2.68 }])).toBe(-2.6); // not in front of the board: untouched
  });

  it("every set: anyone cast in front of a board ends >= 0.5 m from it", () => {
    for (const set of SET_SPECS.filter((s) => s.boards?.length)) {
      for (const b of set.boards!) {
        const x = (b.x[0] + b.x[1]) / 2;
        const l = layoutShot(base({ set: set.id, cast: [{ char: "mom", pose: "rest", face: "neutral", at: [x, b.z + 0.05] }] }), 0);
        expect(l.cast[0]!.at[2] - b.z, `${set.id} board at x ${b.x}`).toBeGreaterThanOrEqual(BOARD_CLEARANCE - 1e-9);
      }
    }
  });

  it("everyone is inside the stage and nobody overlaps", () => {
    const l = layoutShot(base({ set: "office_bright", cast: [
      { char: "mom", pose: "rest", face: "neutral", at: [9, 9] },
      { char: "dad", pose: "rest", face: "neutral", at: [9, 9] },
    ] }), 0);
    const s = l.set.stage;
    for (const c of l.cast) {
      expect(c.at[0]).toBeGreaterThanOrEqual(s.x[0]); expect(c.at[0]).toBeLessThanOrEqual(s.x[1]);
      expect(c.at[2]).toBeGreaterThanOrEqual(s.z[0]); expect(c.at[2]).toBeLessThanOrEqual(s.z[1]);
    }
    expect(Math.abs(l.cast[0]!.at[0] - l.cast[1]!.at[0]) + Math.abs(l.cast[0]!.at[2] - l.cast[1]!.at[2])).toBeGreaterThan(0.4);
  });
});

describe("crowd cards are never closer than 2.6 m to the camera", () => {
  const streetShots = SET_SPECS.filter((s) => !s.indoor).map((s) => s.id);
  it.each(streetShots)("%s", (set) => {
    for (const crowd of ["street_shoppers", "street_commuters", "street_tourists"]) {
      for (const framing of ["wide", "medium", "close"] as const) {
        const shot = base({ id: `${set}-${crowd}-${framing}`, set, light: "day", crowd, camera: { move: "pull_out", framing, intensity: 1 },
          cast: [{ char: "mom", pose: "rest", face: "neutral", at: [0, -6] }] });
        const l = layoutShot(shot, 1);
        for (let k = 0; k <= 10; k++) {
          const u = k / 10, cam = cameraAtProgress(l.camera, u).pos;
          for (let t = 0; t < 12; t += 1.5) {
            for (const { at } of visibleCrowd(l, t, cam as [number, number, number])) {
              expect(Math.hypot(at[0] - cam[0], 1.1 - cam[1], at[2] - cam[2])).toBeGreaterThanOrEqual(CROWD_MIN_CAMERA_DIST);
            }
          }
        }
      }
    }
  });

  it("a stroller that walks into the camera is dropped, not drawn", () => {
    const l = layoutShot(base({ set: "street_tokyo_night", light: "night", crowd: "street_shoppers", cast: [] }), 0);
    const p = l.crowd[0]!;
    const near: [number, number, number] = [p.x + 0.5, 1.6, p.z];
    expect(visibleCrowd({ ...l, crowd: [p], cast: [] }, 0, near).find((v) => v.person === p)).toBeUndefined();
  });
});

describe("camera: one named move, linear in real time with gentle easing", () => {
  it("the progress curve never surges, slows and surges (monotonic, speed never near zero or spiking)", () => {
    const speeds: number[] = [];
    for (let i = 0; i < 100; i++) speeds.push((glide((i + 1) / 100, EASE_KEEP) - glide(i / 100, EASE_KEEP)) * 100);
    expect(Math.min(...speeds)).toBeGreaterThan(0.6); // 0.6x of the average speed at the ends: never parks
    expect(Math.max(...speeds)).toBeLessThan(1.7);
    for (let i = 1; i < speeds.length; i++) { // unimodal: speeds up then slows down, no second surge
      const rising = speeds[i]! >= speeds[i - 1]! - 1e-9;
      if (!rising) { for (let j = i; j < speeds.length; j++) expect(speeds[j]!).toBeLessThanOrEqual(speeds[j - 1]! + 1e-9); break; }
    }
  });

  it("every cut turns the camera by >= 30 deg of yaw", () => {
    for (const set of SET_SPECS) {
      const a = layoutShot(base({ id: "x1", set: set.id, light: "day", cast: [] }), 0).camera;
      const b = layoutShot(base({ id: "x2", set: set.id, light: "day", cast: [], camera: { move: "pull_out", framing: "wide", intensity: 0.5 } }), 1).camera;
      expect(Math.abs((a.b.yaw + a.a.yaw) / 2 - (b.b.yaw + b.a.yaw) / 2), set.id).toBeGreaterThanOrEqual(30);
    }
  });

  it("the camera stays inside the set", () => {
    for (const set of SET_SPECS) for (const framing of ["wide", "medium", "close", "insert"] as const) {
      const l = layoutShot(base({ set: set.id, light: "day", camera: { move: "pull_out", framing, intensity: 1 }, cast: [] }), 1);
      for (const u of [0, 0.5, 1]) {
        const c = cameraAtProgress(l.camera, u);
        expect(c.pos[2], `${set.id} ${framing}`).toBeLessThanOrEqual(set.camZMax + 1e-6);
        expect(Math.abs(c.pos[0]), `${set.id} ${framing}`).toBeLessThanOrEqual(set.camXMax + 1e-6);
      }
    }
  });
});

describe("panes sit in front of their backing boxes", () => {
  it("a pane clears the front face of its backing box", () => {
    expect(panePlacement(SIGN_BACK_DEPTH)).toBeGreaterThan(SIGN_BACK_DEPTH / 2);
    expect(panePlacement(0.2)).toBeGreaterThan(0.1);
  });
});

describe("boards in dim rooms are unlit", () => {
  it("lights never darken a self-lit board: every look keeps the card light a gain >= 1", () => {
    for (const l of Object.values(LIGHT_LOOKS)) expect(l.gain).toBeGreaterThanOrEqual(1);
  });
});
