import { describe, expect, it } from "vitest";
import { CALM_STYLES } from "@lore/shared";
import { FIRST_PARTY_STYLE_DATA } from "../style-data";
import { buildFlatPlan, type FlatStyle } from "../flat/plan";
import * as samples from "../samples";
import { paceFor, type Pace, type ShotList } from "@lore/shared";
import { clipPlan } from "../clips";
import { plannerFor } from "../planners";
import { DENTIST } from "./fixtures/worlds";
import { existentialStory, midCenturyStory, lightPaintingStory, paperCutoutStory, rubberHoseStory, watercolorStory } from "../samples";
import { wholeSign } from "../flat/direct";
import { STYLE as PAPER_CUTOUT } from "../cutout/style";
import { STYLE as EXISTENTIAL } from "../existential/style";
import { STYLE as LIGHT_PAINTING } from "../light-painting/style";
import { STYLE as MID_CENTURY } from "../midcentury/style";
import { STYLE as RUBBER_HOSE } from "../rubberhose/style";
import { STYLE as WATERCOLOR } from "../watercolor/style";

const HOOKS = ["A", "B", "C", "D", "E"] as const;
const FRAME_S = 1 / 30;
const LOUD = new Set(["whip_x", "whip_y", "slam", "split", "strips", "fall", "spin", "bars", "portal"]);

describe.each([["existential", EXISTENTIAL, existentialStory], ["rubber-hose", RUBBER_HOSE, rubberHoseStory], ["watercolor", WATERCOLOR, watercolorStory], ["light-painting", LIGHT_PAINTING, lightPaintingStory], ["paper-cutout", PAPER_CUTOUT, paperCutoutStory]] as const)("%s is peaceful", (slug, style, list) => {
  const shots = HOOKS.flatMap((h) => buildFlatPlan(style, list, h).shots);

  it("never tilts, and slides slowly between its quiet cuts", () => {
    for (const s of shots) {
      let cuts = 0;
      for (let t = s.a; t + FRAME_S < s.b; t += FRAME_S) {
        const [p, q] = [s.cam(t), s.cam(t + FRAME_S)];
        expect(q.roll).toBe(0);
        const speed = (Math.hypot(p.x - q.x, p.y - q.y) * q.zoom) / FRAME_S;
        if (speed > 1200 || Math.abs(q.zoom / p.zoom - 1) > 0.1) cuts++;
        else expect(speed, `${s.placed.shot.id} at ${(t - s.a).toFixed(2)} s`).toBeLessThan(700);
      }
      expect(cuts, s.placed.shot.id).toBeLessThanOrEqual(1);
    }
  });

  it("changes place softly and nobody drops, skids or spins in", () => {
    for (const s of shots) {
      expect(LOUD.has(s.trans?.kind ?? ""), s.trans?.kind).toBe(false);
      for (const c of s.cast) {
        expect(["there", "walk"]).toContain(c.part.entrance);
        for (const b of c.part.beats) expect(["hop", "double", "shake"]).not.toContain(b.do);
      }
    }
  });

  it("keeps every word of a sign in the picture for as long as it is shown", () => {
    for (const s of shots.filter((q) => q.sign && q.set.board && q.enter !== "match")) {
      for (let t = s.a; t < s.b; t += FRAME_S) if (s.signShown(t)) expect(wholeSign(s.set, s.cam(t)), `${s.placed.shot.id} at ${(t - s.a).toFixed(2)} s`).toBe(true);
    }
  });

  it("tells the planner the same", () => {
    const data = FIRST_PARTY_STYLE_DATA.find((s) => s.slug === slug)!;
    expect(data.guideMd).toMatch(/peaceful style/);
    expect(data.guideMd).not.toMatch(/whips, a slammed card|land hard/);
    expect(data.catalog.cameraMoves.map((m) => m.description).join(" ")).not.toMatch(/fast|snap|shake|whip/i);
  });
});

it("existential only fades, cuts or dims its lights between places", () => {
  const kinds = HOOKS.flatMap((h) => buildFlatPlan(EXISTENTIAL, existentialStory, h).shots).flatMap((s) => (s.trans ? [s.trans.kind] : []));
  expect(kinds.length).toBeGreaterThan(0);
  for (const k of kinds) expect(["dissolve", "signature"]).toContain(k);
});

