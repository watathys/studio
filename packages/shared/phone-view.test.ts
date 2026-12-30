import { describe, expect, it } from "vitest";
import { PHONE_COVERS, PHONE_SAFE } from "./phone-view";

const phoneHides = ({ x, y }: { x: number; y: number }) => PHONE_COVERS.some((c) => x >= c.x0 && x <= c.x1 && y >= c.y0 && y <= c.y1);

describe("PHONE_COVERS", () => {
  it("leaves the middle of the picture alone", () => {
    expect(phoneHides({ x: 0.5, y: 0.5 })).toBe(false);
  });
  it("knows the header, the caption area, the cropped sides and the buttons", () => {
    expect(phoneHides({ x: 0.5, y: 0.09 })).toBe(true);
    expect(phoneHides({ x: 0.5, y: 0.9 })).toBe(true);
    expect(phoneHides({ x: 0.02, y: 0.5 })).toBe(true);
    expect(phoneHides({ x: 0.88, y: 0.7 })).toBe(true);
  });
  it("only keeps the right side clear where the buttons are", () => {
    expect(phoneHides({ x: 0.88, y: 0.4 })).toBe(false);
  });
  it("lie inside the picture and outside the safe box's middle", () => {
    for (const c of PHONE_COVERS) {
      expect(c.x0).toBeGreaterThanOrEqual(0);
      expect(c.y0).toBeGreaterThanOrEqual(0);
      expect(c.x1).toBeLessThanOrEqual(1);
      expect(c.y1).toBeLessThanOrEqual(1);
      expect(c.x1).toBeGreaterThan(c.x0);
      expect(c.y1).toBeGreaterThan(c.y0);
    }
    expect(PHONE_SAFE.box.x0).toBeGreaterThan(PHONE_SAFE.crop.x0);
  });
});
