// Rubber hose's paint: bright cels with fat black ink, over watercolour backgrounds with hardly a line in them, like a
// cartoon shot on film in the 1930s. Everybody keeps the same beat.
import { wearOf } from "../flat/wear";
import { FRAME } from "../flat/camera";
import { mix, paint, rgba, scale, tone, type Palette, type Tone } from "../flat/color";
import { ITALIC } from "../flat/fonts";
import { bounds, ellipse, hash, TAU } from "../flat/geom";
import { inkLine, trace, wobble, type Ctx } from "../flat/ink";
import type { Job, Kind, Look } from "../flat/look";
import type { Light } from "../flat/plan";
import type { Shape } from "../flat/shapes";
import { PAPER, wash } from "../flat/wash";
import { CAST_BY_ID, EXTRAS } from "./cast";
import { faceOn, INK } from "./face";
import { BEAT, critter, FACE, type CritterSpec } from "./figure";
import { FilmStock } from "./filmstock";

/** the wardrobe of these critters, by the clothes a video can ask for */
const CUT = { tshirt: "shorts", shirt: "shorts", suit: "suit", lab_coat: "coat", jacket: "coat", dress: "dress", vest: "overalls", apron: "apron" } as const;

const FLOOR = 1300;

const PALETTE: Palette = {
  wall: "#8ccdbb", wall2: "#f6cf7c", trim: "#fbeccb", floor: "#d99a63", floor2: "#7fb3a6", rug: "#d8604e", wood: "#c98248", woodD: "#8f5636",
  metal: "#ccd6d6", metalD: "#8ba0a8", dark: "#3f3138", white: "#fffaf0", paper: "#fbf0d6",
  accent: "#e2503f", accentD: "#b23a38", accent2: "#3f9fae", accent2D: "#2b7689", accent3: "#f8c344", accent3D: "#e39f33",
  glass: "#bfe6ea", glow: "#fff0ae", leaf: "#7cb54c", leafD: "#4c8a45", pot: "#d0703f",
  sky: "#8fd3e6", cloud: "#fffaf0", sun: "#ffce45", hill: "#7cb54c", hill2: "#b4d36a", grass: "#6fb050", road: "#dcc39a",
  build: "#e88a62", build2: "#7fa6cc", build3: "#f2c766", board: "#fdf4dc", boardEdge: "#8f5636", cash: "#9ccf83", gold: "#f8c344",
};
const TONES: Readonly<Record<Light, Tone>> = {
  day: { tint: "#fff3d6", k: 0.08, dim: 1 }, golden: { tint: "#ff9a4a", k: 0.3, dim: 1 },
  dusk: { tint: "#8a5fc0", k: 0.44, dim: 0.98 }, night: { tint: "#2a4590", k: 0.56, dim: 0.96 },
};
const dark = (l: Light): boolean => l === "dusk" || l === "night";
const BLOCK = new Set<Kind>(["wall", "cloud", "set"]);

function color(s: Shape, kind: Kind, light: Light): string {
  const c = paint(PALETTE, s.c);
  const t = TONES[light];
  if (kind === "mark" || kind === "deco" || s.lit) return c;
  if (kind === "person") return tone(c, t, 0.16); // the stars stay bright at any hour
  if (kind === "extra") return mix(tone(c, t, 0.6), tone(PALETTE.wall, t), 0.3);
  if (kind === "near") return tone(scale(c, 0.55), t);
  if (kind === "prop") return tone(c, t, 0.35);
  const far = tone(c, t, kind === "wall" && dark(light) ? 1.25 : 1);
  return mix(far, dark(light) ? "#8d9cc4" : "#e6ecdf", dark(light) ? 0.07 : 0.16); // places are paler than people, as if seen through air
}

const LINES: Readonly<Record<Kind, number>> = { wall: 0, cloud: 0, set: 2, person: 6.2, extra: 3.4, prop: 5.4, mark: 4.4, deco: 8, near: 0 };

/** One flat cel with a soft shadow down the side away from the light. */
function cel(ctx: Ctx, s: Shape, fill: string, shade: boolean): void {
  trace(ctx, s.p);
  ctx.fillStyle = fill;
  ctx.fill();
  if (!shade) return;
  const b = bounds(s.p);
  const size = Math.min(b.x1 - b.x0, b.y1 - b.y0);
  if (size < 54) return;
  const d = Math.min(15, size * 0.11);
  ctx.save();
  ctx.clip();
  ctx.beginPath();
  ctx.rect(b.x0 - 4, b.y0 - 4, b.x1 - b.x0 + 8, b.y1 - b.y0 + 8);
  s.p.forEach(([x, y], i) => (i ? ctx.lineTo(x - d, y - d * 0.8) : ctx.moveTo(x - d, y - d * 0.8)));
  ctx.closePath();
  ctx.fillStyle = "rgba(96,28,56,0.2)";
  ctx.fill("evenodd");
  ctx.restore();
}

