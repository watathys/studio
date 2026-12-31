// The people are shadows with a thin edge of light: no face, no colour, a long coat, a big head bowed. They are drawn in metres
// and are rarely over 1.7. What they feel is in the angle of the neck and how long their shadow is.
import { alpha, brush, curve, ellipse, fill, line, polar, type C2, type P } from '../flat/pen';
import { pose, type Build, type Joints, type Pose } from '../flat/rig';
import { see, type Eye, type Lamp, type V } from './space';

export const SHADOW: Build = { hip: 0.47, chest: 0.77, neck: 0.82, shoulder: 0.075, pelvis: 0.035, arm: [0.2, 0.2], leg: [0.24, 0.24] };
export interface Shadow { coat?: 'long' | 'short' | 'dress'; hat?: boolean; hair?: 'none' | 'long' | 'bun'; /** 0 to 1 how strong the edge of light is */ rim?: number; rimColor?: string; color?: string; sits?: boolean }

function body(c: C2, p: Pose, o: Shadow, color: string): Joints {
  const j = pose(SHADOW, p), h = p.h, s = j.side, w = h * 0.045;
  const limb = (a: P, b: P, d: P, k = 1) => brush(c, [a, b, d], color, (u) => w * k * (1.25 - 0.55 * u));
  if (o.sits) { const kn: P = [j.hip[0] + s * h * 0.22, j.hip[1] - h * 0.01], ft: P = [kn[0] - s * h * 0.02, p.y]; limb(j.hip, kn, ft, 1.3); line(c, [ft, [ft[0] + s * h * 0.07, ft[1]]], color, w * 0.8); }
  else for (const [q, f] of [[j.knB, j.ftB], [j.knF, j.ftF]] as const) { limb(j.hip, q, f, 1.05); line(c, [f, [f[0] + s * h * 0.05, f[1]]], color, w * 0.75); }
  limb(j.shB, j.elB, j.haB, 0.9);
  const hem = o.sits ? 0.03 : o.coat === 'short' ? 0.08 : 0.27, flare = o.coat === 'dress' ? 0.15 : 0.1;
  fill(c, curve([[j.neck[0] - h * 0.03, j.neck[1]], [j.shB[0] - s * h * 0.03, j.chest[1] + h * 0.02], [j.hip[0] - h * 0.075, j.hip[1] - h * 0.03], [j.hip[0] - h * flare, j.hip[1] + h * hem], [j.hip[0] + h * flare, j.hip[1] + h * hem], [j.hip[0] + h * 0.075, j.hip[1] - h * 0.03], [j.shF[0] + s * h * 0.03, j.chest[1] + h * 0.02], [j.neck[0] + h * 0.03, j.neck[1]]], true), color);
  const r = h * 0.076, m = polar(j.neck, j.head - Math.PI / 2, r * 1.1); line(c, [j.neck, m], color, h * 0.036); fill(c, ellipse(m[0], m[1], r * 0.92, r * 1.12, j.head), color);
  const at = (a: number, d: number): P => polar(m, j.head - Math.PI / 2 + a * s, r * d);
  if (o.hair === 'long') fill(c, [at(0.5, 1.15), at(-0.4, 1.3), at(-1.4, 1.35), at(-2.3, 2), at(-2.7, 2.2), at(-2.6, 1)], color, true); if (o.hair === 'bun') fill(c, ellipse(at(-0.9, 1.5)[0], at(-0.9, 1.5)[1], r * 0.45, r * 0.42), color);
  if (o.hat) { fill(c, [at(-1.1, 0.95), at(-0.62, 1.95), at(0.62, 1.95), at(1.1, 0.95)], color); line(c, [at(-1.35, 1.75), at(1.35, 1.75)], color, r * 0.26); }
  limb(j.shF, j.elF, j.haF, 0.9); return j;
}
/** a person at v (metres), h metres tall. The lamp gives the edge on the side it is on, and the shadow on the floor away from it */
export function person(room: C2, shade: C2, e: Eye, l: Lamp, v: V, h: number, p: Omit<Pose, 'x' | 'y' | 'h'>, o: Shadow = {}): Joints {
  const f = see(e, v), L = see(e, l.at), px = h * f.s, side = L.p[0] > f.p[0] ? 1 : -1, up = L.p[1] < f.p[1] - px ? 1 : 0;
  // the shadow on the floor
  const dx = v[0] - l.at[0], dz = v[2] - l.at[2], d = Math.hypot(dx, dz) || 0.01, long = Math.min(9, (h * d) / Math.max(0.3, l.at[1] - h) + 0.5), end = see(e, [v[0] + (dx / d) * long, v[1], v[2] + (dz / d) * long]);
  const g = room.createLinearGradient(f.p[0], f.p[1], end.p[0], end.p[1]); g.addColorStop(0, 'rgba(3,4,8,0.9)'); g.addColorStop(1, 'rgba(3,4,8,0)'); fill(room, [[f.p[0] - px * 0.06, f.p[1]], [f.p[0] + px * 0.06, f.p[1]], [end.p[0] + end.s * 0.32, end.p[1]], [end.p[0] - end.s * 0.32, end.p[1]]], g);
  const rim = o.rim ?? 0.8, where: Pose = { ...p, x: f.p[0], y: f.p[1], h: px }, edge = Math.max(1.4, px * 0.012);
  body(shade, { ...where, x: where.x + side * edge, y: where.y - up * edge }, o, alpha(o.rimColor ?? '#ffcf94', rim)); return body(shade, where, o, o.color ?? '#05060b');
}
/** the same body thrown big on a wall: draw it in the room with a low alpha */
let wall: HTMLCanvasElement | null = null;
export function thrown(room: C2, p: Pose, o: Shadow, a: number): Joints {
  // on a sheet of its own first, or the limbs show through each other
  const m = room.getTransform(), { width, height } = room.canvas;
  if (!wall || wall.width !== width || wall.height !== height) { wall = document.createElement('canvas'); wall.width = width; wall.height = height; }
  const g = wall.getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, width, height); g.setTransform(m); const j = body(g, p, o, '#020307');
  room.save(); room.setTransform(1, 0, 0, 1, 0, 0); room.globalAlpha = a; room.filter = `blur(${p.h * 0.008 * m.a}px)`; room.drawImage(wall, 0, 0); room.restore(); return j;
}
export const desk = (c: C2, e: Eye, x: number, y: number, z: number, w: number, color = '#05060b'): void => { const a = see(e, [x - w / 2, y + 0.76, z]), b = see(e, [x + w / 2, y + 0.76, z]), f = see(e, [x, y, z]), t = 0.05 * f.s; fill(c, [[a.p[0], a.p[1]], [b.p[0], b.p[1]], [b.p[0], b.p[1] + t], [a.p[0], a.p[1] + t]], color); for (const q of [a, b]) line(c, [[q.p[0] + (q === a ? t : -t), q.p[1]], [q.p[0] + (q === a ? t : -t), f.p[1]]], color, t * 0.9, { cap: 'butt' }); };
export const chair = (c: C2, e: Eye, x: number, y: number, z: number, side: number, color = '#05060b'): void => { const f = see(e, [x, y, z]), s = f.s, q = (a: number, b: number): P => [f.p[0] + a * s * side, f.p[1] - b * s]; line(c, [q(-0.2, 0), q(-0.22, 1)], color, s * 0.045); line(c, [q(-0.21, 0.46), q(0.2, 0.46)], color, s * 0.05); line(c, [q(0.18, 0.46), q(0.2, 0)], color, s * 0.045); line(c, [q(-0.23, 0.95), q(-0.21, 0.62)], color, s * 0.09); };
