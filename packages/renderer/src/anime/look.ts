// Retro anime's paint: cels with one hard shadow, airbrushed skies, light that blooms, and the noise of an old tape.
import { FRAME } from "../flat/camera";
import { mix, paint, rgba, tone, type Palette, type Tone } from "../flat/color";
import { figureParts, type FigureLook, type FigureSpec } from "../flat/figure";
import { BLOCK } from "../flat/fonts";
import { bounds, clamp, ellipse, hash, TAU, type Pt } from "../flat/geom";
import { inkLine, noiseSheet, overlaySheet, trace, type Ctx } from "../flat/ink";
import type { Job, Kind, Look } from "../flat/look";
import type { Light } from "../flat/plan";
import type { Shape } from "../flat/shapes";
import { CAST_BY_ID, EXTRAS } from "./cast";
import { animeHead } from "./head";

const INK = "#21163a";
const SHADOW = "#43267c";

const PALETTE: Palette = {
  wall: "#8cc8e8", wall2: "#f7b3c6", trim: "#fff1e6", floor: "#e09a86", floor2: "#8f7fc4", rug: "#ff6f91", wood: "#c77f5f", woodD: "#83496a",
  metal: "#c9d2ee", metalD: "#8089bd", dark: "#2b2450", white: "#ffffff", paper: "#fff1e6",
  accent: "#ff4f7b", accentD: "#c9306a", accent2: "#21b4d6", accent2D: "#1b7fb4", accent3: "#ffd04a", accent3D: "#e8508c",
  glass: "#a8e4f8", glow: "#fff6c4", leaf: "#3fc090", leafD: "#1f8a7c", pot: "#ff8a5f",
  sky: "#3f9be8", cloud: "#ffffff", sun: "#ffd04a", hill: "#3fa88c", hill2: "#7fd0a0", grass: "#37a07a", road: "#7a70b0",
  build: "#7a84d0", build2: "#5a5fb4", build3: "#b48ad4", board: "#fdf7ff", boardEdge: "#3a2f6b", cash: "#6fd09a", gold: "#ffd04a",
};
const TONES: Readonly<Record<Light, Tone>> = {
  day: { tint: "#ffffff", k: 0, dim: 1 }, golden: { tint: "#ff7a5c", k: 0.3, dim: 1 },
  dusk: { tint: "#a02a90", k: 0.46, dim: 0.92 }, night: { tint: "#151a66", k: 0.66, dim: 0.9 },
};
/** The airbrushed sky, top to bottom. */
const SKIES: Readonly<Record<Light, readonly string[]>> = {
  day: ["#1f6fd0", "#4fb0f0", "#c8f0fa"], golden: ["#4a3a9c", "#f0567f", "#ffb35a", "#ffe9a0"], dusk: ["#1c1450", "#7a1f8c", "#ff3f86", "#ff9a5c"], night: ["#070a2c", "#141d5c", "#3a2f94"],
};
const RIMS: Readonly<Record<Light, string | null>> = { day: null, golden: "#fff0b8", dusk: "#ff9ad0", night: "#5fe0ff" };
const dark = (l: Light): boolean => l === "dusk" || l === "night";
const FIGURE: FigureLook = { ink: INK, blush: "#ff9aa0", nose: "#c46a62", mouth: "#b02a4a", head: 1.2, outlineHands: true, drawHead: animeHead };

function color(s: Shape, kind: Kind, light: Light): string {
  const c = paint(PALETTE, s.c);
  const t = TONES[light];
  if (kind === "mark" || kind === "deco" || s.lit) return c;
  if (kind === "person") return tone(c, t, 0.34);
  if (kind === "extra") return mix(tone(c, t, 0.8), tone(PALETTE.wall, t), 0.25);
  if (kind === "near") return mix(tone(c, t), INK, 0.6);
  return tone(c, t, kind === "prop" ? 0.55 : 1);
}

