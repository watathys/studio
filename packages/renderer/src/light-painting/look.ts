// Light painting's look: no surfaces, only threads of light over the dark. Warm people, cool places. A dark mask under
// every form keeps what is behind it from shining through.
import { FRAME } from "../flat/camera";
import { mix, paint, rgba, scale, type Palette } from "../flat/color";
import { figureParts, type FigureLook, type FigureSpec } from "../flat/figure";
import { ROUND } from "../flat/fonts";
import { bounds, clamp, easeInOut, hash, lerp, type Pt } from "../flat/geom";
import { noiseSheet, overlaySheet, trace, type Ctx } from "../flat/ink";
import type { Groups, Job, Kind, Look, Painter } from "../flat/look";
import type { FlatShot, Light } from "../flat/plan";
import type { Shape } from "../flat/shapes";
import { CAST_BY_ID, EXTRAS, SKINS } from "./cast";
import { flow, thread, waves } from "./threads";

export const NIGHT = "#03070b";
export const GLOW = "#ffe2a8";

const PALETTE: Palette = {
  wall: "#0a1a20", wall2: "#0d1a22", trim: "#2f8f96", floor: "#07141a", floor2: "#08161c", rug: "#c06a4a", wood: "#3fa3a4", woodD: "#2b7c86",
  metal: "#7fc4d0", metalD: "#4f93a2", dark: "#4a7f92", white: "#dff4f4", paper: "#cfe9e6",
  accent: "#ff8a5a", accentD: "#d8663f", accent2: "#3fd0c4", accent2D: "#2a9d9c", accent3: "#0b1b24", accent3D: "#07141b",
  glass: "#3c93b0", glow: "#ffc864", leaf: "#6fd08a", leafD: "#3fa078", pot: "#e08a5a",
  sky: "#050d14", cloud: "#4f9fb0", sun: "#ffc864", hill: "#2f9a96", hill2: "#2a7f94", grass: "#06151a", road: "#070f16",
  build: "#3a98a4", build2: "#3b78b4", build3: "#59a8b0", board: "#2f8f96", boardEdge: "#ffc864", cash: "#8fe07a", gold: "#ffc864",
};
/** What glows along the horizon, and the colour of the threads on the water. */
const SKIES: Readonly<Record<Light, { glow: string; k: number; water: string }>> = {
  day: { glow: "#58c8d0", k: 0.3, water: "#5fe0d8" }, golden: { glow: "#f0a040", k: 0.5, water: "#ffc070" },
  dusk: { glow: "#d0588c", k: 0.4, water: "#b08cff" }, night: { glow: "#2c5cb0", k: 0.34, water: "#4f98e8" },
};
const FIGURE: FigureLook = { ink: "#fff1cf", blush: "#ff8f70", nose: "#ffd9a0", mouth: "#ff9a76", head: 1.24, outlineHands: false };
const GROUND: ReadonlySet<string> = new Set(["floor", "floor2", "grass", "road", "accent3D"]);
const SKIN: ReadonlySet<string> = new Set(SKINS);

function color(s: Shape, kind: Kind, light: Light): string {
  const c = paint(PALETTE, s.c);
  const { glow } = SKIES[light];
  if (kind === "mark" || kind === "deco") return mix(c, "#ffffff", 0.4);
  if (kind === "person" && s.c === "white") return "#4d7f90"; // the white of an eye stays dim, so the pupil shines
  if (s.lit || kind === "person" || kind === "prop") return c;
  if (kind === "near") return mix("#0a171c", glow, 0.05);
  if (kind === "wall") return s.c === "trim" ? scale(mix(c, glow, 0.4), 0.3) : s.c === "rug" ? scale(mix(c, glow, 0.3), 0.13) : mix(scale(c, 0.55), glow, 0.025);
  return mix(c, glow, kind === "cloud" ? 0.4 : 0.24);
}

/** How strong the threads are, how far apart, and how wide. */
const WEAVE: Readonly<Record<Kind, { alpha: number; gap: number; width: number; mask: number }>> = {
  wall: { alpha: 0, gap: 1, width: 1, mask: 1 }, cloud: { alpha: 0.3, gap: 13, width: 1.4, mask: 0.2 }, set: { alpha: 0.42, gap: 17, width: 1.5, mask: 0.93 },
  person: { alpha: 0.72, gap: 8, width: 1.7, mask: 0.96 }, extra: { alpha: 0.34, gap: 13, width: 1.5, mask: 0.85 }, prop: { alpha: 0.7, gap: 9, width: 1.7, mask: 0.95 },
  mark: { alpha: 1, gap: 9, width: 2, mask: 0 }, deco: { alpha: 1, gap: 9, width: 2, mask: 0 }, near: { alpha: 0, gap: 1, width: 1, mask: 1 },
};
const SOLID = 25; // anything smaller is one stroke of light: features, fingers, lettering
const LIMB = 90; // ... but a thin thing this long is a leg or a belt, and is woven like the rest
const MOST_THREADS = 34;

