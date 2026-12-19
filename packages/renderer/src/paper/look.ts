// Paper pop-up's paint: cut card with a white edge, a shadow under every piece, and furniture that folds up off the page.
import { FRAME } from "../flat/camera";
import { mix, paint, scale, tone, type Palette, type Tone } from "../flat/color";
import { figureParts, type FigureLook, type FigureSpec } from "../flat/figure";
import { ROUND } from "../flat/fonts";
import { bounds, hash, springIn, type Pt } from "../flat/geom";
import { noiseSheet, overlaySheet, trace, wobble, type Ctx } from "../flat/ink";
import type { Groups, Job, Kind, Look } from "../flat/look";
import type { Light } from "../flat/plan";
import type { Shape } from "../flat/shapes";
import { CAST_BY_ID, EXTRAS } from "./cast";

export const INK = "#3a2b3c";
const CARD = "#fffaf0"; // the white core of cut card
const SHADE = "58,32,52";

const PALETTE: Palette = {
  wall: "#8fd3d0", wall2: "#ffd98a", trim: "#fff4dc", floor: "#f0a868", floor2: "#6fb9b4", rug: "#f2708a", wood: "#d98f55", woodD: "#a9653a",
  metal: "#d4dae6", metalD: "#97a2ba", dark: "#3a3350", white: "#ffffff", paper: "#fff4dc",
  accent: "#f0544f", accentD: "#c63c46", accent2: "#2fa6c9", accent2D: "#1f7fa6", accent3: "#ffc93c", accent3D: "#f2a52a",
  glass: "#c7ecf5", glow: "#fff2b0", leaf: "#6cc069", leafD: "#3f9a5c", pot: "#f2845c",
  sky: "#9edcf2", cloud: "#ffffff", sun: "#ffc93c", hill: "#6cc069", hill2: "#a9dc7f", grass: "#4fae62", road: "#b7a6c9",
  build: "#f7a58a", build2: "#8fa8e6", build3: "#ffd06b", board: "#fffaf0", boardEdge: "#a9653a", cash: "#86cf86", gold: "#ffc93c",
};
const TONES: Readonly<Record<Light, Tone>> = {
  day: { tint: "#ffffff", k: 0, dim: 1 }, golden: { tint: "#ff9a4a", k: 0.24, dim: 1 },
  dusk: { tint: "#6a4fa8", k: 0.46, dim: 0.95 }, night: { tint: "#1f2f72", k: 0.62, dim: 0.92 },
};
const dark = (l: Light): boolean => l === "dusk" || l === "night";
const FIGURE: FigureLook = { ink: INK, blush: "#ff9d94", nose: "#c9705a", mouth: "#b8323f", head: 1.34, outlineHands: false };

function color(s: Shape, kind: Kind, light: Light): string {
  const c = paint(PALETTE, s.c);
  const t = TONES[light];
  if (kind === "mark" || kind === "deco" || s.lit) return c;
  if (kind === "person") return tone(c, t, 0.42);
  if (kind === "extra") return mix(tone(c, t, 0.75), tone(PALETTE.wall, t), 0.3);
  if (kind === "near") return mix(tone(c, t), INK, 0.35);
  return tone(c, t, kind === "prop" ? 0.6 : kind === "wall" && dark(light) ? 1.35 : 1); // yellow walls must not go muddy after dark
}

const path = (ctx: Ctx, all: readonly (readonly Pt[])[]): void => {
  ctx.beginPath();
  for (const p of all) { p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }
};
const drop = (ctx: Ctx, alpha: number, blur: number, x: number, y: number): void => { // in real pixels, whatever the zoom
  const m = ctx.getTransform();
  const k = Math.hypot(m.a, m.b);
  ctx.shadowColor = `rgba(${SHADE},${alpha})`;
  ctx.shadowBlur = blur * k;
  ctx.shadowOffsetX = x * k;
  ctx.shadowOffsetY = y * k;
};

