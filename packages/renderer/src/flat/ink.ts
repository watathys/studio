// Ink and cel paint for the flat styles that have a line: flat colour printed a few pixels off a thin, broken ink line, with a light dry-brush tooth.
// Ported to TypeScript from Lemo-Opuscar's mid-century demo engine (toon.js), MIT, (c) 2026 SecondFirst Pty Ltd, trading
// as LemoLab; see THIRD_PARTY_NOTICES.md.
import { bounds, hash, rng, TAU, type Pt } from "./geom";

export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const TOOTH = 512;
interface Textures { dark: OffscreenCanvas; light: OffscreenCanvas; paper: OffscreenCanvas }
let made: Textures | null = null;

const sheet = (): [OffscreenCanvas, OffscreenCanvasRenderingContext2D] => {
  const c = new OffscreenCanvas(TOOTH, TOOTH);
  return [c, c.getContext("2d")!];
};

/** Smooth 2D noise, 0..1. */
export const noise = (seed: number) => (x: number, y = 0): number => {
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - ix, y - iy].map((q) => q * q * (3 - 2 * q)) as [number, number];
  const g = (a: number, b: number) => hash(a, b, seed);
  return (g(ix, iy) * (1 - u) + g(ix + 1, iy) * u) * (1 - v) + (g(ix, iy + 1) * (1 - u) + g(ix + 1, iy + 1) * u) * v;
};

function textures(): Textures {
  if (made) return made;
  const r = rng(4848);
  const n = noise(48);
  const [dark, d] = sheet();
  for (let i = 0; i < 3600; i++) {
    const [x, y, l, a] = [r() * TOOTH, r() * TOOTH, 2 + r() * 9, (r() - 0.5) * 0.35];
    d.strokeStyle = `rgba(40,25,15,${0.05 + r() * 0.16})`;
    d.lineWidth = 0.6 + r() * 1.6;
    d.beginPath(); d.moveTo(x, y); d.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); d.stroke();
  }
  const [light, g] = sheet();
  for (let i = 0; i < 2600; i++) {
    const [x, y] = [r() * TOOTH, r() * TOOTH];
    const q = 0.4 + r() * 1.3 * (n(x / 50, y / 50) + 0.2);
    g.fillStyle = `rgba(255,250,236,${0.1 + r() * 0.32})`;
    g.beginPath(); g.ellipse(x, y, q * 1.6, q, 0.1, 0, TAU); g.fill();
  }
  const [paper, p] = sheet();
  const img = p.createImageData(TOOTH, TOOTH);
  for (let y = 0; y < TOOTH; y++) for (let x = 0; x < TOOTH; x++) {
    const v = 128 + (n(x / 26, y / 26) * 0.6 + n(x / 11, y / 11) * 0.4 - 0.5) * 42 + (hash(x, y, 7) - 0.5) * 26;
    img.data.set([v, v, v, 255], (y * TOOTH + x) * 4);
  }
  p.putImageData(img, 0, 0);
  return (made = { dark, light, paper });
}

const patterns = new WeakMap<Ctx, Partial<Record<keyof Textures, CanvasPattern>>>();
function pattern(ctx: Ctx, name: keyof Textures): CanvasPattern {
  const own = patterns.get(ctx) ?? {};
  patterns.set(ctx, own);
  return (own[name] ??= ctx.createPattern(textures()[name], "repeat")!);
}

export function trace(ctx: Ctx, pts: readonly Pt[], closed = true): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  if (closed) ctx.closePath();
}

/** A closed ink outline: a ribbon whose width wanders, with short gaps where the pen lifted. */
export function inkLine(ctx: Ctx, pts: readonly Pt[], w: number, color: string, seed: number, breaks = 0.16): void {
  const P = [...pts, pts[0]!, pts[1] ?? pts[0]!];
  const at = [0];
  for (let i = 1; i < P.length; i++) at.push(at[i - 1]! + Math.hypot(P[i]![0] - P[i - 1]![0], P[i]![1] - P[i - 1]![1]));
  const total = at[at.length - 1]!;
  if (total < 1 || w <= 0) return;
  const n = Math.max(2, Math.ceil(total / Math.max(1.5, Math.min(w * 0.9, total / 60))));
  const wander = noise(seed * 13 + 5);
  const runs: [number, number, number][][] = [[]];
  for (let i = 0, j = 0; i <= n; i++) {
    const d = (total * i) / n;
    while (j < at.length - 2 && at[j + 1]! < d) j++;
    const u = (d - at[j]!) / Math.max(1e-6, at[j + 1]! - at[j]!);
    if (breaks > 0 && wander(d / (w * 11), 7.3) < breaks * 0.5) { if (runs[runs.length - 1]!.length) runs.push([]); continue; }
    const r = Math.max(0.08, 1 + 0.8 * (wander(d / (w * 16), 0.5) - 0.5)) * w * 0.5;
    runs[runs.length - 1]!.push([P[j]![0] + (P[j + 1]![0] - P[j]![0]) * u, P[j]![1] + (P[j + 1]![1] - P[j]![1]) * u, r]);
  }
  ctx.fillStyle = color;
  for (const run of runs) {
    if (run.length < 2) continue;
    const side = (s: 1 | -1): Pt[] => run.map(([x, y, r], i) => {
      const a = run[Math.max(0, i - 1)]!;
      const b = run[Math.min(run.length - 1, i + 1)]!;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [x - ((b[1] - a[1]) / l) * r * s, y + ((b[0] - a[0]) / l) * r * s] as const;
    });
    trace(ctx, [...side(1), ...side(-1).reverse()]);
    ctx.fill();
    for (const [x, y, r] of [run[0]!, run[run.length - 1]!]) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  }
}

