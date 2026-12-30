// Drawing with light: soft lines added to the dark, laid along a form so they follow it, closer together where it turns
// away from us. The method (threads only, a hidden mask so nothing shines through, and the energy rule: a longer line
// gets thinner light) follows code-animation-skill's light painting (MIT, krisuuu2); the code is ours.
import { clamp, TAU, type Bounds, type Pt } from "../flat/geom";
import type { Ctx } from "../flat/ink";

/** A line this long, in pixels, gets its full light; longer ones share the same light out. */
const FULL_LIGHT = 420;
const LEAST_LIGHT = 0.34;

export const energy = (length: number): number => clamp(FULL_LIGHT / Math.max(1, length), LEAST_LIGHT, 1);

export function lengthOf(p: readonly Pt[]): number {
  let sum = 0;
  for (let i = 1; i < p.length; i++) sum += Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]);
  return sum;
}

/** One thread: a wide faint glow and a thin bright core. The caller sets `lighter`. */
export function thread(ctx: Ctx, p: readonly Pt[], color: string, width: number, alpha: number, closed = false): void {
  if (p.length < 2) return;
  const before = ctx.globalAlpha;
  const light = alpha * energy(lengthOf(p));
  ctx.beginPath();
  ctx.moveTo(p[0]![0], p[0]![1]);
  for (let i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(p[i]![0], p[i]![1], (p[i]![0] + p[i + 1]![0]) / 2, (p[i]![1] + p[i + 1]![1]) / 2); // no corners in light
  ctx.lineTo(p[p.length - 1]![0], p[p.length - 1]![1]);
  if (closed) ctx.closePath();
  ctx.strokeStyle = color;
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.lineWidth = width * 4;
  ctx.globalAlpha = before * light * 0.16;
  ctx.stroke();
  ctx.lineWidth = width;
  ctx.globalAlpha = before * light;
  ctx.stroke();
  ctx.globalAlpha = before;
}

/** `n` places across a round form, -1 to 1, crowding towards its edges. */
export const across = (n: number): number[] => Array.from({ length: n }, (_, i) => Math.sin((Math.PI / 2) * (((i + 0.5) / n) * 2 - 1)));

/** Threads that run the long way through a box, bulging like the surface of something round. `phase` lets them drift. */
export function flow(b: Bounds, n: number, phase: number, seed: number): Pt[][] {
  const [w, h] = [b.x1 - b.x0, b.y1 - b.y0];
  const tall = h >= w * 0.8;
  const [long, wide] = tall ? [h, w] : [w, h];
  const steps = Math.max(4, Math.min(24, Math.round(long / 26)));
  return across(n).map((v, i) => Array.from({ length: steps + 1 }, (_, k) => {
    const u = k / steps;
    const sway = Math.sin(u * TAU * 0.8 + seed * 1.7 + i * 0.35 + phase) * wide * 0.035 + Math.sin(u * TAU * 2.1 + seed + phase * 1.6 + i) * Math.min(4, wide * 0.02);
    const off = (v * wide) / 2 + sway;
    return tall ? [(b.x0 + b.x1) / 2 + off, b.y0 + u * h] as const : [b.x0 + u * w, (b.y0 + b.y1) / 2 + off] as const;
  }));
}

/** Long waves of light lying on dark water, closer together towards the horizon. */
export function waves(y0: number, y1: number, x0: number, x1: number, n: number, t: number, seed: number): { p: Pt[]; near: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const near = ((i + 0.5) / n) ** 1.7;
    const y = y0 + (y1 - y0) * near;
    const high = 3 + near * 30;
    const p: Pt[] = [];
    for (let x = x0; x <= x1; x += 30) {
      const k = x / (110 + near * 260);
      p.push([x, y + high * (Math.sin(k * 2.1 + i * 0.8 + t * 0.9 + seed) * 0.6 + Math.sin(k * 5.3 - t * 1.3 + i * 1.9) * 0.28)]);
    }
    return { p, near };
  });
}