/** The air round a lamp. */
function halo(ctx: Ctx, s: Shape, c: string): void {
  const b = bounds(s.p);
  const [x, y, r] = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, 60 + Math.min(260, Math.max(b.x1 - b.x0, b.y1 - b.y0)) * 1.3];
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(c, 0.3)); g.addColorStop(0.4, rgba(c, 0.1)); g.addColorStop(1, rgba(c, 0));
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

function shapes(ctx: Ctx, list: readonly Shape[], paintOf: (s: Shape) => string, job: Job): void {
  const { alpha, gap, width, mask } = WEAVE[job.kind];
  const phase = job.two * 0.07 + job.x * 0.01;
  list.forEach((s, i) => {
    const c = paintOf(s);
    if (s.lit && job.kind === "set") halo(ctx, s, c);
    trace(ctx, s.p);
    if (job.kind === "wall" || job.kind === "near") { ctx.fillStyle = c; ctx.fill(); return; }
    const b = bounds(s.p);
    const size = Math.min(b.x1 - b.x0, b.y1 - b.y0);
    const faint = job.kind === "extra" || job.kind === "set";
    const longest = Math.max(b.x1 - b.x0, b.y1 - b.y0);
    if ((size < SOLID && (faint || longest < LIMB)) || job.kind === "mark" || job.kind === "deco") { ctx.fillStyle = rgba(c, faint && !s.lit ? 0.42 : 0.95); ctx.fill(); return; }
    const face = SKIN.has(s.c) && size > 80;
    if (s.lit || face) { // light from inside: brightest in the middle
      const [x, y, r] = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, longest * 0.62];
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, mix(c, NIGHT, face ? 0.5 : 0.48)); g.addColorStop(1, mix(c, NIGHT, face ? 0.82 : 0.74));
      ctx.fillStyle = g;
    } else ctx.fillStyle = rgba(mix(NIGHT, c, job.kind === "person" ? 0.16 : 0.09), mask);
    ctx.fill();
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    if (!face) {
      ctx.save();
      ctx.clip();
      const n = Math.max(3, Math.min(MOST_THREADS, Math.round(size / gap)));
      flow(b, n, phase, job.seed + i).forEach((p, k) => thread(ctx, p, c, width * (0.7 + 0.6 * hash(i, k)), alpha * (0.4 + 0.6 * hash(k, i, 3))));
      ctx.restore();
    }
    const line = s.line ?? 1;
    if (line > 0 || job.kind === "person") { trace(ctx, s.p); ctx.lineJoin = "round"; ctx.strokeStyle = rgba(c, alpha * 0.22); ctx.lineWidth = width * 5; ctx.stroke(); ctx.strokeStyle = rgba(mix(c, "#ffffff", 0.2), Math.min(1, alpha * 1.25)); ctx.lineWidth = width * 1.25; ctx.stroke(); }
    ctx.restore();
  });
}

/** A dark mask a little wider than the person, so they stand clear of the threads behind them. */
function figure(ctx: Ctx, g: Groups, draw: Painter, job: Job): void {
  ctx.save();
  ctx.strokeStyle = rgba(NIGHT, job.kind === "extra" ? 0.5 : 0.8);
  ctx.lineWidth = 20;
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (const s of [...g.behind, ...g.body, ...g.head, ...g.front]) { s.p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }
  ctx.stroke();
  ctx.restore();
  draw(g.behind, 300);
  draw(g.body, 340);
  draw(g.head, 400);
  draw(g.front, 500);
}

/** The glow that stands on the horizon, and long exposures of slow lights across the dark. */
function backdrop(ctx: Ctx, shot: FlatShot): void {
  const { glow, k } = SKIES[shot.light];
  const y = shot.set.floorY;
  const strong = shot.set.outdoor ? k : k * 0.42;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.translate(FRAME.w / 2, y);
  ctx.scale(1, 1.5);
  const g = ctx.createRadialGradient(0, 0, 20, 0, 0, 900);
  g.addColorStop(0, rgba(glow, strong)); g.addColorStop(0.4, rgba(glow, strong * 0.34)); g.addColorStop(1, rgba(glow, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-900, -1100, 1800, 1100);
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 16; i++) { // the turning sky
    const r = 520 + i * 74 + hash(i, shot.seed) * 40;
    const from = Math.PI * (1.08 + hash(i, 2, shot.seed) * 0.5);
    const arc: Pt[] = Array.from({ length: 30 }, (_, q) => { const a = from + (q / 29) * (0.35 + hash(i, 3) * 0.6); return [FRAME.w / 2 + 90 + Math.cos(a) * r, y - 60 + Math.sin(a) * r * 1.15] as const; });
    thread(ctx, arc, mix(glow, "#ffffff", 0.35), 1.5, 0.5);
  }
  ctx.restore();
}