/** One cel: the fill, printed `off` its line, with tooth; then the line. */
export function cel(ctx: Ctx, pts: readonly Pt[], o: { fill: string; line: number; ink: string; off: Pt; seed: number; grain?: number }): void {
  ctx.save();
  ctx.translate(o.off[0], o.off[1]);
  trace(ctx, pts);
  ctx.fillStyle = o.fill;
  ctx.fill();
  const k = o.grain ?? 0.35;
  if (k > 0) {
    const b = bounds(pts);
    ctx.clip();
    for (const [name, a] of [["dark", 0.6], ["light", 0.9]] as const) {
      ctx.globalAlpha = a * k;
      ctx.fillStyle = pattern(ctx, name);
      ctx.fillRect(b.x0 - 2, b.y0 - 2, b.x1 - b.x0 + 4, b.y1 - b.y0 + 4);
    }
  }
  ctx.restore();
  if (o.line > 0) inkLine(ctx, pts, o.line, o.ink, o.seed);
}

export function starburst(cx: number, cy: number, r: number, n: number, inner: number, rot = 0): Pt[] {
  return Array.from({ length: n * 2 }, (_, i) => {
    const a = rot + (i * Math.PI) / n - Math.PI / 2;
    const q = i % 2 ? r * inner : r;
    return [cx + Math.cos(a) * q, cy + Math.sin(a) * q] as const;
  });
}

/** Paper mottle and a warm edge over the finished picture. */
export function paperFinish(ctx: Ctx, w: number, h: number): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "overlay";
  ctx.globalAlpha = 0.24;
  ctx.fillStyle = pattern(ctx, "paper");
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "multiply";
  ctx.globalAlpha = 0.16;
  const g = ctx.createRadialGradient(w / 2, h * 0.48, h * 0.32, w / 2, h / 2, h * 0.72);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(1, "#6e5032");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** An outline that a hand cut or painted: long edges bow and wander a little. `amp` in pixels. */
export function wobble(p: readonly Pt[], amp: number, seed: number): Pt[] {
  const n = noise(seed * 7 + 3);
  return p.flatMap(([x, y], i) => {
    const [x1, y1] = p[(i + 1) % p.length]!;
    const steps = Math.max(1, Math.round(Math.hypot(x1 - x, y1 - y) / 34));
    return Array.from({ length: steps }, (_, k) => {
      const [px, py] = [x + ((x1 - x) * k) / steps, y + ((y1 - y) * k) / steps];
      return [px + (n(px / 46, py / 46) - 0.5) * amp * 2, py + (n(px / 46 + 40, py / 46) - 0.5) * amp * 2] as const;
    });
  });
}

/** A repeating sheet of soft noise round mid grey, for overlay. `coarse` sets the blotches, `fine` the grain. */
export function noiseSheet(seed: number, coarse: number, fine: number, size = 512, stretch: readonly [number, number] = [26, 26]): OffscreenCanvas {
  const c = new OffscreenCanvas(size, size);
  const g = c.getContext("2d")!;
  const img = g.createImageData(size, size);
  const n = noise(seed);
  const at = (x: number, y: number): number => n(x / stretch[0], y / stretch[1]) * 0.65 + n(x / (stretch[0] * 0.4), y / (stretch[1] * 0.4)) * 0.35;
  const fade = size / 4; // the last quarter melts into what comes before the first, so the sheet repeats without a seam
  const seamless = (x: number, y: number): number => {
    const [kx, ky] = [Math.max(0, 1 - (size - x) / fade), Math.max(0, 1 - (size - y) / fade)];
    const row = (v: number): number => (kx > 0 ? at(x, v) * (1 - kx) + at(x - size, v) * kx : at(x, v));
    return ky > 0 ? row(y) * (1 - ky) + row(y - size) * ky : row(y);
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const v = 128 + (seamless(x, y) - 0.5) * coarse + (hash(x, y, seed) - 0.5) * fine;
    img.data.set([v, v, v, 255], (y * size + x) * 4);
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** Lays a sheet over the whole frame. */
export function overlaySheet(ctx: Ctx, sheetOf: OffscreenCanvas, alpha: number, w: number, h: number, mode: GlobalCompositeOperation = "overlay", dx = 0, dy = 0): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, -dx, -dy);
  ctx.globalCompositeOperation = mode;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = ctx.createPattern(sheetOf, "repeat")!;
  ctx.fillRect(dx, dy, w, h);
  ctx.restore();
}
