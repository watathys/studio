// Puts the old and the new picture of a transition together on a 2D canvas, as transitions.ts lays them out.
import { FRAME } from "./camera";
import { clamp, type Pt } from "./geom";
import { ragged, type TransFrame } from "./transitions";

const GHOST_GAP = 18; // pixels between the copies a smear is made of
const BEHIND = "#1b1618"; // seen for an instant where a picture has left a gap

export function outline(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, p: readonly Pt[]): void {
  ctx.beginPath();
  p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

/** `torn`: how ragged cut edges are, pixels. */
export function compose(ctx: CanvasRenderingContext2D, t: TransFrame, pic: (which: "from" | "to") => CanvasImageSource, torn = 0): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = BEHIND;
  ctx.fillRect(0, 0, FRAME.w, FRAME.h);
  t.layers.forEach((l, n) => {
    ctx.save();
    if (l.clip) { outline(ctx, torn ? ragged(l.clip, torn, n + 3) : l.clip); ctx.clip(); }
    const img = pic(l.pic);
    const { x, y, s, a } = l.sit;
    const draw = (dx: number, dy: number, da: number) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.translate(FRAME.w / 2 + x + dx, FRAME.h / 2 + y + dy);
      ctx.rotate(a + da);
      ctx.scale(s, s);
      ctx.drawImage(img, -FRAME.w / 2, -FRAME.h / 2, FRAME.w, FRAME.h);
    };
    const [mx, my] = l.smear ?? [0, 0];
    const far = Math.hypot(mx, my);
    const ghosts = Math.round(clamp(Math.max(far, (l.swirl ?? 0) * 900) / GHOST_GAP, 7, 30));
    if (far > 8 || (l.swirl ?? 0) > 0.01) for (let k = 0; k < ghosts; k++) {
      // each copy weighs the same in the end: 1, 1/2, 1/3 ...
      ctx.globalAlpha = 1 / (k + 1);
      const q = k / (ghosts - 1) - 0.5;
      draw(mx * q, my * q, (l.swirl ?? 0) * q);
    } else { ctx.globalAlpha = l.alpha ?? 1; draw(0, 0, 0); }
    ctx.restore();
  });
}