const LINES: Readonly<Record<Kind, number>> = { wall: 0, cloud: 0, set: 2.6, person: 3.8, extra: 2.2, prop: 3.6, mark: 2.6, deco: 6, near: 0 };
const moved = (p: readonly Pt[], dx: number, dy: number): Pt[] => p.map(([x, y]) => [x + dx, y + dy] as const);
/** One hard shadow: the shape again, slid towards the light, over a darker copy of itself; and a thin lit edge. */
function cel(ctx: Ctx, p: readonly Pt[], d: number, lit: string | CanvasGradient, shade: string, rim: string | null): void {
  ctx.save();
  trace(ctx, p);
  ctx.clip();
  if (rim) { ctx.fillStyle = rim; ctx.fill(); trace(ctx, moved(p, 3.6, 2.4)); ctx.clip(); }
  trace(ctx, p);
  ctx.fillStyle = shade;
  ctx.fill();
  trace(ctx, moved(p, -d, -d * 0.5));
  ctx.fillStyle = lit;
  ctx.fill();
  ctx.restore();
}
function shapes(ctx: Ctx, list: readonly Shape[], paintOf: (s: Shape) => string, job: Job): void {
  const lives = job.kind === "person" || job.kind === "extra" || job.kind === "prop";
  const rim = job.kind === "person" ? RIMS[job.light] : null;
  list.forEach((s, i) => {
    const b = bounds(s.p);
    const size = Math.min(b.x1 - b.x0, b.y1 - b.y0);
    const c = paintOf(s);
    let fill: string | CanvasGradient = c;
    if (job.kind === "set" && size > 60 && !s.lit) {
      fill = ctx.createLinearGradient(b.x0, b.y0, b.x0, b.y1);
      fill.addColorStop(0, mix(c, "#ffffff", 0.14));
      fill.addColorStop(1, mix(c, SHADOW, 0.2));
    }
    trace(ctx, s.p);
    ctx.fillStyle = fill;
    ctx.fill();
    if (job.kind === "cloud") cel(ctx, s.p, 26, c, mix(c, dark(job.light) ? "#ff5f9a" : "#7fb4f0", 0.5), null);
    else if (size > 24 && !s.lit && s.line !== 0 && job.kind !== "wall") cel(ctx, s.p, clamp(size * 0.17, 5, lives ? 15 : 24), fill, mix(c, SHADOW, lives ? 0.42 : 0.26), rim);
    const w = (s.line ?? 1) * LINES[job.kind];
    if (w > 0) inkLine(ctx, s.p, w, INK, job.seed + i, 0);
  });
}

/** Sky, stars and the striped sun; indoors, light through a blind. */
function backdrop(ctx: Ctx, shot: Parameters<NonNullable<Look<FigureSpec>["backdrop"]>>[1], wall: string): void {
  const y = shot.set.floorY;
  const { light } = shot;
  if (!shot.set.outdoor) {
    const g = ctx.createLinearGradient(0, -100, 0, y);
    g.addColorStop(0, rgba(dark(light) ? "#0c0838" : "#7a3fb0", 0.46));
    g.addColorStop(0.6, "rgba(120,60,170,0)");
    g.addColorStop(1, rgba("#fff0d8", dark(light) ? 0.06 : 0.3));
    ctx.fillStyle = g;
    ctx.fillRect(-360, -360, 1800, y + 360);
    ctx.fillStyle = rgba(light === "night" ? "#5fe0ff" : light === "dusk" ? "#ff6fb0" : "#fff6d0", dark(light) ? 0.15 : 0.34);
    for (let i = 0; i < 7; i++) { trace(ctx, [[120 + i * 14, 330 + i * 92], [1000 + i * 14, 130 + i * 92], [1000 + i * 14, 184 + i * 92], [120 + i * 14, 384 + i * 92]]); ctx.fill(); }
    return;
  }
  const sky = SKIES[light];
  const g = ctx.createLinearGradient(0, -260, 0, y);
  sky.forEach((c, i) => g.addColorStop(i / (sky.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(-360, -360, 1800, y + 360);
  if (dark(light)) for (let i = 0; i < 130; i++) {
    const r = (n: number) => hash(i, n, 12);
    ctx.fillStyle = rgba("#ffffff", 0.35 + r(3) * 0.6);
    ctx.beginPath(); ctx.arc(-360 + r(1) * 1800, -360 + r(2) * 1050, 1 + r(4) * 2.6, 0, TAU); ctx.fill();
  }
  if (light === "day") return;
  const [cx, cy, q] = light === "night" ? [800, 260, 110] as const : [560, 830, 330] as const;
  const s = ctx.createLinearGradient(0, cy - q, 0, cy + q);
  s.addColorStop(0, light === "night" ? "#fdfbff" : "#fff3a0");
  s.addColorStop(1, light === "night" ? "#b8c4ff" : light === "dusk" ? "#ff2f7f" : "#ff6a4a");
  ctx.save();
  ctx.shadowColor = light === "night" ? "#aab8ff" : "#ff7aa0";
  ctx.shadowBlur = 90;
  ctx.fillStyle = s;
  ctx.beginPath(); // a disc with slots cut out of its lower half
  if (light === "night") ctx.arc(cx, cy, q, 0, TAU);
  else for (let top = -q, k = 0; top < q; k++) {
    const h = top < 0 ? q : Math.max(8, 46 - k * 6);
    const edge = (v: number) => Math.sqrt(Math.max(0, q * q - v * v));
    const left: Pt[] = [];
    const right: Pt[] = [];
    for (let i = 0; i <= 14; i++) { const v = Math.min(q, top + (h * i) / 14); left.push([cx - edge(v), cy + v]); right.unshift([cx + edge(v), cy + v]); }
    [...left, ...right].forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    ctx.closePath();
    top += h + 9 + k * 4;
  }
  ctx.fill();
  ctx.restore();
  void wall;
}

const BIG = new Set(["shocked", "surprised", "angry", "excited", "joy", "laugh", "determined"]);
/** Lines that race in from the edge of the frame towards the face. */
function speedLines(ctx: Ctx, seed: number, inner: number, ink: string, alpha: number, n = 70): void {
  const [cx, cy] = [FRAME.w / 2, FRAME.h * 0.42];
  ctx.save();
  ctx.fillStyle = ink;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = ((i + hash(seed, i, 1) * 0.9) / n) * TAU;
    const w = 0.006 + hash(seed, i, 2) * 0.018;
    const r = inner * (0.9 + hash(seed, i, 3) * 0.7);
    ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 1.35);
    ctx.lineTo(cx + Math.cos(a - w) * 1700, cy + Math.sin(a - w) * 1700);
    ctx.lineTo(cx + Math.cos(a + w) * 1700, cy + Math.sin(a + w) * 1700);
  }
  ctx.fill();
  ctx.restore();
}

let small: OffscreenCanvas | null = null;
let tape: OffscreenCanvas | null = null;
function finish(ctx: CanvasRenderingContext2D, f: number): void {
  const [w, h] = [FRAME.w, FRAME.h];
  small ??= new OffscreenCanvas(w / 6, h / 6);
  const g = small.getContext("2d")!;
  g.globalCompositeOperation = "copy";
  g.filter = "brightness(0.82) contrast(1.7) blur(4px)"; // only what is bright spreads
  g.drawImage(ctx.canvas, 0, 0, w / 6, h / 6);
  ctx.save();
  ctx.imageSmoothingQuality = "high";
  ctx.globalCompositeOperation = "screen";
  ctx.globalAlpha = 0.26;
  ctx.drawImage(small, 0, 0, w, h);
  ctx.restore();
  overlaySheet(ctx, (tape ??= noiseSheet(64, 14, 70, 512, [40, 6])), 0.24, w, h, "overlay", hash(f, 1) * 500, hash(f, 2) * 500);
  ctx.save();
  ctx.fillStyle = "rgba(20,8,50,0.085)";
  for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 2.4);
  const band = ((f * 9) % (h + 500)) - 250; // the picture rolls a little
  const b = ctx.createLinearGradient(0, band, 0, band + 240);
  b.addColorStop(0, "rgba(255,255,255,0)"); b.addColorStop(0.5, "rgba(255,255,255,0.05)"); b.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = b;
  ctx.fillRect(0, band, w, 240);
  ctx.restore();
}

