// Woodblock's paint: flat colour pressed into paper, the grain of the block showing through, colour wiped off towards
// one edge, patterned cloth, and one thin ink line.
import { bloomMask, through } from "../flat/bloom";
import { FRAME } from "../flat/camera";
import { mix, paint, rgba, scale, tone, type Palette, type Tone } from "../flat/color";
import { figureParts, type FigureLook, type FigureSpec } from "../flat/figure";
import { SERIF } from "../flat/fonts";
import { bounds, hash, TAU, type Bounds } from "../flat/geom";
import { inkLine, noiseSheet, overlaySheet, trace, wobble, type Ctx } from "../flat/ink";
import type { Job, Kind, Look } from "../flat/look";
import type { FlatShot, Light } from "../flat/plan";
import type { Shape } from "../flat/shapes";
import { BRICK, CAST_BY_ID, CREAM, EXTRAS, INDIGO, MOSS, OCHRE, PLUM, SKY } from "./cast";

export const SUMI = "#2b2630";
const PAPER = "#f4ead4";
const SEAL = "#c23b2a";

const PALETTE: Palette = {
  wall: "#d9d8c0", wall2: "#ecd7a8", trim: "#f3e6cb", floor: "#c9c08c", floor2: "#c49a6a", rug: "#dd9384", wood: "#bd8a58", woodD: "#74503c",
  metal: "#c3c4ba", metalD: "#8d938f", dark: "#37333f", white: "#faf3e2", paper: "#f3e6cb",
  accent: "#c4503a", accentD: "#983a2e", accent2: "#3f6a8c", accent2D: "#2b4a6b", accent3: "#dca548", accent3D: "#bd823a",
  glass: "#f6edd4", glow: "#ffe9b0", leaf: "#8ca070", leafD: "#566f56", pot: "#a9603f",
  sky: "#a9c7c9", cloud: "#f4ead4", sun: "#c4503a", hill: "#6f8f8c", hill2: "#9db8ae", grass: "#93a06a", road: "#d6c096",
  build: "#c9a377", build2: "#566173", build3: "#dcc094", board: "#f9f1dd", boardEdge: "#74503c", cash: "#9aae78", gold: "#dca548",
};
const TONES: Readonly<Record<Light, Tone>> = {
  day: { tint: "#f4ead4", k: 0.08, dim: 1 }, golden: { tint: "#dd7a48", k: 0.26, dim: 1 },
  dusk: { tint: "#6d4a78", k: 0.46, dim: 0.95 }, night: { tint: "#1d3a66", k: 0.62, dim: 0.92 },
};
/** The sky: the colour it is, and the colour wiped along its top and along the horizon. */
const SKIES: Readonly<Record<Light, readonly [string, string, string]>> = {
  day: ["#c5d6cc", "#3f6a8c", "#f3dcb4"], golden: ["#f0b468", "#b8452f", "#fae3ac"], dusk: ["#a07a94", "#3d3560", "#e89a7c"], night: ["#24446e", "#0f1d3a", "#5a7f98"],
};
const dark = (l: Light): boolean => l === "dusk" || l === "night";
const FIGURE: FigureLook = { ink: SUMI, blush: "#eba08c", nose: "#a8664e", mouth: "#b03f33", head: 1.18, outlineHands: true };

function color(s: Shape, kind: Kind, light: Light): string {
  const c = paint(PALETTE, s.c);
  const t = TONES[light];
  if (kind === "mark" || kind === "deco" || s.lit) return c;
  if (kind === "person") return tone(c, t, 0.36);
  if (kind === "extra") return mix(tone(c, t, 0.7), tone(PALETTE.wall2, t), 0.25);
  if (kind === "near") return mix(tone(c, t), SUMI, 0.5);
  if (s.c === "sky") return SKIES[light][0];
  if (s.c === "cloud") return mix(PAPER, SKIES[light][0], light === "night" ? 0.62 : 0.25);
  return tone(c, t, kind === "prop" ? 0.6 : kind === "wall" && dark(light) ? 1.2 : 1);
}

