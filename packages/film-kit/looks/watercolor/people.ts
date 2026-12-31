// The people: small, round-shouldered, two or three wet strokes and a little pencil. No outlines round everything, faces are two
// dots and a warm cheek. They are drawn 120 to 300 px high: the land is the big thing.
import { ellipse, polar, type C2, type P } from '../flat/pen';
import { pose, type Build, type Joints, type Pose } from '../flat/rig';
import { pencil, stroke, wash } from './brush';

export const SMALL: Build = { hip: 0.36, chest: 0.6, neck: 0.66, shoulder: 0.075, pelvis: 0.05, arm: [0.15, 0.15], leg: [0.185, 0.185] };
export interface Soul {
  coat: string;
  skin?: string;
  hair?: string;
  hairdo?: 'bun' | 'bob' | 'short' | 'plait';
  scarf?: string;
  hat?: string;
  /** a coat to the knee or a long skirt */
  long?: boolean;
  /** what a hand holds: a stick to walk with, a lantern (its light is yours to paint) */
  holds?: 'stick' | 'lantern';
  /** the scarf and hem blow: -1 to 1 */
  wind?: number;
  look?: number;
}

export function soul(c: C2, ink: C2, p: Pose, o: Soul): Joints {
  const j = pose(SMALL, p), h = p.h, { skin = '#eab999', hair = '#6b5a55', wind = 0 } = o, s = j.side;
  const cut = (pts: P[], color: string, a = 0.95) => wash(c, pts, color, { a, over: true, seed: 2 });
  for (const [k, f] of [[j.knB, j.ftB], [j.knF, j.ftF]] as const) { stroke(c, [[(k[0] + j.hip[0]) / 2, (k[1] + j.hip[1]) / 2], k, f], '#4c4a5e', h * 0.05, { min: 0.8, over: true, a: 1 }); stroke(c, [f, [f[0] + s * h * 0.05, f[1]]], '#3b3444', h * 0.05, { min: 0.9, over: true, a: 1 }); }
  stroke(c, [j.shB, j.elB, j.haB], o.coat, h * 0.075, { min: 0.8, over: true, a: 1 });
  const hem = o.long ? 0.3 : 0.12, w = h * (o.long ? 0.17 : 0.13);
  cut([[j.neck[0] - h * 0.05, j.neck[1]], [j.shB[0] - s * h * 0.02, j.chest[1] + h * 0.03], [j.hip[0] - w - wind * h * 0.05, j.hip[1] + h * hem], [j.hip[0], j.hip[1] + h * (hem + 0.03)], [j.hip[0] + w - wind * h * 0.05, j.hip[1] + h * hem], [j.shF[0] + s * h * 0.02, j.chest[1] + h * 0.03], [j.neck[0] + h * 0.05, j.neck[1]]], o.coat);
  const r = h * 0.115, head = polar(j.neck, j.head - Math.PI / 2, r * 0.95);
  if (o.scarf) stroke(c, [[j.neck[0], j.neck[1] + h * 0.02], [j.neck[0] - s * h * 0.1, j.neck[1] + h * (0.05 - 0.03 * wind)], [j.neck[0] - s * h * 0.22, j.neck[1] + h * (0.1 - 0.12 * wind)]], o.scarf, h * 0.065, { min: 0.6, over: true, a: 1 });
  cut(ellipse(head[0], head[1], r, r * 1.05, 0, 14), skin, 1);
  wash(c, ellipse(head[0] + s * r * 0.35, head[1] + r * 0.25, r * 0.3, r * 0.22, 0, 10), '#e88f7c', { a: 0.5 });
  const back = (a: number, d: number): P => polar(head, j.head - Math.PI / 2 + a * s, r * d);
  if (o.hairdo !== undefined) {
    cut([back(0.75, 0.95), back(0.1, 1.14), back(-0.7, 1.16), back(-1.5, 1.14), back(-2.2, 1.02), back(-1.5, 0.5), back(-0.3, 0.5)], hair, 1);
    if (o.hairdo === 'bun') cut(ellipse(back(-0.75, 1.42)[0], back(-0.75, 1.42)[1], r * 0.46, r * 0.42, 0, 12), hair, 1);
    if (o.hairdo === 'bob') cut([back(-0.8, 1.15), back(-1.9, 1.3), back(-2.5, 1.35), back(-2.3, 0.7), back(-1.2, 0.6)], hair, 1);
    if (o.hairdo === 'plait') stroke(c, [back(-1.6, 1), back(-1.9, 1.7), back(-2.1 + wind * 0.3, 2.5)], hair, h * 0.05, { over: true, a: 1 });
  }
  if (o.hat) { cut([back(-1.35, 0.95), back(-0.8, 1.5), back(0, 1.62), back(0.8, 1.5), back(1.35, 0.95)], o.hat, 1); stroke(c, [back(-1.6, 1.25), back(0, 0.72), back(1.6, 1.25)], o.hat, h * 0.045, { min: 0.6, over: true, a: 1 }); }
  if (o.scarf) stroke(c, [[j.neck[0] - h * 0.06, j.neck[1] + h * 0.015], [j.neck[0] + h * 0.065, j.neck[1] + h * 0.02]], o.scarf, h * 0.075, { min: 0.8, over: true, a: 1 });
  stroke(c, [j.shF, j.elF, j.haF], o.coat, h * 0.08, { min: 0.8, over: true, a: 1 });
  wash(c, ellipse(j.haF[0], j.haF[1], h * 0.03, h * 0.03, 0, 10), skin, { over: true, a: 1 });
  if (o.holds === 'stick') pencil(ink, [[j.haF[0], j.haF[1] - h * 0.03], [j.haF[0] + s * h * 0.05, p.y]], Math.max(3, h * 0.022), { color: '#4a3a36', a: 1 });
  if (o.holds === 'lantern') { const l: P = [j.haF[0], j.haF[1] + h * 0.1]; wash(c, [[l[0] - h * 0.04, l[1] - h * 0.04], [l[0] + h * 0.04, l[1] - h * 0.04], [l[0] + h * 0.05, l[1] + h * 0.06], [l[0] - h * 0.05, l[1] + h * 0.06]], '#ffd873', { over: true, a: 1, round: false }); pencil(ink, [[j.haF[0], j.haF[1]], [l[0], l[1] - h * 0.04]], 3, { a: 1 }); }
  // pencil: only the coat's edge and the face
  pencil(ink, [[j.neck[0] + s * h * 0.05, j.neck[1]], [j.shF[0] + s * h * 0.03, j.chest[1] + h * 0.05], [j.hip[0] + s * w - wind * h * 0.05, j.hip[1] + h * hem]], Math.max(1.6, h * 0.009), { a: 0.6 });
  for (const e of [0.12, 0.62]) { ink.beginPath(); ink.ellipse(head[0] + s * r * (e + (o.look ?? 0) * 0.1), head[1] - r * 0.02, r * 0.09, r * 0.13, 0, 0, 7); ink.fillStyle = '#33303c'; ink.fill(); }
  return j;
}

