import { describe, expect, it } from "vitest";
import { LANTERN_PRO_FACES, LANTERN_PRO_POSES, paceOf, type ShotList } from "@lore/shared";
import { CAST as EXISTENTIAL_CAST } from "../existential/cast";
import { phrases } from "../existential/Lettering";
import { STYLE as EXISTENTIAL } from "../existential/style";
import { actAt, gestureOf, nextPose, type Accent, type Entrance, type Part } from "../flat/act";
import { FRAME, toScreen } from "../flat/camera";
import { figureParts } from "../flat/figure";
import { buildFlatPlan, castBox, flatViewAt, type FlatStyle } from "../flat/plan";
import { PROP_BY_ID } from "../flat/props";
import { faceOf, poseOf } from "../flat/rig";
import { fitText } from "../flat/text";
import { FRAMES, transitionAt, type Transition, type TransKind } from "../flat/transitions";
import { CAST as IMPASTO_CAST } from "../impasto/cast";
import { STYLE as IMPASTO } from "../impasto/style";
import { CAST as MID_CENTURY_CAST } from "../midcentury/cast";
import { LOOK } from "../midcentury/palette";
import { STYLE as MID_CENTURY } from "../midcentury/style";
import { plannerFor } from "../planners";
import { existentialStory, folkArtStory, impastoStory, lightPaintingStory, midCenturyStory, paperCutoutStory, retroAnimeStory, rubberHoseStory, stickFigureStory, watercolorStory, woodblockStory } from "../samples";
import { CAST as ANIME_CAST } from "../anime/cast";
import { ANIME_LOOK } from "../anime/look";
import { STYLE as RETRO_ANIME } from "../anime/style";
import { CUTOUT_LOOK } from "../cutout/look";
import { STYLE as PAPER_CUTOUT } from "../cutout/style";
import { FOLK_ART_LOOK } from "../folk-art/look";
import { STYLE as FOLK_ART } from "../folk-art/style";
import { LIGHT_PAINTING_LOOK } from "../light-painting/look";
import { STYLE as LIGHT_PAINTING } from "../light-painting/style";
import { energy, flow, waves } from "../light-painting/threads";
import { limb, type Pt } from "../flat/geom";
import type { Look } from "../flat/look";
import { MID_CENTURY_LOOK } from "../midcentury/look";
import { RUBBER_HOSE_LOOK } from "../rubberhose/look";
import { STYLE as RUBBER_HOSE } from "../rubberhose/style";
import { STICK_LOOK } from "../stick/look";
import { STYLE as STICK_FIGURE } from "../stick/style";
import { WATERCOLOR_LOOK } from "../watercolor/look";
import { STYLE as WATERCOLOR } from "../watercolor/style";
import { WOODBLOCK_LOOK } from "../woodblock/look";
import { STYLE as WOODBLOCK } from "../woodblock/style";

const HOOKS = ["A", "B", "C", "D", "E"] as const;
const STYLES: readonly (readonly [string, FlatStyle, ShotList])[] = [["mid-century", MID_CENTURY, midCenturyStory], ["impasto", IMPASTO, impastoStory], ["existential", EXISTENTIAL, existentialStory],
  ["rubber-hose", RUBBER_HOSE, rubberHoseStory], ["stick-figure", STICK_FIGURE, stickFigureStory],
  ["watercolor", WATERCOLOR, watercolorStory], ["retro-anime", RETRO_ANIME, retroAnimeStory], ["woodblock", WOODBLOCK, woodblockStory],
  ["folk-art", FOLK_ART, folkArtStory], ["light-painting", LIGHT_PAINTING, lightPaintingStory], ["paper-cutout", PAPER_CUTOUT, paperCutoutStory]];