type Cloth = "waves" | "dots" | "checks" | "stripes";
/** Whose robe has which pattern, by its colour. */
const CLOTH: Readonly<Record<string, Cloth>> = { [INDIGO]: "waves", [SKY]: "waves", [BRICK]: "dots", [OCHRE]: "dots", [MOSS]: "checks", [PLUM]: "stripes" };
function cloth(ctx: Ctx, b: Bounds, kind: Cloth, c: string): void {
  ctx.strokeStyle = ctx.fillStyle = mix(c, "#fff3d8", 0.34);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  const step = kind === "waves" ? 30 : kind === "stripes" ? 18 : 27;
  const [x0, y0] = [Math.floor(b.x0 / step) * step, Math.floor(b.y0 / step) * step];
  if (kind === "stripes") for (let x = x0; x < b.x1; x += step) ctx.rect(x, b.y0, 4, b.y1 - b.y0);
  else for (let y = y0, r = Math.round(y0 / step); y < b.y1 + step; y += step, r++) for (let x = x0; x < b.x1 + step; x += step) {
    const at = x + (Math.abs(r) % 2 ? step / 2 : 0);
    if (kind === "dots") { ctx.moveTo(at + 4.5, y); ctx.arc(at, y, 4.5, 0, TAU); }
    else if (kind === "checks") { if (at !== x) ctx.rect(x, y, step, step); else ctx.rect(x + step / 2, y, 3, step); }
    else for (const q of [14, 8]) { ctx.moveTo(at - q, y); ctx.arc(at, y, q, Math.PI, TAU); }
  }
  if (kind === "waves") ctx.stroke();
  else { ctx.globalAlpha = kind === "checks" ? 0.45 : 0.9; ctx.fill(); ctx.globalAlpha = 1; }
}

let block: OffscreenCanvas | null = null;
const grains = new WeakMap<Ctx, CanvasPattern>();
const grain = (ctx: Ctx): CanvasPattern => { // long streaks: the wood of the printing block
  const have = grains.get(ctx) ?? ctx.createPattern((block ??= noiseSheet(45, 96, 18, 512, [120, 5])), "repeat")!;
  grains.set(ctx, have);
  return have;
};

const LINES: Readonly<Record<Kind, number>> = { wall: 0, cloud: 0, set: 2.3, person: 3.2, extra: 2, prop: 3, mark: 0, deco: 4, near: 0 };
function shapes(ctx: Ctx, list: readonly Shape[], paintOf: (s: Shape) => string, job: Job): void {
  const printed = job.kind === "set" || job.kind === "wall";
  list.forEach((s, i) => {
    const b = bounds(s.p);
    const [w, h] = [b.x1 - b.x0, b.y1 - b.y0];
    const c = paintOf(s);
    const p = job.kind === "set" ? wobble(s.p, 1.3, job.seed + i) : s.p;
    trace(ctx, p);
    ctx.fillStyle = c;
    ctx.fill();
    const pattern = job.kind === "person" && Math.min(w, h) > 40 ? CLOTH[s.c] : undefined;
    if ((printed && Math.min(w, h) > 34) || pattern) {
      ctx.save();
      ctx.clip();
      if (pattern) cloth(ctx, b, pattern, c);
      else {
        if (!s.lit && h > 90) { // colour wiped towards the top of the block
          const g = ctx.createLinearGradient(0, b.y0, 0, b.y1);
          g.addColorStop(0, rgba(scale(c, 0.62), 0.5));
          g.addColorStop(0.4, rgba(c, 0));
          g.addColorStop(1, rgba(PAPER, 0.16));
          ctx.fillStyle = g;
          ctx.fillRect(b.x0, b.y0, w, h);
        }
        ctx.globalCompositeOperation = "overlay";
        ctx.globalAlpha = 0.4;
        ctx.fillStyle = grain(ctx);
        ctx.fillRect(b.x0, b.y0, w, h);
      }
      ctx.restore();
    }
    const lw = (s.line ?? 1) * LINES[job.kind];
    if (lw > 0) inkLine(ctx, p, lw, SUMI, job.seed + i, 0.06);
  });
}

/** The sky with its wiped bands, and the sun or the moon. */
function backdrop(ctx: Ctx, shot: FlatShot): void {
  const y = shot.set.floorY;
  if (!shot.set.outdoor) return;
  const [base, high, low] = SKIES[shot.light];
  const g = ctx.createLinearGradient(0, -120, 0, y);
  g.addColorStop(0, high); g.addColorStop(0.3, rgba(base, 1)); g.addColorStop(0.62, base); g.addColorStop(0.86, low);
  ctx.fillStyle = g;
  ctx.fillRect(-360, -360, 1800, y + 360);
  const moon = shot.light === "night";
  const [x, r] = [shot.seed % 2 ? 330 : 780, moon ? 120 : 168];
  ctx.beginPath(); ctx.arc(x, 480, r, 0, TAU);
  const d = ctx.createLinearGradient(0, 480 - r, 0, 480 + r);
  d.addColorStop(0, moon ? "#fff6dc" : "#b8382a"); d.addColorStop(1, moon ? "#e6dcb8" : "#e2694a");
  ctx.fillStyle = d;
  ctx.fill();
  ctx.save(); ctx.clip(); ctx.globalCompositeOperation = "overlay"; ctx.globalAlpha = 0.5; ctx.fillStyle = grain(ctx); ctx.fillRect(x - r, 480 - r, r * 2, r * 2); ctx.restore();
}

