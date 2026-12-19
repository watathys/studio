// Watercolour's paint: thin washes that dry darker at the edge, a pencil line that does not quite agree with them, and
// white paper left round everything.
import { bloomMask, through } from "../flat/bloom";
import { FRAME } from "../flat/camera";
import { mix, paint, rgba, scale, tone, type Palette, type Tone } from "../flat/color";
import { figureParts, type FigureLook, type FigureSpec } from "../flat/figure";
import { ITALIC } from "../flat/fonts";
import { bounds, ellipse, hash, type Pt } from "../flat/geom";
import { inkLine, noise, noiseSheet, overlaySheet, trace, wobble, type Ctx } from "../flat/ink";
import type { Groups, Job, Kind, Look } from "../flat/look";
import { PAPER, wash } from "../flat/wash";
import type { Light } from "../flat/plan";
import type { Shape } from "../flat/shapes";
import { CAST_BY_ID, EXTRAS } from "./cast";

export const PENCIL = "#5d4a4c";

const PALETTE: Palette = {
  wall: "#c9dfdc", wall2: "#f3dfb4", trim: "#f8f0de", floor: "#dcb68c", floor2: "#a9c4bc", rug: "#dc9a8e", wood: "#cf9f74", woodD: "#a3765a",
  metal: "#d6dadb", metalD: "#a3adb3", dark: "#5f5563", white: "#fdfaf3", paper: "#f8f0de",
  accent: "#d9705f", accentD: "#b85550", accent2: "#6fa5bd", accent2D: "#527f9c", accent3: "#ecc069", accent3D: "#dba552",
  glass: "#cfe5ea", glow: "#fff0bb", leaf: "#9dbb7c", leafD: "#71966a", pot: "#cf8468",
  sky: "#b9d9ea", cloud: "#fdfaf3", sun: "#f4b95a", hill: "#9dbb7c", hill2: "#c3d49c", grass: "#8fb27c", road: "#c4b8bd",
  build: "#e3b29d", build2: "#a9b8d3", build3: "#efd08f", board: "#fdf9ef", boardEdge: "#a3765a", cash: "#a9c795", gold: "#ecc069",
};
const TONES: Readonly<Record<Light, Tone>> = {
  day: { tint: "#ffffff", k: 0.06, dim: 1 }, golden: { tint: "#f5a45a", k: 0.3, dim: 1 },
  dusk: { tint: "#8b6fae", k: 0.44, dim: 0.97 }, night: { tint: "#33477f", k: 0.6, dim: 0.95 },
};
const dark = (l: Light): boolean => l === "dusk" || l === "night";
const FIGURE: FigureLook = { ink: "#4a3a3e", blush: "#f0a09a", nose: "#b9786a", mouth: "#b04f50", head: 1.3, outlineHands: false };

function color(s: Shape, kind: Kind, light: Light): string {
  const c = paint(PALETTE, s.c);
  const t = TONES[light];
  if (kind === "mark" || kind === "deco" || s.lit) return c;
  if (kind === "person") return tone(c, t, 0.4);
  if (kind === "extra") return mix(tone(c, t, 0.7), tone(PALETTE.wall, t), 0.3);
  if (kind === "wall" && dark(light)) return tone(c, t, 1.35); // yellow walls must not go muddy after dark
  return tone(c, t, kind === "prop" ? 0.6 : light === "golden" && (s.c === "sky" || s.c === "cloud") ? 1.7 : 1);
}

const PENCILS: Readonly<Record<Kind, number>> = { wall: 0, cloud: 0, set: 2.1, person: 2.6, extra: 1.6, prop: 2.4, mark: 0, deco: 0, near: 0 };
function shapes(ctx: Ctx, list: readonly Shape[], paintOf: (s: Shape) => string, job: Job): void {
  const lives = job.kind === "person" || job.kind === "extra" ? (Math.floor(job.two / 3) % 2) * 17 : 0;
  list.forEach((s, i) => {
    const b = bounds(s.p);
    const size = Math.min(b.x1 - b.x0, b.y1 - b.y0);
    const p = size > 22 ? wobble(s.p, job.kind === "wall" ? 9 : Math.min(5, size * 0.04), job.seed + i + lives) : s.p;
    if (size < 14 || job.kind === "mark") { trace(ctx, p); ctx.fillStyle = paintOf(s); ctx.fill(); } else wash(ctx, p, paintOf(s), job.seed + i, size > 60);
    const w = (s.line ?? 1) * PENCILS[job.kind];
    if (w > 0) inkLine(ctx, s.p, w, PENCIL, job.seed + i + lives, 0.3);
  });
}