/** The white edge round a whole cut-out, with the shadow it throws. */
function edge(ctx: Ctx, outlines: readonly (readonly Pt[])[], width: number): void {
  ctx.save();
  drop(ctx, 0.36, 13, 8, 11);
  ctx.strokeStyle = CARD;
  ctx.lineWidth = width * 2;
  ctx.lineJoin = "round";
  path(ctx, outlines);
  ctx.stroke();
  ctx.restore();
}

/** One piece of card, lying on the one below. */
function piece(ctx: Ctx, p: readonly Pt[], fill: string, lift: number): void {
  ctx.save();
  if (lift > 0) drop(ctx, 0.3, 5 * lift, 2.4 * lift, 3.4 * lift);
  trace(ctx, p);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
  if (lift <= 0) return;
  ctx.save(); // light catches the cut
  ctx.clip();
  ctx.translate(1.6, 2);
  trace(ctx, p);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(255,255,255,0.34)";
  ctx.stroke();
  ctx.restore();
}

const EDGE: Readonly<Record<Kind, number>> = { wall: 0, cloud: 7, set: 6, person: 0, extra: 0, prop: 8, mark: 3.5, deco: 12, near: 0 };
function shapes(ctx: Ctx, list: readonly Shape[], paintOf: (s: Shape) => string, job: Job): void {
  const cut = job.kind === "set" || job.kind === "wall" || job.kind === "cloud" || job.kind === "deco";
  const outlines = list.map((s, i) => (cut ? wobble(s.p, 2.2, job.seed + i) : s.p));
  if (EDGE[job.kind] > 0 && job.kind !== "set") edge(ctx, outlines, EDGE[job.kind]);
  list.forEach((s, i) => {
    const b = bounds(outlines[i]!);
    const big = Math.min(b.x1 - b.x0, b.y1 - b.y0);
    if (job.kind === "set" && s.line !== 0 && big > 44) edge(ctx, [outlines[i]!], EDGE.set);
    piece(ctx, outlines[i]!, paintOf(s), job.kind === "mark" || s.line === 0 ? (job.kind === "wall" ? 1.6 : 0) : big > 30 ? 1 : 0.5);
  });
}

/** A person is one cut-out: the edge goes round all of them, then each limb lies on the last. */
function figure(ctx: Ctx, g: Groups, draw: (s: readonly Shape[], seed: number) => void, job: Job): void {
  const width = job.kind === "extra" ? 7 : 10;
  edge(ctx, [...g.behind, ...g.body, ...g.head, ...g.front].map((s) => s.p), width);
  draw(g.behind, 300);
  draw(g.body, 340);
  edge(ctx, g.head.map((s) => s.p), 5);
  draw(g.head, 400);
  if (g.front.length) edge(ctx, g.front.map((s) => s.p), 4);
  draw(g.front, 500);
}

let fibres: OffscreenCanvas | null = null;

