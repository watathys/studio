import { describe, expect, it } from "vitest";
import { drawsWorlds, paceOf, PHONE_SAFE } from "@lore/shared";
import { FRAME } from "../flat/camera";
import { landing, SHEET, sheetAt, tornEdge } from "../cutout/paper";
import { CAST, EXTRAS } from "../cutout/cast";
import { STYLE } from "../cutout/style";
import { TITLE_TOP } from "../cutout/lettering";

describe("torn paper", () => {
  it("runs the whole width, stays near its line, and is never the same twice", () => {
    const edge = tornEdge(SHEET.w, 3);
    expect(edge[0]![0]).toBe(0);
    expect(edge[edge.length - 1]![0]).toBe(SHEET.w);
    expect(edge.every(([x, y]) => Number.isFinite(x) && Math.abs(y) <= SHEET.tear)).toBe(true);
    expect(tornEdge(SHEET.w, 3)).toEqual(edge);
    expect(tornEdge(SHEET.w, 4)).not.toEqual(edge);
  });
});

describe("the sheet between two places", () => {
  it.each([1, -1] as const)("covers the whole frame when the place changes under it, going %s", (dir) => {
    const { y, pic } = sheetAt(0.5, dir);
    expect(y - SHEET.h / 2 + SHEET.tear * 2).toBeLessThanOrEqual(0);
    expect(y + SHEET.h / 2 - SHEET.tear * 2).toBeGreaterThanOrEqual(FRAME.h);
    expect([sheetAt(0.499, dir).pic, pic]).toEqual(["from", "to"]);
  });
  it.each([1, -1] as const)("is off the frame at both ends, going %s", (dir) => {
    for (const u of [0, 1]) {
      const { y } = sheetAt(u, dir);
      expect(y - SHEET.h / 2 >= FRAME.h || y + SHEET.h / 2 <= 0).toBe(true);
    }
  });
});

describe("a piece thrown on the page", () => {
  it("starts away from its place, goes a little too far and settles on it", () => {
    expect(landing(0)).toBeCloseTo(0);
    const steps = Array.from({ length: 21 }, (_, i) => landing(i / 20));
    expect(Math.max(...steps)).toBeGreaterThan(1);
    expect(Math.max(...steps)).toBeLessThan(1.15);
    expect(landing(1)).toBe(1);
    expect(landing(4)).toBe(1);
  });
});

describe("the paper cutout style", () => {
  it("is peaceful, can draw a client's own places, and names everyone once", () => {
    expect(paceOf(STYLE.slug)).toBe("calm");
    expect(drawsWorlds(STYLE.slug)).toBe(true);
    expect(new Set(CAST.map((c) => c.id)).size).toBe(CAST.length);
    expect(EXTRAS).toHaveLength(STYLE.extras);
  });
  it("keeps its titles clear of the phone's own header", () => {
    expect(TITLE_TOP).toBeGreaterThanOrEqual(PHONE_SAFE.box.y0 / FRAME.h);
  });
});