describe.each(STYLES)("%s plan", (slug, style, list) => {
  it("is the planner the app picks for the style's lists", () => {
    const own = buildFlatPlan(style, list, "A");
    expect(plannerFor(list).plan(list, "A").totalFrames).toBe(own.totalFrames);
    expect(list.style).toBe(slug);
  });

  it.each(HOOKS)("hook %s: somebody's face, or the sign, is in frame all through every shot with people", (hook) => {
    for (const s of buildFlatPlan(style, list, hook).shots) {
      if (!s.cast.length) continue;
      for (let t = s.a + 0.6; t < s.b; t += 0.1) {
        const cam = s.cam(t);
        const face = s.cast.some((c) => {
          const b = castBox(c, t - s.a);
          const [x, y] = toScreen(cam, b.x + b.w / 2, b.y + b.h * 0.14);
          return x > 0 && x < FRAME.w && y > 0 && y < FRAME.h * 0.8;
        });
        expect(face || (!!s.sign && s.signShown(t)), `${s.placed.shot.id} at ${(t - s.a).toFixed(1)} s`).toBe(true);
      }
    }
  });

  it.each(HOOKS)("hook %s: opens on the sign's words when there is a sign", (hook) => {
    for (const s of buildFlatPlan(style, list, hook).shots) {
      if (!s.sign) continue;
      expect(s.signShown(s.a), s.placed.shot.id).toBe(true);
    }
  });

  it.each(HOOKS)("hook %s: changes the picture all the time", (hook) => {
    for (const s of buildFlatPlan(style, list, hook).shots) {
      for (let t = s.a; t + 0.2 < s.b; t += 0.1) {
        const [p, q] = [s.cam(t), s.cam(t + 0.2)];
        const camera = Math.hypot(p.x - q.x, p.y - q.y) * q.zoom + Math.abs(p.roll - q.roll) * 900 + Math.abs(p.zoom - q.zoom) * 500;
        const acting = s.cast.some((c) => JSON.stringify(actAt(c.part, t - s.a)) !== JSON.stringify(actAt(c.part, t + 0.2 - s.a)));
        expect(camera > 0.5, `${s.placed.shot.id} camera`).toBe(true);
        expect(acting || !s.cast.length, `${s.placed.shot.id} acting`).toBe(true);
      }
    }
  });

  it.each(HOOKS)("hook %s: never repeats a transition back to back, and uses many", (hook) => {
    const kinds = buildFlatPlan(style, list, hook).shots.filter((s) => s.enter === "trans" || s.enter === "cut").map((s) => s.trans?.kind ?? "cut");
    const changes = buildFlatPlan(style, list, hook).shots.filter((s) => s.trans).map((s) => s.trans!.kind);
    if (style.softChanges && paceOf(style.slug) !== "lively") { // a peaceful style that wants only a few quiet ways, over and over
      for (const k of kinds) expect(style.softChanges).toContain(k);
      return;
    }
    changes.forEach((k, i) => expect(k).not.toBe(changes[i - 1]));
    expect(new Set(kinds).size).toBeGreaterThanOrEqual(Math.min(5, kinds.length - 1));
  });

  it("never creeps in: a closer view comes from a cut or a fast move", () => {
    for (const s of buildFlatPlan(style, list, "A").shots) {
      const step = 0.1;
      let slow = 0;
      for (let t = s.a + step; t < s.b; t += step) {
        const grown = s.cam(t).zoom / s.cam(t - step).zoom - 1;
        slow = grown > 0.0005 && grown < 0.02 ? slow + step : 0;
        expect(slow, s.placed.shot.id).toBeLessThan(0.45);
      }
    }
  });

  it("makes the same film from the same list", () => {
    const film = () => { const p = buildFlatPlan(style, list, "B"); return JSON.stringify(p.shots.map((s) => [s.trans, s.cast.map((c) => c.part), s.cam(s.a + 0.7)])); };
    expect(film()).toBe(film());
  });

  it("gives the hit map everyone and everything in the shot", () => {
    const plan = buildFlatPlan(style, list, "A");
    for (const s of plan.shots) expect(flatViewAt(plan, s.placed.a).objects).toHaveLength(s.cast.length + s.props.length);
  });

  it("refuses a place or person it does not have", () => {
    const broken = (change: (s: ShotList["shots"][number]) => ShotList["shots"][number]): ShotList => ({ ...list, shots: list.shots.map((s) => (s.part === "hook_A" ? change(s) : s)) });
    expect(() => buildFlatPlan(style, broken((s) => ({ ...s, set: "moon_base" })), "A")).toThrow(/moon_base/);
    expect(() => buildFlatPlan(style, broken((s) => ({ ...s, cast: s.cast.map((c) => ({ ...c, char: "nobody" })) })), "A")).toThrow(/nobody/);
  });
});

