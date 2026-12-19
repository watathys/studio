// A watercolour wash: one shape of thin paint on white paper, for styles that paint with water.
import { rgba, scale } from "./color";
import { bounds, hash, type Pt } from "./geom";
import { noiseSheet, trace, type Ctx } from "./ink";

export const PAPER = "#fdf9f0";

let pigment: OffscreenCanvas | null = null;
const grainOf = new WeakMap<Ctx, CanvasPattern>();
const grain = (ctx: Ctx): CanvasPattern => {
  const have = grainOf.get(ctx) ?? ctx.createPattern((pigment ??= noiseSheet(71, 150, 26, 512, [70, 60])), "repeat")!;
  grainOf.set(ctx, have);
  return have;
};

/** One wash: thin where the brush left it, darker where the water stopped. */
export function wash(ctx: Ctx, p: readonly Pt[], c: string, seed: number, big: boolean, blotch = 0.5): void {
  const b = bounds(p);
  const [w, h] = [b.x1 - b.x0, b.y1 - b.y0];
  ctx.save();
  trace(ctx, p);
  ctx.clip();
  ctx.fillStyle = c;
  ctx.fillRect(b.x0, b.y0, w, h);
  const a = hash(seed, 2) * Math.PI;
  const [cx, cy, d] = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, Math.hypot(w, h) / 2];
  const g = ctx.createLinearGradient(cx - Math.cos(a) * d, cy - Math.sin(a) * d, cx + Math.cos(a) * d, cy + Math.sin(a) * d);
  g.addColorStop(0, rgba(PAPER, 0.42));
  g.addColorStop(0.5, rgba(PAPER, 0.06));
  g.addColorStop(1, rgba(scale(c, 0.66), 0.4));
  ctx.fillStyle = g;
  ctx.fillRect(b.x0, b.y0, w, h);
  if (big) {
    ctx.globalCompositeOperation = "overlay";
    ctx.globalAlpha = blotch;
    ctx.fillStyle = grain(ctx);
    ctx.fillRect(b.x0, b.y0, w, h);
    ctx.globalCompositeOperation = "source-over";
  }
  const edge = scale(c, 0.6);
  const wet = Math.min(1, Math.min(w, h) / 60);
  ctx.strokeStyle = edge;
  for (const [lw, al] of [[18, 0.1], [8, 0.16], [3.4, 0.34]] as const) { ctx.globalAlpha = al; ctx.lineWidth = lw * wet; trace(ctx, p); ctx.stroke(); }
  ctx.restore();
}