/** Paper left white round a person, so the washes behind do not run into them. */
function figure(ctx: Ctx, g: Groups, draw: (s: readonly Shape[], seed: number) => void, job: Job): void {
  ctx.save();
  ctx.strokeStyle = job.kind === "extra" ? rgba(PAPER, 0.5) : PAPER;
  ctx.lineWidth = 11;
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

/** The painting stops before the edge of the sheet, unevenly. */
let border: OffscreenCanvas | null = null;
function sheetEdge(): OffscreenCanvas {
  if (border) return border;
  const c = new OffscreenCanvas(FRAME.w, FRAME.h);
  const g = c.getContext("2d")!;
  const n = noise(57);
  const inner: Pt[] = [];
  const at = (x: number, y: number, nx: number, ny: number) => { const d = 14 + n(x / 90 + 3, y / 90) * 34 + n(x / 22, y / 22 + 9) * 11; inner.push([x + nx * d, y + ny * d]); };
  const c0 = 46; // the corners are left to the straight line between two sides
  for (let x = c0; x <= FRAME.w - c0; x += 14) at(x, 0, 0, 1);
  for (let y = c0; y <= FRAME.h - c0; y += 14) at(FRAME.w, y, -1, 0);
  for (let x = FRAME.w - c0; x >= c0; x -= 14) at(x, FRAME.h, 0, -1);
  for (let y = FRAME.h - c0; y >= c0; y -= 14) at(0, y, 1, 0);
  g.beginPath();
  g.rect(0, 0, FRAME.w, FRAME.h);
  inner.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = PAPER;
  g.fill("evenodd");
  trace(g, inner);
  g.strokeStyle = "rgba(90,70,90,0.28)";
  g.lineWidth = 4;
  g.stroke();
  return (border = c);
}
let tooth: OffscreenCanvas | null = null;

export const WATERCOLOR_LOOK: Look<FigureSpec> = {
  cast: CAST_BY_ID, extras: EXTRAS, color, shapes, figure,
  parts: (spec, st) => figureParts(spec, FIGURE, st),
  hold: 2,
  shadow: "rgba(80,66,96,0.26)",
  glow: "#ffe9a8",
  torn: 34,
  sign: { font: (px) => `italic 900 ${px}px "${ITALIC}"`, ink: (l) => (dark(l) ? "#fff1c4" : "#a8453f") },
  /** big soft blooms where the wall was painted wet */
  backdrop(ctx, shot, wall) {
    for (let i = 0; i < 9; i++) {
      const r = (n: number) => hash(i, n, shot.set.id.charCodeAt(1));
      const [x, y, q] = [-200 + r(1) * 1480, -200 + r(2) * 1300, 160 + r(3) * 300];
      const g = ctx.createRadialGradient(x, y, q * 0.2, x, y, q);
      const c = i % 3 === 0 ? PAPER : i % 3 === 1 ? scale(wall, 0.8) : mix(wall, i % 2 ? "#e9a0a0" : "#8fa8dc", 0.5);
      g.addColorStop(0, rgba(c, 0.34)); g.addColorStop(0.82, rgba(c, 0.26)); g.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = g;
      trace(ctx, wobble(ellipse(x, y, q, q * 0.8, 30), 34, i + 4));
      ctx.fill();
    }
  },
  /** drops fall on the wet paper and spread */
  live(ctx, shot, wall, t) {
    for (let i = 0; i < 7; i++) {
      const q = (t * 0.55 + i * 0.143) % 1;
      const n = Math.floor(t * 0.55 + i * 0.143);
      const r = (k: number) => hash(i * 7 + n, k, shot.set.id.length);
      const c = ([mix(wall, "#d9705f", 0.5), mix(wall, "#6fa5bd", 0.6), PAPER] as const)[i % 3]!;
      const size = (16 + r(3) * 46) * Math.min(1, q * 5) ** 0.5;
      ctx.save();
      ctx.globalAlpha = 0.6 * Math.min(1, (1 - q) * 2.4);
      trace(ctx, wobble(ellipse(40 + r(1) * 1000, 90 + r(2) * 420, size, size * 0.92, 26), size * 0.2, i + 1));
      ctx.fillStyle = rgba(c, 0.55);
      ctx.fill();
      ctx.strokeStyle = rgba(scale(c, 0.8), 0.8);
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }
  },
  signature(ctx, from, to, u, _n, tr) {
    ctx.drawImage(from, 0, 0);
    ctx.save();
    ctx.globalAlpha = 0.85; // pigment pushed ahead of the water
    const c = new OffscreenCanvas(FRAME.w, FRAME.h);
    const g = c.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, FRAME.w, FRAME.h);
    ["#d9705f", "#ecc069", "#6fa5bd", "#8b6fae"].forEach((q, i) => grad.addColorStop(i / 3, q));
    g.fillStyle = grad;
    g.fillRect(0, 0, FRAME.w, FRAME.h);
    ctx.drawImage(through(c, bloomMask(tr.seed, Math.min(1, u * 1.1 + 0.1), 0.05)), 0, 0);
    ctx.restore();
    ctx.drawImage(through(to, bloomMask(tr.seed, u * 1.02, 0.09)), 0, 0);
  },
  finish(ctx) {
    ctx.drawImage(sheetEdge(), 0, 0);
    overlaySheet(ctx, (tooth ??= noiseSheet(88, 46, 40, 512, [5, 5])), 0.36, FRAME.w, FRAME.h);
  },
};