it("only the calm styles are calm", () => {
  expect(buildFlatPlan(MID_CENTURY, midCenturyStory, "A").pace).toBe("lively");
  for (const s of FIRST_PARTY_STYLE_DATA) expect(/peaceful style/.test(s.guideMd), s.slug).toBe(CALM_STYLES.includes(s.slug));
});

const STORIES = Object.values(samples).filter((v): v is ShotList => !!v && typeof v === "object" && "shots" in v);
const FLAT = await Promise.all(["midcentury", "impasto", "stick", "anime", "woodblock", "folk-art"].map(async (dir) => (await import(`../${dir}/style.ts`)).STYLE as FlatStyle));

describe.each(FLAT.map((s) => [s.slug, s] as const))("%s, a lively style", (slug, style) => {
  const story = STORIES.find((s) => s.style === slug)!;
  const at = (pace: Pace) => HOOKS.flatMap((h) => buildFlatPlan(style, { ...story, pace }, h).shots);

  it("moves gently for a calm topic", () => {
    for (const s of at("calm")) {
      expect(LOUD.has(s.trans?.kind ?? ""), s.trans?.kind).toBe(false);
      if (style.softChanges) expect(style.softChanges).toContain(s.trans?.kind ?? "cut");
      for (const c of s.cast) expect(["there", "walk"]).toContain(c.part.entrance);
      for (let t = s.a; t + FRAME_S < s.b; t += FRAME_S) expect(s.cam(t).roll).toBe(0);
    }
  });

  it("keeps its own drive for a lively one", () => {
    expect(buildFlatPlan(style, { ...story, pace: "lively" }, "A").shots.map((s) => s.trans?.kind)).toEqual(buildFlatPlan(style, story, "A").shots.map((s) => s.trans?.kind));
  });
});

it("a steady video moves more than a calm one", () => {
  const travel = (pace: Pace): number => HOOKS.flatMap((h) => buildFlatPlan(MID_CENTURY, { ...midCenturyStory, pace }, h).shots).reduce((sum, s) => {
    const [p, q] = [s.cam(s.a + (s.b - s.a) * 0.5), s.cam(s.b - FRAME_S)];
    return sum + Math.hypot(p.x - q.x, p.y - q.y) + 1000 * Math.abs(q.zoom / p.zoom - 1);
  }, 0);
  expect(travel("steady")).toBeGreaterThan(travel("calm") * 1.1);
});

it("a clip is drawn again when the pace of its video changes, and old clips keep their key", () => {
  const keys = (l: ShotList) => clipPlan(l, "A", { packVersion: "x", resolution: "540x960" }).map((c) => c.key);
  expect(keys({ ...midCenturyStory, pace: "calm" })).not.toEqual(keys(midCenturyStory));
  expect(keys({ ...midCenturyStory, pace: undefined })).toEqual(keys(midCenturyStory));
});

it("a calm style never gets rushed", () => expect(paceFor("existential", "lively")).toBe("steady"));

describe.each(["style-short", "paper-pop-up"])("%s", (slug) => {
  const char = FIRST_PARTY_STYLE_DATA.find((s) => s.slug === slug)!.catalog.characters[0]!.id;
  const story = { ...midCenturyStory, world: { ...DENTIST, people: [] }, shots: midCenturyStory.shots.map((s) => ({ ...s, set: "dental_room", props: [], crowd: undefined, cast: [{ char, at: [0, 0], pose: "chest", face: "happy" }] })) as ShotList["shots"] };
  /** how far the lens goes inside the shots, metres */
  const travel = (pace: Pace): number => HOOKS.reduce((sum, h) => {
    const list = { ...story, style: slug, pace };
    const plan = plannerFor(list).plan(list, h);
    let [last, went] = [plan.viewAt(0), 0];
    for (let f = 1; f < plan.totalFrames; f++) {
      const now = plan.viewAt(f);
      if (now.shotId === last.shotId) went += Math.hypot(...now.camera.pos.map((v, k) => v - last.camera.pos[k]!));
      last = now;
    }
    return sum + went;
  }, 0);

  it("moves its camera less for a calm topic", () => expect(travel("calm")).toBeLessThan(travel("lively") * 0.95));
});
