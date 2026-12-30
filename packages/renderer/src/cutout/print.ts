// How a picture is printed and cut out: halftone dots in the shade of every shape, and one rim of white paper with a
// soft shadow round the whole piece, as scissors leave it. The rim (a slightly wandering cream edge over a contact
// shadow) follows reels-edit's cut.py, MIT, (c) 2026 reels-edit contributors; see THIRD_PARTY_NOTICES.md.
import { bounds, TAU, type Bounds, type Pt } from "../flat/geom";
import { trace, wobble, type Ctx } from "../flat/ink";
import type { Shape } from "../flat/shapes";

export const RIM = "#f1ece2";

const TILE = 14;
const DOTS = new Map<number, OffscreenCanvas>();
function dots(r: number): OffscreenCanvas {
  const have = DOTS.get(r);
  if (have) return have;
  const c = new OffscreenCanvas(TILE, TILE);
  const g = c.getContext("2d")!;
  g.fillStyle = "#2a1c14";
  for (const [x, y] of [[0, 0], [TILE, 0], [0, TILE], [TILE, TILE], [TILE / 2, TILE / 2]] as const) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  DOTS.set(r, c);
  return c;
}

/** Shade in three sizes of dot, from the lit side to the far one. Call it with the shape clipped. */
const SHADE: readonly (readonly [number, number])[] = [[0.42, 1.7], [0.62, 2.5], [0.82, 3.4]];
export function halftone(ctx: Ctx, b: Bounds, strength: number): void {
  const [w, h] = [b.x1 - b.x0, b.y1 - b.y0];
  const lean = Math.min(w, h) * 0.35; // the edge of the shade slants, so it reads as light from the upper left
  ctx.save();
  ctx.globalAlpha = strength;
  for (const [from, r] of SHADE) {
    ctx.fillStyle = ctx.createPattern(dots(r), "repeat")!;
    ctx.beginPath();
    if (h >= w) { ctx.moveTo(b.x0, b.y0 + h * from + lean); ctx.lineTo(b.x1, b.y0 + h * from - lean); ctx.lineTo(b.x1, b.y1); ctx.lineTo(b.x0, b.y1); }
    else { ctx.moveTo(b.x0 + w * from + lean, b.y0); ctx.lineTo(b.x1, b.y0); ctx.lineTo(b.x1, b.y1); ctx.lineTo(b.x0 + w * from - lean, b.y1); }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

const SMALL = 12;
/** One piece of paper behind everything in `shapes`, `wide` pixels past it, lying on the page. */
export function rim(ctx: Ctx, shapes: readonly Shape[], wide: number, seed: number, o: { shadow?: number; color?: string } = {}): void {
  const outlines = shapes.flatMap((s, i): (readonly Pt[])[] => {
    const b = bounds(s.p);
    const size = Math.max(b.x1 - b.x0, b.y1 - b.y0);
    return size < SMALL ? [] : [size > 60 ? wobble(s.p, wide * 0.22, seed + i) : s.p];
  });
  if (!outlines.length) return;
  const drop = o.shadow ?? 1;
  ctx.save();
  ctx.beginPath();
  for (const p of outlines) { p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }
  ctx.lineJoin = "round";
  ctx.lineWidth = wide * 2;
  ctx.strokeStyle = ctx.fillStyle = o.color ?? RIM;
  if (drop > 0) { ctx.shadowColor = `rgba(24,16,8,${0.5 * drop})`; ctx.shadowBlur = 16; ctx.shadowOffsetY = 11; }
  ctx.stroke();
  ctx.shadowColor = "transparent";
  ctx.fill();
  ctx.restore();
}

/** A shape as it is printed: flat colour, a little light from the upper left, dots in the shade. */
export function printed(ctx: Ctx, s: Shape, c: string, o: { dots: number; edge: number }): void {
  const b = bounds(s.p);
  trace(ctx, s.p);
  ctx.fillStyle = c;
  ctx.fill();
  if (o.dots > 0 && !s.lit && Math.min(b.x1 - b.x0, b.y1 - b.y0) > 18) {
    ctx.save();
    ctx.clip();
    halftone(ctx, b, o.dots);
    ctx.restore();
  }
  const w = (s.line ?? 1) * o.edge;
  if (w > 0) { trace(ctx, s.p); ctx.lineJoin = "round"; ctx.lineWidth = w; ctx.strokeStyle = "rgba(38,26,18,0.5)"; ctx.stroke(); }
}
