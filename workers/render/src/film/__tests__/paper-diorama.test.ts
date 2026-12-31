import path from "node:path";
import { describe, expect, it } from "vitest";
import { lookDir } from "../paths";

// loaded at run time: the kit's code is checked by the kit's own, looser compiler settings
const part = (file: string): string => path.resolve(lookDir("paper-diorama"), "parts", file);
interface Cue { at: number; to?: readonly [number, number]; pace?: number; do?: string; face?: string; turn?: number }
interface Where { x: number; z: number; heading: number; walk: number; stride: number }
interface View { x: number; y: number; z: number; span: number; yaw: number; pitch: number; beyond: number }
const { whereAt, actAt } = (await import(part("act.ts"))) as {
  whereAt: (start: readonly [number, number], cues: readonly Cue[], t: number) => Where;
  actAt: (cues: readonly Cue[], w: Where, o: { holds: boolean; right: 1 | -1; seed: number }, t: number) => { turn: number; arms: { hand: readonly [number, number] }[] };
};
const { begun } = (await import(part("geom.ts"))) as { begun: (rows: readonly number[], at: (r: number) => number, t: number) => number };
const { drift, mixView, glideTime } = (await import(part("camera.ts"))) as {
  drift: (move: string, v: View, s: number, dur: number, much: number, side: 1 | -1) => View;
  mixView: (a: View, b: View, u: number, stays: boolean) => View;
  glideTime: (dur: number, stays: boolean) => number;
};

describe("the people of paper diorama", () => {
  const cues: Cue[] = [{ at: 1, to: [2, 0], pace: 1 }, { at: 5, to: [2, 3], pace: 1 }];
  it("stand still until they are sent somewhere, and stay where they arrive", () => {
    expect(whereAt([0, 0], cues, 0.5)).toMatchObject({ x: 0, z: 0, walk: 0 });
    expect(whereAt([0, 0], cues, 4)).toMatchObject({ x: 2, z: 0, walk: 0 });
    expect(whereAt([0, 0], cues, 60)).toMatchObject({ x: 2, z: 3, walk: 0 });
  });
  it("never jump, also when a new walk begins before the last one is over", () => {
    const hurried: Cue[] = [{ at: 0, to: [3, 0] }, { at: 1, to: [0, 2] }];
    const places = Array.from({ length: 200 }, (_, i) => whereAt([0, 0], hurried, i / 30));
    const steps = places.slice(1).map((p, i) => Math.hypot(p.x - places[i]!.x, p.z - places[i]!.z));
    expect(Math.max(...steps)).toBeLessThan(0.09);
  });
  it("are never seen from their thin side while they walk across", () => {
    expect(Math.abs(whereAt([0, 0], cues, 2).heading)).toBeLessThan(1);
  });
  it("keep what a cue leaves out", () => {
    const rows: Cue[] = [{ at: 0, do: "wave", turn: 1 }, { at: 2, face: "happy" }], still = whereAt([0, 0], rows, 5);
    expect(actAt(rows, still, { holds: false, right: 1, seed: 3 }, 5).turn).toBe(1);
  });
});

describe("the flight over the paper land", () => {
  const view = (x: number, span: number): View => ({ x, y: 1, z: 0, span, yaw: 0.2, pitch: 0.6, beyond: 0 });
  it("knows which row has begun", () => {
    expect([-1, 0, 1.5, 9].map((t) => begun([0, 1, 2], (r) => r, t))).toEqual([-1, 0, 1, 2]);
  });
  it("starts and lands exactly on its two views", () => {
    expect(mixView(view(0, 5), view(6.6, 8), 0, false)).toMatchObject({ x: 0, span: 5 });
    expect(mixView(view(0, 5), view(6.6, 8), 1, false)).toMatchObject({ x: 6.6, span: 8 });
  });
  it("has landed before its shot is over", () => {
    for (const long of [1, 2, 4, 9]) for (const stays of [true, false]) expect(glideTime(long, stays)).toBeLessThan(long * 0.7);
  });
  it.each(["push", "pull_out", "crane_down", "crane_up", "tilt_reveal", "orbit", "track", "swoop", "punch_in"])("moves gently in a %s", (move) => {
    const at = Array.from({ length: 121 }, (_, i) => drift(move, view(0, 5), i / 30, 4, 0.5, 1));
    expect(Math.max(...at.slice(1).map((v, i) => Math.abs(v.x - at[i]!.x) + Math.abs(v.span - at[i]!.span)))).toBeLessThan(0.12);
  });
});