/** a small dog that trots: phase 0 to 1 is one step */
export function dog(c: C2, ink: C2, x: number, y: number, h: number, phase: number, o: { color?: string; face?: number; up?: number } = {}): void {
  const { color = '#8a5a3c', face: s = 1, up = 0 } = o, b = y - h * 0.5 - Math.abs(Math.sin(phase * Math.PI * 2)) * h * 0.05;
  const leg = (at: number, u: number) => { const w = Math.sin((phase + u) * Math.PI * 2); stroke(c, [[x + s * at * h, b], [x + s * (at + w * 0.12) * h, y - h * 0.22], [x + s * (at + w * 0.2) * h, y - Math.max(0, -Math.cos((phase + u) * Math.PI * 2)) * h * 0.1]], color, h * 0.13, { min: 0.7, over: true, a: 1 }); };
  leg(-0.42, 0); leg(0.34, 0.5); leg(-0.3, 0.55); leg(0.44, 0.05);
  wash(c, ellipse(x, b, h * 0.58, h * 0.22, 0, 14), color, { over: true, a: 1 });
  stroke(c, [[x - s * h * 0.5, b - h * 0.05], [x - s * h * 0.78, b - h * 0.3], [x - s * h * 0.74, b - h * (0.55 + 0.08 * Math.sin(phase * 25))]], color, h * 0.11, { over: true, a: 1 });
  const hx = x + s * h * 0.62, hy = b - h * (0.32 + up * 0.16);
  wash(c, ellipse(hx, hy, h * 0.24, h * 0.21, 0, 12), color, { over: true, a: 1 });
  wash(c, ellipse(hx + s * h * 0.22, hy + h * 0.06, h * 0.13, h * 0.09, 0, 10), color, { over: true, a: 1 });
  stroke(c, [[hx - s * h * 0.12, hy - h * 0.14], [hx - s * h * 0.24, hy + h * 0.02], [hx - s * h * 0.2, hy + h * 0.16]], '#5c3826', h * 0.13, { over: true, a: 1 });
  ink.beginPath(); ink.arc(hx + s * h * 0.07, hy - h * 0.03, h * 0.028, 0, 7); ink.arc(hx + s * h * 0.34, hy + h * 0.03, h * 0.035, 0, 7); ink.fillStyle = '#2e2530'; ink.fill();
}
