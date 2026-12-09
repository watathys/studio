import { describe, expect, it } from "vitest";
import { FIRST_PARTY_STYLE_DATA } from "../style-data";

describe("FIRST_PARTY_STYLE_DATA", () => {
  it("has a plannable catalog and a guide for every style the renderer can draw", () => {
    expect(FIRST_PARTY_STYLE_DATA.map((s) => s.slug)).toEqual(["lantern-pro", "ink-mill"]);
    for (const s of FIRST_PARTY_STYLE_DATA) {
      expect(s.catalog.sets.length, s.slug).toBeGreaterThanOrEqual(2);
      expect(s.catalog.characters.length, s.slug).toBeGreaterThanOrEqual(1);
      expect(s.guideMd.length, s.slug).toBeGreaterThan(200);
    }
  });
});
