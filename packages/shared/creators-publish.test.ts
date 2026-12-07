import { describe, expect, it } from "vitest";
import { MAX_PUBLISHED_STILLS, pickEvenly, planPublish, slugify, StyleSlugSchema } from "./creators-publish";

describe("slugify", () => {
  it("makes url-safe words", () => {
    expect(slugify("Paper Lanterns!")).toBe("paper-lanterns");
    expect(slugify("  Café  Noir – 2D ")).toBe("cafe-noir-2d");
    expect(slugify("---")).toBe("");
  });
  it("never ends in a dash after cutting", () => {
    const s = slugify("a".repeat(39) + " bbb");
    expect(s.length).toBeLessThanOrEqual(40);
    expect(s.endsWith("-")).toBe(false);
  });
});

describe("StyleSlugSchema", () => {
  it("accepts good slugs", () => expect(StyleSlugSchema.safeParse("paper-lanterns").success).toBe(true));
  it.each(["ab", "Bad", "a--b", "-a-b", "new", "lore", "x".repeat(41), "a_b_c"])("refuses %s", (s) => {
    expect(StyleSlugSchema.safeParse(s).success).toBe(false);
  });
});

describe("pickEvenly", () => {
  it("keeps everything when it fits", () => expect(pickEvenly([1, 2, 3], 5)).toEqual([1, 2, 3]));
  it("spreads, keeping first and last", () => {
    expect(pickEvenly([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 4)).toEqual([0, 3, 6, 9]);
    expect(pickEvenly([1, 2, 3], 1)).toEqual([1]);
  });
});

const base = { creatorId: "c1", submissionId: "s1", styleSlug: "paper", version: 2 };
const out = (f: string) => `c1/s1/out/${f}`;

describe("planPublish", () => {
  it("maps stills, preview and references to their destinations", () => {
    const p = planPublish({
      ...base,
      samplePaths: [out("a.png"), out("b.jpg")],
      previewPath: out("preview.mp4"),
      referencePaths: [out("references/market.png")],
    });
    expect(p.stills).toEqual([
      { from: out("a.png"), to: "paper/v2/a.png", contentType: "image/png" },
      { from: out("b.jpg"), to: "paper/v2/b.jpg", contentType: "image/jpeg" },
    ]);
    expect(p.preview).toEqual({ from: out("preview.mp4"), to: "paper/v2/preview.mp4", contentType: "video/mp4" });
    expect(p.references).toEqual([
      { from: out("references/market.png"), to: "paper/v2/references/market.png", contentType: "image/png" },
    ]);
  });

  it("publishes at most the cap, and renames clashing names", () => {
    const many = Array.from({ length: 30 }, (_, i) => out(`s${i}.png`));
    expect(planPublish({ ...base, samplePaths: many, previewPath: null, referencePaths: [] }).stills).toHaveLength(MAX_PUBLISHED_STILLS);
    const clash = planPublish({ ...base, samplePaths: [out("a/x.png"), out("b/x.png")], previewPath: null, referencePaths: [] });
    expect(new Set(clash.stills.map((s) => s.to)).size).toBe(2);
  });

  it.each([
    ["another creator", "c2/s1/out/a.png"],
    ["another submission", "c1/s2/out/a.png"],
    ["outside out/", "c1/s1/pack.zip"],
    ["traversal", "c1/s1/out/../../c2/s1/out/a.png"],
  ])("refuses a file from %s", (_n, path) => {
    expect(() => planPublish({ ...base, samplePaths: [path], previewPath: null, referencePaths: [] })).toThrow(/not a file of this submission/);
  });

  it("refuses the wrong kind of file", () => {
    expect(() => planPublish({ ...base, samplePaths: [out("a.mp4")], previewPath: null, referencePaths: [] })).toThrow(/not a supported/);
    expect(() => planPublish({ ...base, samplePaths: [], previewPath: out("p.png"), referencePaths: [] })).toThrow(/not a supported/);
    expect(() => planPublish({ ...base, samplePaths: [], previewPath: null, referencePaths: [out("x.svg")] })).toThrow(/not a supported/);
  });
});
