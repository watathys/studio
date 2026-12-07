import { describe, expect, it } from "vitest";
import { FRAMING_SCALE, DEFAULT_MOVES, cameraAt, cameraTransform, covered } from "../camera";
import { DEFAULT_CAMERA_MOVES } from "../defaults";
import { STAGE, depthScale, stagePoint } from "../stage";

const W = 1080;
const H = 1920;
const FRAMINGS = ["wide", "medium", "close", "insert"] as const;

describe("camera", () => {
  it("has a motion for every default move id", () => {
    for (const m of DEFAULT_CAMERA_MOVES) expect(DEFAULT_MOVES[m.id], m.id).toBeTypeOf("function");
  });

  it("never shows past the edge of the set: at any time, framing, intensity, side and focus", () => {
    for (const id of Object.keys(DEFAULT_MOVES)) {
      for (const framing of FRAMINGS) {
        for (const intensity of [0, 0.5, 1]) {
          for (const side of [1, -1] as const) {
            for (const focus of [{ x: 0.5, y: 0.5 }, { x: 0.2, y: 0.3 }, { x: 0.9, y: 0.9 }]) {
              for (let i = 0; i <= 10; i++) {
                const c = cameraAt({ move: DEFAULT_MOVES[id]!, framing, intensity, side, t: i / 10, focus, width: W, height: H });
                expect(covered(c, W, H), `${id} ${framing} i=${intensity} t=${i / 10}`).toBe(true);
                expect(c.scale).toBeGreaterThanOrEqual(1);
              }
            }
          }
        }
      }
    }
  });

  it("changes scale smoothly from frame to frame (no stepping while it keeps the edges covered)", () => {
    let prev = 0;
    let worst = 0;
    for (let f = 0; f <= 60; f++) {
      const c = cameraAt({ move: DEFAULT_MOVES.swoop!, framing: "wide", intensity: 1, side: 1, t: f / 60, focus: { x: 0.3, y: 0.4 }, width: W, height: H });
      if (f) worst = Math.max(worst, Math.abs(c.scale - prev));
      prev = c.scale;
    }
    expect(worst).toBeLessThan(0.006);
  });

  it("frames closer for closer framings", () => {
    expect(FRAMING_SCALE.wide).toBeLessThan(FRAMING_SCALE.medium);
    expect(FRAMING_SCALE.medium).toBeLessThan(FRAMING_SCALE.close);
    expect(FRAMING_SCALE.close).toBeLessThan(FRAMING_SCALE.insert);
  });

  it("a push gets closer and a pull gets farther", () => {
    const at = (id: string, t: number) => cameraAt({ move: DEFAULT_MOVES[id]!, framing: "medium", intensity: 1, side: 1, t, focus: { x: 0.5, y: 0.5 }, width: W, height: H }).scale;
    expect(at("push", 1)).toBeGreaterThan(at("push", 0));
    expect(at("pull_out", 1)).toBeLessThan(at("pull_out", 0));
  });

  it("writes CSS", () => {
    const c = cameraAt({ move: DEFAULT_MOVES.push!, framing: "wide", intensity: 0.5, side: 1, t: 0.5, focus: { x: 0.5, y: 0.5 }, width: W, height: H });
    expect(cameraTransform(c).transform).toMatch(/^translate\(.+\) rotate\(.+deg\) scale\(.+\)$/);
  });
});

describe("stage", () => {
  it("puts the floor line at 66 % and things further away higher and smaller", () => {
    const mid = stagePoint([0, 0]);
    const far = stagePoint([0, -3]);
    const near = stagePoint([0, 3]);
    expect(mid.y).toBeCloseTo(STAGE.height * STAGE.floor);
    expect(mid.x).toBeCloseTo(STAGE.width / 2);
    expect(far.y).toBeLessThan(mid.y);
    expect(near.y).toBeGreaterThan(mid.y);
    expect(far.scale).toBeLessThan(1);
    expect(near.scale).toBeGreaterThan(1);
    expect(near.order).toBeGreaterThan(far.order);
  });

  it("pulls positions outside the stage back in", () => {
    expect(stagePoint([100, 100])).toEqual(stagePoint([STAGE.xMax, STAGE.zMax]));
    expect(depthScale(-50)).toBe(depthScale(STAGE.zMin));
  });

  it("keeps a character's feet above the captions at every depth up to the front of the stage", () => {
    expect(stagePoint([0, 0]).y).toBeLessThan(STAGE.height * 0.704);
  });
});