export const ANIME_LOOK: Look<FigureSpec> = {
  cast: CAST_BY_ID, extras: EXTRAS, color, shapes, backdrop, finish,
  parts: (spec, st) => figureParts(spec, FIGURE, st),
  hold: 2,
  shadow: "rgba(30,14,70,0.42)",
  glow: "#ffd8f0",
  sign: { font: (px) => `900 ${px}px "${BLOCK}"`, ink: (l) => (dark(l) ? "#fff27a" : "#e6285f"), under: (l) => (dark(l) ? "#ff3f9a" : "#ffc2d6") },
  /** lights out of focus, drifting */
  live(ctx, shot, _wall, t) {
    const tints = dark(shot.light) ? ["#ff5fb0", "#5fe0ff", "#ffe07a"] : ["#ffffff", "#fff0b0", "#ffc0d8"];
    for (let i = 0; i < 12; i++) {
      const r = (n: number) => hash(i, n, shot.set.id.length + 7);
      const q = (r(1) + t * (0.05 + r(2) * 0.07)) % 1;
      const [x, y, size] = [60 + r(3) * 960 + 30 * Math.sin(t * 1.3 + i), 1150 - q * 1150, 10 + r(4) * 30];
      ctx.fillStyle = rgba(tints[i % 3]!, 0.3 * Math.sin(q * Math.PI));
      trace(ctx, ellipse(x, y, size, size));
      ctx.fill();
    }
  },
  /** the world streaks when somebody feels something */
  over(ctx, shot, f, s) {
    if (s > 0.5 || !shot.cast.some((c) => !c.part.calm && BIG.has(c.part.face))) return;
    speedLines(ctx, Math.floor(f / 2), 560 + s * 900, "#ffffff", 0.75 * (1 - s / 0.5));
  },
  /** black on white, white on black, and there */
  signature(ctx, from, to, u, n) {
    if (u >= 0.5) {
      const k = 1 + 0.16 * (1 - (u - 0.5) * 2) ** 3;
      ctx.drawImage(to, (FRAME.w * (1 - k)) / 2, (FRAME.h * (1 - k)) / 2, FRAME.w * k, FRAME.h * k);
      speedLines(ctx, n, 300 + (u - 0.5) * 2200, "#ffffff", 1 - (u - 0.5) * 2, 90);
      return;
    }
    const k = 1 + u * 0.6;
    ctx.save();
    ctx.filter = u < 0.25 ? "grayscale(1) contrast(9) brightness(1.5)" : "grayscale(1) contrast(9) brightness(1.5) invert(1)";
    ctx.drawImage(from, (FRAME.w * (1 - k)) / 2, (FRAME.h * (1 - k)) / 2, FRAME.w * k, FRAME.h * k);
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = u < 0.25 ? "#ffe3ec" : "#ff4f7b";
    ctx.fillRect(0, 0, FRAME.w, FRAME.h);
    ctx.restore();
    speedLines(ctx, n, 420, u < 0.25 ? INK : "#ffffff", 1, 60);
  },
};
