import path from "node:path";
import { describe, expect, it } from "vitest";
import { CAST } from "../../../../../packages/film-kit/looks/paper-cutout/parts/cast";
import { figureParts, type FigureSpec } from "../../../../../packages/film-kit/looks/paper-cutout/parts/figure";
import { faceOf, poseOf, type Gesture } from "../../../../../packages/film-kit/looks/paper-cutout/parts/rig";
import { KIT_DIR } from "../paths";

// loaded at run time: the kit's machinery is checked by the kit's own, looser compiler settings
const VIEW = path.resolve(KIT_DIR, "src/flat/view.ts");
type OneNumber = (k: number) => number;
const { stepped, sway, thrown, up } = (await import(VIEW)) as { stepped: OneNumber; thrown: OneNumber; sway: (id: number, t: number, px: number) => number; up: (k: number, y: number) => number };

describe("pieces moved by hand", () => {
  it("move in ten steps a second", () => {
    expect(stepped(1.234)).toBeCloseTo(1.2);
    expect(stepped(1.299)).toBe(stepped(1.21));
  });
  it("start off the page, slide a little too far, and stay where they were put", () => {
    expect(thrown(0)).toBeCloseTo(0);
    expect(Math.max(...Array.from({ length: 20 }, (_, i) => thrown(i / 20)))).toBeGreaterThan(1.01);
    expect(thrown(1)).toBe(1);
    expect(thrown(7)).toBe(1);
    expect([up(0, 1500), up(1, 1500)]).toEqual([expect.closeTo(2400), 1500]);
  });
  it("are never further off their place than was asked", () => {
    for (let i = 0; i < 60; i++) expect(Math.abs(sway(i, i * 0.37, 3))).toBeLessThanOrEqual(3);
  });
});

describe("the people of paper cutout", () => {
  const gesture = (pose: string): Gesture => ({ ...poseOf(pose, false), lean: 0, crouch: 0, head: { a: 0, dx: 0, dy: 0 }, feet: [[0, 0], [0, 0]], face: faceOf("happy"), blink: false });
  const look = { ink: "#26201c", blush: "#df8a6e", nose: "#94593f", mouth: "#9a3a28", head: 1.3, outlineHands: false } as const;
  it.each(Object.entries(CAST))("%s stands on the ground, whole, in every pose", (_, who) => {
    for (const pose of ["rest", "point", "raise", "shrug", "cross"]) {
      const { behind, body, head, front } = figureParts(who as FigureSpec, look, { g: gesture(pose), facing: 1 });
      const points = [...behind, ...body, ...head, ...front].flatMap((s) => s.p);
      expect(points.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y))).toBe(true);
      expect(Math.max(...points.map(([, y]) => y))).toBeLessThan(12);
      expect(Math.min(...points.map(([, y]) => y))).toBeLessThan(-500);
    }
  });
});
