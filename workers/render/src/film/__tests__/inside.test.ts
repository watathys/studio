import { describe, expect, it } from "vitest";
import { insideOf, isFurniture, type Body, type Solid } from "../../../../../packages/film-kit/film/src/engine/inside";

// The kitchen table of the Bookends film (2026-12-31): the dad stood at z 0.3, between its back edge and its front edge.
const TABLE: Solid = { x0: -0.8, x1: 0.8, y1: 0.76, z0: -0.3, z1: 0.5 };
const dad: Body = { x: 0.12, z: 0.3, half: 0.17, turn: 0, low: 0, crown: 1.72 };

describe("people and furniture", () => {
  it("finds the dad who stands in the middle of the kitchen table", () => {
    expect(insideOf(dad, [TABLE])).toBe(TABLE);
  });
  it("is happy with someone behind the table, in front of it, or beside it", () => {
    for (const at of [{ z: -0.34 }, { z: 0.8 }, { x: 1.1 }]) expect(insideOf({ ...dad, ...at }, [TABLE])).toBeUndefined();
  });
  it("finds someone who sits too far forward, with legs that start above the floor", () => {
    expect(insideOf({ ...dad, z: -0.1, low: 0.5, crown: 1.3 }, [TABLE])).toBe(TABLE);
  });
  it("lets people sit on seats and beds, and stand on steps", () => {
    expect(insideOf(dad, [{ ...TABLE, y1: 0.46 }])).toBeUndefined();
  });
  it("does not take walls, poles, shelves above the head or a whole house for furniture", () => {
    for (const s of [{ ...TABLE, z0: 0.28, z1: 0.32 }, { ...TABLE, x0: 0.05, x1: 0.2 }, { ...TABLE, x0: -5, x1: 5 }]) expect(isFurniture(s)).toBe(false);
    expect(insideOf(dad, [{ ...TABLE, y1: 2.4 }])).toBeUndefined();
  });
  it("knows a round table by its circle, not by its corners", () => {
    const round: Solid = { x0: -0.6, x1: 0.6, y1: 0.75, z0: -0.6, z1: 0.6, round: true };
    expect(insideOf({ ...dad, x: 0, z: 0 }, [round])).toBe(round);
    expect(insideOf({ ...dad, x: 0.62, z: 0.5 }, [round])).toBeUndefined();
  });
});
