// A phone, a tablet or a page in a drawn film. The style draws its case, the hand and the line round it; what is on it is
// drawn here in the screen's own units, so a client's app keeps its real layout in every style.
import { inside, rect, turn, type C2, type P } from './pen';

/** a screen is 540 x 1040 of its own units, as in the client's pictures */
export const SCREEN = { w: 540, h: 1040 } as const;
export interface Held { /** the middle of the glass, and its height in the picture */ x: number; y: number; h: number; rot?: number; /** of another shape than a phone: width / height */ ratio?: number; back?: string }

/** Draws `show` on a screen that is h high, turned by rot, and gives its corners: top left, top right, bottom right, bottom left. */
export function screen(c: C2, o: Held, show: (c: C2, w: number, h: number) => void): P[] {
  const { x, y, h, rot = 0, ratio = SCREEN.w / SCREEN.h, back = '#ffffff' } = o, w = h * ratio, k = h / SCREEN.h, wide = SCREEN.h * ratio;
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(k, k); c.translate(-wide / 2, -SCREEN.h / 2);
  inside(c, rect(0, 0, wide, SCREEN.h), () => { c.fillStyle = back; c.fillRect(0, 0, wide, SCREEN.h); show(c, wide, SCREEN.h); });
  c.restore();
  return ([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]] as P[]).map((q) => { const [a, b] = turn(q, rot); return [x + a, y + b]; });
}