/** One petal, or a lit fleck after dark. */
function petal(ctx: Ctx, x: number, y: number, k: number, a: number, c: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.scale(k, k * (0.45 + 0.55 * Math.abs(Math.cos(a * 1.7))));
  ctx.fillStyle = c;
  ctx.beginPath(); ctx.moveTo(0, -15); ctx.quadraticCurveTo(14, -6, 4, 13); ctx.lineTo(0, 8); ctx.lineTo(-4, 13); ctx.quadraticCurveTo(-14, -6, 0, -15); ctx.fill();
  ctx.restore();
}

let washi: OffscreenCanvas | null = null;
let mount: OffscreenCanvas | null = null;
/** The print on its mount: a cream margin, a keyline, and a red seal with a plain geometric mark. */
function mat(): OffscreenCanvas {
  if (mount) return mount;
  const c = new OffscreenCanvas(FRAME.w, FRAME.h);
  const g = c.getContext("2d")!;
  const m = 30;
  g.beginPath(); g.rect(0, 0, FRAME.w, FRAME.h); g.roundRect(m, m, FRAME.w - m * 2, FRAME.h - m * 2, 8);
  g.fillStyle = PAPER; g.fill("evenodd");
  g.strokeStyle = SUMI; g.lineWidth = 3.5;
  g.beginPath(); g.roundRect(m, m, FRAME.w - m * 2, FRAME.h - m * 2, 8); g.stroke();
  const [x, y, q] = [68, 1770, 62];
  g.fillStyle = SEAL; g.beginPath(); g.roundRect(x, y, q, q, 9); g.fill();
  g.strokeStyle = CREAM; g.lineWidth = 4;
  g.beginPath(); g.arc(x + q / 2, y + q / 2, 17, 0, TAU); g.moveTo(x + q / 2, y + 9); g.lineTo(x + q / 2, y + q - 9); g.moveTo(x + 11, y + q / 2); g.lineTo(x + q - 11, y + q / 2); g.stroke();
  return (mount = c);
}

export const WOODBLOCK_LOOK: Look<FigureSpec> = {
  cast: CAST_BY_ID, extras: EXTRAS, color, shapes, backdrop,
  parts: (spec, st) => figureParts(spec, FIGURE, st),
  hold: 2,
  shadow: "rgba(43,38,48,0.24)",
  glow: "#ffd890",
  torn: 18,
  sign: { font: (px) => `500 ${px}px "${SERIF}"`, ink: (l) => (dark(l) ? "#fff0c8" : SUMI) },
  /** bands of mist sliding by */
  live(ctx, shot, wall, t) {
    const c = shot.set.outdoor ? mix(PAPER, SKIES[shot.light][0], dark(shot.light) ? 0.55 : 0.1) : mix(wall, PAPER, 0.5);
    for (let i = 0; i < 3; i++) {
      const r = (n: number) => hash(i, n, shot.set.id.length);
      const w = 420 + r(1) * 380;
      const x = ((r(2) * 1900 + t * (46 + i * 30)) % 2300) - 800;
      const y = (shot.set.outdoor ? 700 : 900) + i * 130 + r(3) * 60;
      const g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, rgba(c, 0)); g.addColorStop(0.25, rgba(c, 0.85)); g.addColorStop(0.75, rgba(c, 0.85)); g.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.roundRect(x, y, w, 40, 20); ctx.roundRect(x + w * 0.22, y + 34, w * 0.9, 32, 16); ctx.fill();
    }
  },
  /** petals on the wind, in front of everything */
  over(ctx, shot, f) {
    const t = f / 30;
    const c = shot.light === "night" ? ["#ffe9b0", "#f3b98c"] : ["#e9a696", "#f7d9cb"];
    for (let i = 0; i < 13; i++) {
      const r = (n: number) => hash(i, n, 77);
      const fall = (r(1) + t * (0.12 + r(2) * 0.12)) % 1;
      const x = ((r(3) * 1500 + t * (150 + r(4) * 170) + 60 * Math.sin(t * 2 + i)) % 1400) - 160;
      petal(ctx, x, -60 + fall * 2040, 0.8 + r(5) * (i % 5 ? 0.7 : 2), t * (1.4 + r(6) * 2) + i, c[i % 2]!);
    }
  },
  signature(ctx, from, to, u, _n, tr) {
    ctx.drawImage(from, 0, 0);
    const c = new OffscreenCanvas(FRAME.w, FRAME.h);
    const g = c.getContext("2d")!;
    g.fillStyle = "#1c1a26";
    g.fillRect(0, 0, FRAME.w, FRAME.h);
    ctx.drawImage(through(c, bloomMask(tr.seed + 5, Math.min(1, u * 1.5), 0.04)), 0, 0);
    if (u > 0.3) ctx.drawImage(through(to, bloomMask(tr.seed + 5, (u - 0.3) / 0.68, 0.07)), 0, 0);
  },
  finish(ctx) {
    ctx.drawImage(mat(), 0, 0);
    overlaySheet(ctx, (washi ??= noiseSheet(12, 40, 36, 512, [34, 3])), 0.34, FRAME.w, FRAME.h);
  },
};
