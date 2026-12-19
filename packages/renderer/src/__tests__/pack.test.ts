import { describe, expect, it } from "vitest";
import { StyleCatalogSchema, StylePackDataSchema, validateShotList } from "@lore/shared";
import { CATALOG } from "../lantern-pro/catalog";
import { GUIDE_MD } from "../lantern-pro/guide";
import { SET_SPECS } from "../lantern-pro/sets";
import { PROP_SPECS } from "../lantern-pro/props";
import { CHARACTERS } from "../lantern-pro/characters";
import { CROWD_DEFS } from "../lantern-pro/crowds";
import { POSES, FACES } from "../lantern-pro/poses";
import { MOVE_BUILDERS } from "../lantern-pro/camera";
import { SAMPLES } from "../samples";
import { HOOKS } from "../samples/build";
import { buildTimeline } from "../timeline";
import { FIRST_PARTY_STYLE_DATA } from "../style-data";

const CATALOG_OF: Record<string, typeof CATALOG> = Object.fromEntries(FIRST_PARTY_STYLE_DATA.map((s) => [s.slug, s.catalog]));

describe("lantern-pro catalog", () => {
  it("passes the shared catalog schema (stable ids, one-line descriptions)", () => {
    const r = StyleCatalogSchema.safeParse(CATALOG);
    expect(r.success ? [] : r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`)).toEqual([]);
  });

  it("is a valid StylePackData", () => {
    const r = StylePackDataSchema.safeParse({ slug: "lantern-pro", kind: "3d", catalog: CATALOG, guideMd: GUIDE_MD, referenceFrames: [] });
    expect(r.success).toBe(true);
  });

  it("has an entry for every set, character, prop, crowd, pose, face and camera move", () => {
    expect(CATALOG.sets).toHaveLength(SET_SPECS.length);
    expect(CATALOG.characters).toHaveLength(CHARACTERS.length);
    expect(CATALOG.props).toHaveLength(PROP_SPECS.length);
    expect(CATALOG.crowds).toHaveLength(CROWD_DEFS.length);
    expect(CATALOG.poses).toHaveLength(POSES.length);
    expect(CATALOG.faces).toHaveLength(FACES.length);
  });

  it("can draw every camera move it advertises", () => {
    for (const m of CATALOG.cameraMoves) expect(MOVE_BUILDERS[m.id], m.id).toBeTypeOf("function");
  });

  // The samples are look-development demos (short hooks, sparse sets, synthetic captions). They are held to the
  // structural rules: ids exist in the catalog, timing is gapless, no repeats back to back. The planner-quality
  // rules (pace, hook shape, cuts on words, dense frames) apply to what the planner writes, not to these.
  const PLANNER_QUALITY_RULES = new Set<string>([
    "body-pace", "body-shot-too-short", "hook-shot-count", "hook-one-world", "cut-on-word", "body-coverage",
    "flat-light", "empty-frame", "cast-size", "camera-intensity", "close-run", "transition-mismatch",
  ]);
  it.each(SAMPLES.map((s) => [s.id, s.shotList] as const))("sample %s passes the structural validateShotList rules against the pack", (_id, list) => {
    const errors = validateShotList(list, { catalog: CATALOG_OF[list.style ?? "lantern-pro"]! }).filter((e) => !PLANNER_QUALITY_RULES.has(e.rule));
    expect(errors.map((e) => e.message)).toEqual([]);
  });
});

describe("timeline", () => {
  it.each(HOOKS)("hook %s: hook shots first, body offset by hookLength", (h) => {
    const list = SAMPLES[0]!.shotList;
    const tl = buildTimeline(list, h);
    const H = list.hookLength[h];
    const hook = tl.shots.filter((s) => s.shot.part === `hook_${h}`);
    const body = tl.shots.filter((s) => s.shot.part === "body");
    expect(hook[0]!.a).toBe(0);
    expect(hook[hook.length - 1]!.b).toBe(H);
    expect(body[0]!.a).toBe(H);
    expect(tl.totalFrames).toBe(body[body.length - 1]!.b);
    tl.shots.forEach((s, i) => { if (i) expect(s.a).toBe(tl.shots[i - 1]!.b); });
  });
});