let soft: OffscreenCanvasRenderingContext2D | null = null;
let grain: OffscreenCanvas | null = null;
const BLOOM = 4; // the glow is worked out this many times smaller

export const LIGHT_PAINTING_LOOK: Look<FigureSpec> = {
  cast: CAST_BY_ID, extras: EXTRAS, color, shapes, figure, backdrop,
  parts: (spec, st) => figureParts(spec, FIGURE, st),
  hold: 1,
  shadow: "rgba(255,196,110,0.13)",
  glow: null, // its lamps light the air themselves
  sign: { font: (px) => `600 ${px}px "${ROUND}"`, ink: () => "#ffeec6" },
  /** slow curtains of light in the air */
  live(ctx, shot, _wall, t) {
    const { water } = SKIES[shot.light];
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 12; i++) {
      const y = 170 + i * 26;
      const p: Pt[] = [];
      for (let x = -340; x <= 1420; x += 40) p.push([x, y + 60 * Math.sin(x / 330 + t * 0.35 + i * 0.09) + 24 * Math.sin(x / 140 - t * 0.5 + i * 0.2)]);
      thread(ctx, p, water, 1.4, 0.34 * (0.3 + 0.7 * Math.sin(((i + 0.5) / 12) * Math.PI)));
    }
  },
  /** dark water at our feet, with the light lying on it */
  over(ctx, shot, f, _s, cam) {
    const t = f / 30;
    const { water } = SKIES[shot.light];
    const top = FRAME.h / 2 + (shot.set.feetY + 50 - cam.y) * cam.zoom;
    if (top > FRAME.h - 40) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const from = Math.max(top, 1180);
    waves(from, FRAME.h + 60, -40, FRAME.w + 60, 26, t, shot.seed % 7).forEach(({ p, near }, i) => {
      thread(ctx, p, i % 5 === 2 ? "#ffcf80" : water, 1.2 + near * 1.6, 0.75 * clamp(0.35 + near));
    });
    ctx.restore();
  },
  /** A wave of light crosses the picture and leaves the new place behind it. */
  signature(ctx, from, to, u, n, tr) {
    const e = easeInOut(u);
    const [dir, spread] = [tr.dir, 420];
    const at = lerp(-spread * 0.4, FRAME.w + spread * 0.4, e);
    const edge = (off: number): Pt[] => Array.from({ length: 41 }, (_, i) => {
      const y = (i / 40) * (FRAME.h + 80) - 40;
      const x = at + off + 120 * Math.sin(y / 420 + tr.seed + n * 0.05) + 40 * Math.sin(y / 150 - n * 0.09 + off * 0.01);
      return [dir > 0 ? x : FRAME.w - x, y] as const;
    });
    const far = dir > 0 ? -400 : FRAME.w + 400;
    ctx.drawImage(from, 0, 0);
    ctx.save();
    trace(ctx, [[far, -40], ...edge(0), [far, FRAME.h + 40]]);
    ctx.clip();
    ctx.drawImage(to, 0, 0);
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const bright = Math.sin(Math.PI * clamp(u));
    for (let i = 0; i < 44; i++) {
      const v = (i / 43) * 2 - 1;
      thread(ctx, edge(v * Math.abs(v) * spread * 0.6), i % 3 ? "#ffc870" : "#5fe0d8", 1.6 + hash(i, 1) * 1.6, 2.2 * bright * (1 - Math.abs(v)) ** 1.3);
    }
    ctx.restore();
  },
  /** The glow round everything bright, and a breath of grain so the dark does not band. */
  finish(ctx) {
    soft ??= new OffscreenCanvas(FRAME.w / BLOOM, FRAME.h / BLOOM).getContext("2d")!;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const [blur, alpha] of [[3, 0.5], [14, 0.55]] as const) {
      soft.filter = `contrast(1.8) blur(${blur}px)`; // only what is bright glows: the dark stays dark
      soft.globalCompositeOperation = "copy";
      soft.drawImage(ctx.canvas, 0, 0, FRAME.w / BLOOM, FRAME.h / BLOOM);
      ctx.globalAlpha = alpha;
      ctx.drawImage(soft.canvas, 0, 0, FRAME.w, FRAME.h);
    }
    ctx.restore();
    overlaySheet(ctx, (grain ??= noiseSheet(31, 10, 60)), 0.035, FRAME.w, FRAME.h, "screen");
  },
};