function shapes(ctx: Ctx, list: readonly Shape[], paintOf: (s: Shape) => string, job: Job): void {
  const painted = BLOCK.has(job.kind);
  const boil = job.kind === "person" || job.kind === "extra" ? (Math.floor(job.two / 2) % 3) * 23 : 0; // the line is redrawn all the time
  list.forEach((s, i) => {
    const fill = paintOf(s);
    const b = bounds(s.p);
    const size = Math.min(b.x1 - b.x0, b.y1 - b.y0);
    const w = (s.line ?? 1) * LINES[job.kind];
    if (painted && size > 14) {
      wash(ctx, size > 26 ? wobble(s.p, Math.min(4, size * 0.04), job.seed + i) : s.p, fill, job.seed + i, size > 60, dark(job.light) ? 0.16 : 0.32);
      if (w > 0) inkLine(ctx, s.p, w, rgba(mix(scale(fill, 0.4), "#5a2f30", 0.4), 0.75), job.seed + i, 0.24);
    } else {
      cel(ctx, s, fill, (job.kind === "person" || job.kind === "prop" || job.kind === "extra") && s.line !== 0);
      if (w > 0) inkLine(ctx, s.p, w, INK, job.seed + i + boil, 0);
    }
    if (s.c === "sun") shapes(ctx, faceOn((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, 0.95, false), (q) => paint(PALETTE, q.c), { ...job, kind: "person" });
  });
  if (job.kind !== "prop" || list.length < 2) return;
  const all = bounds(list.flatMap((s) => [...s.p]));
  if (all.x1 - all.x0 < 130) return; // only things that stand on the floor have faces
  shapes(ctx, faceOn((all.x0 + all.x1) / 2, all.y1 - Math.min(80, (all.y1 - all.y0) * 0.5), 0.62, job.two % 34 < 2), (q) => paint(PALETTE, q.c), { ...job, kind: "person" });
}

let stock: FilmStock | null = null;
const finish = (ctx: CanvasRenderingContext2D, f: number): void => (stock ??= new FilmStock()).expose(ctx, f);

export const RUBBER_HOSE_LOOK: Look<CritterSpec> = {
  dress: ({ hat: _hat, hatColor: _hatColor, ...own }, w) => ({ ...own, wear: CUT[w.outfit], cloth: w.outfit === "lab_coat" ? "white" : w.color, ...(w.hat === "hardhat" ? { hat: "hardhat" as const, hatColor: w.hatColor ?? w.color } : {}), ...wearOf(w) }),
  cast: CAST_BY_ID, extras: EXTRAS, color, shapes, finish,
  parts: (spec, st) => critter(spec, st),
  face: FACE,
  hold: 1,
  shadow: "rgba(58,26,44,0.34)",
  glow: "#ffe9a0",
  sign: { font: (px) => `italic 900 ${px}px "${ITALIC}"`, ink: (l) => (dark(l) ? "#fff0b8" : "#c23a30") },
  /** big soft blooms of wet paint */
  backdrop(ctx, shot, wall) {
    for (let i = 0; i < 10; i++) {
      const r = (n: number) => hash(i, n, shot.set.id.charCodeAt(1));
      const [x, y, q] = [-200 + r(1) * 1480, -200 + r(2) * 1300, 180 + r(3) * 320];
      const c = i % 2 ? PAPER : scale(wall, 0.82);
      const g = ctx.createRadialGradient(x, y, q * 0.15, x, y, q);
      g.addColorStop(0, rgba(c, 0.34)); g.addColorStop(0.75, rgba(c, 0.2)); g.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = g;
      trace(ctx, wobble(ellipse(x, y, q, q * 0.8, 30), 34, i + 4));
      ctx.fill();
    }
  },
  /** the furniture keeps time too */
  stir(ctx, layer, _shot, s) {
    if (layer === "back") return;
    const b = Math.sin(s * Math.PI * BEAT);
    const up = 0.5 * (1 - Math.cos(s * 2 * Math.PI * BEAT));
    ctx.translate(FRAME.w / 2, FLOOR);
    ctx.transform(1 - 0.002 * up, 0, 0.005 * b, 1 + 0.006 * up, 0, 0);
    ctx.translate(-FRAME.w / 2, -FLOOR);
  },
  /** an iris, the way these cartoons have always changed the scene */
  signature(ctx, from, to, u, _n, tr) {
    const shut = u < 0.5;
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, FRAME.w, FRAME.h);
    const k = shut ? 1 - u * 2 : u * 2 - 1;
    const [x, y] = shut ? [tr.from.x + tr.from.w / 2, tr.from.y + tr.from.h / 2] : [FRAME.w / 2, FRAME.h * 0.45];
    const r = 1400 * k * k + 40 * k;
    const rim = r + 26 * Math.min(1, k * 6); // shut means shut
    trace(ctx, ellipse(x, y, rim, rim, 60));
    ctx.fillStyle = PALETTE.accent;
    ctx.fill();
    ctx.save();
    trace(ctx, ellipse(x, y, r, r, 60));
    ctx.clip();
    ctx.drawImage(shut ? from : to, 0, 0);
    ctx.restore();
  },
};