export const PAPER_LOOK: Look<FigureSpec> = {
  cast: CAST_BY_ID, extras: EXTRAS, color, shapes, figure,
  parts: (spec, st) => figureParts(spec, FIGURE, st),
  hold: 3, // stop motion
  shadow: `rgba(${SHADE},0.3)`,
  glow: PALETTE.glow,
  torn: 26,
  sign: { font: (px) => `600 ${px}px "${ROUND}"`, ink: (l) => (dark(l) ? "#ffe58a" : "#e0433f"), under: (l) => (dark(l) ? "#3a2b5c" : "#ffd9c7") },
  /** paper hills, or a paper sunburst, behind everything; and the crease where the page folds up */
  backdrop(ctx, shot, wall) {
    const y = shot.set.floorY;
    const pale = mix(wall, "#ffffff", dark(shot.light) ? 0.08 : 0.22);
    for (let i = 0; i < 12; i += 2) {
      const [a, b] = [i, i + 1].map((k) => -Math.PI + (k / 12) * Math.PI) as [number, number];
      piece(ctx, [[540, y], [540 + Math.cos(a) * 2400, y + Math.sin(a) * 2400], [540 + Math.cos(b) * 2400, y + Math.sin(b) * 2400]], pale, 0);
    }
    const g = ctx.createLinearGradient(0, y - 130, 0, y);
    g.addColorStop(0, `rgba(${SHADE},0)`);
    g.addColorStop(1, `rgba(${SHADE},0.26)`);
    ctx.fillStyle = g;
    ctx.fillRect(-360, y - 130, 1800, 130);
  },
  /** paper stars, or bits of confetti, hanging on threads */
  live(ctx, shot, wall, t) {
    const step = Math.floor(t * 10) / 10;
    for (let i = 0; i < 6; i++) {
      const r = (n: number) => hash(i, n, shot.set.id.length);
      const [x, len] = [40 + ((i + r(1) * 0.7) / 6) * 1010, 90 + r(2) * 260];
      const a = 0.14 * Math.sin(step * (1.8 + r(3)) + i * 2);
      const [px, py] = [x + Math.sin(a) * (len + 360), -360 + Math.cos(a) * (len + 360)];
      ctx.strokeStyle = scale(wall, 0.72);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, -360); ctx.lineTo(px, py); ctx.stroke();
      const q = 17 + r(4) * 12;
      const turn = Math.cos(step * 2.6 + i); // they spin on the thread
      const star = Array.from({ length: 10 }, (_, k): Pt => { const d = k % 2 ? q * 0.48 : q; const b = (k / 10) * Math.PI * 2 - Math.PI / 2; return [px + Math.cos(b) * d * turn, py + q * 0.7 + Math.sin(b) * d]; });
      edge(ctx, [star], 3);
      piece(ctx, star, (["#ffc93c", "#f0544f", "#ffffff"] as const)[i % 3]!, 0.5);
    }
  },
  /** it folds up off the page with a snap */
  stir(ctx, layer, shot, s) {
    if (layer !== "mid" || shot.enter === "match" || s > 0.9) return;
    const k = Math.max(0.03, springIn(Math.floor(s * 30) / 30 + 0.02, 0.4));
    const y = shot.set.floorY + 60;
    ctx.translate(0, y);
    ctx.transform(1, 0, 0.5 * (1 - k), k, 0, 0);
    ctx.translate(0, -y);
  },
  signature(ctx, from, to, u, _n, tr) {
    const a = (u * u * (3 - 2 * u)) * Math.PI * 0.52;
    const [c, s] = [Math.max(0, Math.cos(a)), Math.sin(a)];
    ctx.drawImage(to, 0, 0);
    ctx.save();
    if (tr.dir < 0) { ctx.translate(FRAME.w, 0); ctx.scale(-1, 1); }
    const w = FRAME.w * c;
    const g = ctx.createLinearGradient(w, 0, w + 420 * s, 0); // what the page shades as it lifts
    g.addColorStop(0, `rgba(${SHADE},0.55)`);
    g.addColorStop(1, `rgba(${SHADE},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(w, 0, 420 * s + 1, FRAME.h);
    ctx.transform(c, -0.2 * s, 0, 1, 0, 0);
    ctx.fillStyle = CARD;
    ctx.fillRect(0, -30, FRAME.w + 16, FRAME.h + 440);
    if (tr.dir < 0) { ctx.translate(FRAME.w, 0); ctx.scale(-1, 1); }
    ctx.drawImage(from, 0, 0, FRAME.w, FRAME.h + 420 * s);
    ctx.fillStyle = `rgba(${SHADE},${0.45 * s})`;
    ctx.fillRect(0, -30, FRAME.w, FRAME.h + 450);
    ctx.restore();
  },
  finish(ctx) {
    overlaySheet(ctx, (fibres ??= noiseSheet(33, 30, 34, 512, [9, 14])), 0.42, FRAME.w, FRAME.h);
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    const g = ctx.createRadialGradient(FRAME.w / 2, FRAME.h * 0.45, FRAME.h * 0.34, FRAME.w / 2, FRAME.h / 2, FRAME.h * 0.74);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(1, "#c9b0c4");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FRAME.w, FRAME.h);
    ctx.restore();
  },
};
