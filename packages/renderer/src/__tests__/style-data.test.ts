import { describe, expect, it } from "vitest";
import { FILM_LOOKS } from "@lore/shared";
import { FILM_STYLE_DATA } from "../film-styles";
import { FIRST_PARTY_STYLE_DATA, offeredStyles, RETIRED_STYLES } from "../style-data";

describe("FIRST_PARTY_STYLE_DATA", () => {
  it("has a plannable catalog and a guide for every style the renderer can draw", () => {
    expect(FIRST_PARTY_STYLE_DATA.map((s) => s.slug)).toEqual(["style-short", "mid-century", "impasto", "existential", "rubber-hose", "paper-pop-up", "stick-figure", "retro-anime", "watercolor", "woodblock", "folk-art", "light-painting", "paper-cutout", "lantern-pro"]);
    for (const s of FIRST_PARTY_STYLE_DATA) {
      expect(s.catalog.sets.length, s.slug).toBeGreaterThanOrEqual(2);
      expect(s.catalog.characters.length, s.slug).toBeGreaterThanOrEqual(1);
      expect(s.guideMd.length, s.slug).toBeGreaterThan(200);
    }
  });
});

describe("FILM_STYLE_DATA", () => {
  it("gives every style a film can be built in a name and a guide to register, and no style twice", () => {
    const slugs = [...FIRST_PARTY_STYLE_DATA, ...FILM_STYLE_DATA].map((s) => s.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs.filter((s) => !RETIRED_STYLES.includes(s)).sort()).toEqual([...FILM_LOOKS].sort());
    for (const s of FILM_STYLE_DATA) expect(s.guideMd.length, s.slug).toBeGreaterThan(200);
  });
});

describe("offeredStyles", () => {
  const row = (slug: string) => ({ slug, name: slug });
  it("never offers a style the renderer cannot draw", () => {
    expect(offeredStyles([row("paper-cut-noir"), row("style-short")]).map((r) => r.slug)).toEqual(["style-short"]);
  });
  it("hides Lantern Pro once Style Short is in the gallery, and offers it until then", () => {
    expect(offeredStyles([row("lantern-pro"), row("style-short")]).map((r) => r.slug)).toEqual(["style-short"]);
    expect(offeredStyles([row("lantern-pro"), row("ink-mill")]).map((r) => r.slug)).toEqual(["lantern-pro"]);
  });
});