/** Everything that can be checked about a canvas look without a canvas. */
function checkLook<S>(look: Look<S>, style: FlatStyle): void {
  const lights = ["day", "golden", "dusk", "night"] as const;
  expect(Object.keys(look.cast).sort()).toEqual(Object.keys(style.heights).sort());
  expect(look.extras).toHaveLength(style.extras);
  for (const spec of [...Object.values(look.cast).map((c) => c.spec), ...look.extras]) {
    for (const pose of LANTERN_PRO_POSES) for (const face of LANTERN_PRO_FACES) for (const facing of [-1, 1] as const) {
      const g = look.parts(spec, { g: gestureOf(pose.id, face.id), facing, holds: PROP_BY_ID.phone! }, "night");
      const all = [...g.behind, ...g.body, ...g.head, ...g.front];
      if (!all.every((s) => s.p.length > 2 && s.p.flat().every(Number.isFinite))) throw new Error(`${pose.id} ${face.id}: not a drawable shape`);
      for (const s of all) if (!/^#[0-9a-f]{6}$/i.test(look.color(s, "person", "night"))) throw new Error(`no paint for ${s.c}`);
    }
  }
  for (const set of Object.values(style.sets)) for (const s of [...set.bg, ...set.back, ...set.mid, ...(set.board?.idle ?? [])]) {
    expect(s.p.flat().every(Number.isFinite), `${set.id} ${s.c}`).toBe(true);
    for (const light of lights) expect(look.color(s, "set", light), `${set.id} ${s.c} ${light}`).toMatch(/^#[0-9a-f]{6}$/i);
  }
}
describe("every canvas look", () => {
  it("draws all its people in every pose and face, and has paint for every place in every light", () => {
    checkLook(MID_CENTURY_LOOK, MID_CENTURY);
    checkLook(RUBBER_HOSE_LOOK, RUBBER_HOSE);
    checkLook(STICK_LOOK, STICK_FIGURE);
    checkLook(WATERCOLOR_LOOK, WATERCOLOR);
    checkLook(ANIME_LOOK, RETRO_ANIME);
    checkLook(WOODBLOCK_LOOK, WOODBLOCK);
    checkLook(FOLK_ART_LOOK, FOLK_ART);
    checkLook(LIGHT_PAINTING_LOOK, LIGHT_PAINTING);
    checkLook(CUTOUT_LOOK, PAPER_CUTOUT);
  }, 60_000);
});

describe("threads of light", () => {
  it("share the same light out over a longer line, and never go dark", () => {
    expect(energy(100)).toBe(1);
    expect(energy(900)).toBeLessThan(energy(600));
    expect(energy(1e6)).toBeGreaterThan(0.2);
  });
  it("follow a form the long way, closer together at its edges", () => {
    const threads = flow({ x0: 0, y0: 0, x1: 100, y1: 400 }, 9, 0, 0);
    expect(threads).toHaveLength(9);
    for (const p of threads) expect(p[p.length - 1]![1] - p[0]![1]).toBe(400);
    const x = threads.map((p) => p.reduce((s, q) => s + q[0], 0) / p.length);
    expect(x[1]! - x[0]!).toBeLessThan(x[5]! - x[4]!);
  });
  it("lie flatter and closer on the water towards the horizon", () => {
    const w = waves(1000, 1900, 0, 1080, 20, 1.3, 2);
    expect(w.every(({ p }) => p.flat().every(Number.isFinite))).toBe(true);
    const mid = w.map(({ p }) => p.reduce((s, q) => s + q[1], 0) / p.length);
    expect(mid[2]! - mid[0]!).toBeLessThan(mid[19]! - mid[17]!);
  });
});

describe("limb", () => {
  it("has no loop on the inside of a sharp bend", () => {
    const turn = (a: Pt, b: Pt, c: Pt) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const p = limb([[0, 0], [90, 10], [12, 30]], 40);
    let crossings = 0;
    for (let i = 0; i < p.length; i++) for (let j = i + 2; j < p.length; j++) {
      if (i === 0 && j === p.length - 1) continue;
      const [a, b, c, d] = [p[i]!, p[(i + 1) % p.length]!, p[j]!, p[(j + 1) % p.length]!];
      if (turn(a, b, c) * turn(a, b, d) < -1e-6 && turn(c, d, a) * turn(c, d, b) < -1e-6) crossings++;
    }
    expect(crossings).toBeLessThanOrEqual(2); // the two ends may overlap each other, the bend may not
  });
});

describe("the shared rig", () => {
  it("has its own acting for every pose and face the planner may ask for", () => {
    const poses = LANTERN_PRO_POSES.map((p) => JSON.stringify(poseOf(p.id, false)));
    expect(new Set(poses).size).toBe(poses.length);
    const faces = LANTERN_PRO_FACES.map((f) => JSON.stringify(faceOf(f.id)));
    expect(new Set(faces).size).toBe(faces.length);
  });

  it("holds a thing up even in a pose that keeps the hands busy", () => {
    for (const p of LANTERN_PRO_POSES) expect(poseOf(p.id, true).main.over, p.id).toBe(true);
  });

  it("draws every person in every pose with finite points", () => {
    for (const { id, spec } of [...MID_CENTURY_CAST, ...IMPASTO_CAST]) for (const p of LANTERN_PRO_POSES) {
      const parts = figureParts(spec, LOOK, { g: gestureOf(p.id, "neutral"), facing: 1 });
      const all = [...parts.behind, ...parts.body, ...parts.head, ...parts.front].flatMap((s) => s.p.flat());
      expect(all.every(Number.isFinite), `${id} ${p.id}`).toBe(true);
    }
  });

  it("gives every style a cast with unique ids", () => {
    for (const cast of [MID_CENTURY_CAST, IMPASTO_CAST, EXISTENTIAL_CAST, ANIME_CAST]) expect(new Set(cast.map((c) => c.id)).size).toBe(cast.length);
  });
});

describe("the acting", () => {
  const ENTRANCES: readonly Entrance[] = ["there", "walk", "slide", "hop", "pop", "spin"];
  const ACCENTS: readonly Accent[] = ["hop", "double", "lean_in", "shake", "step", "slump"];
  const part = (pose: string, entrance: Entrance, accent: Accent): Part => ({ pose, then: "rest", face: "happy", facing: 1, entrance, from: 1, delay: 0.05, beats: [{ at: 0.9, do: accent }], h: 690, seed: 7 });

  it("is finite for every pose, entrance and accent, and everyone ends up near their mark", () => {
    for (const { id } of LANTERN_PRO_POSES) for (const e of ENTRANCES) for (const a of ACCENTS) {
      for (let s = 0; s <= 2.4; s += 0.15) expect(JSON.stringify(actAt(part(id, e, a), s)), `${id} ${e} ${a} ${s}`).not.toMatch(/null/);
      const end = actAt(part(id, e, a), 2.6);
      expect(Math.abs(end.dx)).toBeLessThan(120);
      expect(Math.abs(end.dy)).toBeLessThan(60);
      expect(end.sy).toBeCloseTo(1, 1);
    }
  });
  it("keeps every entrance visibly on its way in", () => {
    for (const e of ENTRANCES.filter((x) => x !== "there")) {
      const [from, to] = [actAt(part("open", e, "double"), 0.1), actAt(part("open", e, "double"), 0.8)];
      expect(Math.abs(from.dx - to.dx) + Math.abs(from.dy - to.dy) + 300 * (Math.abs(from.sx - to.sx) + Math.abs(from.sy - to.sy)), e).toBeGreaterThan(60);
    }
  });
  it("knows a pose to go on to from every pose", () => {
    for (const { id } of LANTERN_PRO_POSES) for (const face of ["happy", "sad"]) expect(nextPose(id, face), `${id} ${face}`).not.toBe(id);
  });
});

describe("transitions", () => {
  it.each(Object.keys(FRAMES) as TransKind[])("%s starts on the old picture's side, ends on the new one, and stays finite", (kind) => {
    const tr: Transition = { kind, frames: FRAMES[kind], dir: 1, seed: 3, from: { x: 500, y: 800, w: 80, h: 140 } };
    expect(transitionAt(tr, -1)).toBeNull();
    expect(transitionAt(tr, tr.frames)).toBeNull();
    for (let n = 0; n < tr.frames; n++) {
      const t = transitionAt(tr, n)!;
      expect(t.layers.length).toBeGreaterThan(0);
      expect(JSON.stringify(t)).not.toMatch(/null/);
    }
    expect(transitionAt(tr, tr.frames - 1)!.layers.some((l) => l.pic === "to")).toBe(true);
  });
});

describe("fitText", () => {
  const width = (s: string) => s.length * 0.6;
  it("breaks a long sign into lines that fit the board", () => {
    const { size, lines } = fitText("WHERE IS EVERYONE?", 400, 200, width);
    expect(lines.length).toBeGreaterThan(1);
    expect(Math.max(...lines.map(width)) * size).toBeLessThanOrEqual(400.001);
    expect(lines.length * size * 1.12).toBeLessThanOrEqual(200.001);
    expect(lines.join(" ")).toBe("WHERE IS EVERYONE?");
  });
});

describe("karaoke phrases", () => {
  it("keeps every word once, in order, and starts afresh after a full stop", () => {
    const words = "Your best customers left. You never asked them why.".split(" ").map((w, i) => ({ w, s: i, e: i + 1 }));
    const out = phrases(words);
    expect(out.flat()).toEqual(words);
    expect(out.map((p) => p[0]!.w)).toContain("You");
  });
});
