// The people: one big flat suit or dress, a small head with both eyes on the same side of the nose, legs like pencils.
// They hold a pose, then they are in the next one.
import { ellipse, fill, line, polar, turn, type C2, type P } from '../flat/pen';
import { pose, type Build, type Joints, type Pose } from '../flat/rig';
import { C } from './shapes';

/** legs: how much of the height the legs take (0.3 short, 0.7 absurd) */
export const cut = (legs = 0.36): Build => ({ hip: legs, chest: legs + (1 - legs) * 0.625, neck: legs + (1 - legs) * 0.69, shoulder: 0.12, pelvis: 0.07, arm: [(1 - legs) * 0.31, (1 - legs) * 0.31], leg: [legs * 0.53, legs * 0.53] });
export interface Folk {
  legs?: number;
  suit: string;
  trousers?: string;
  skin?: string;
  shape?: 'wedge' | 'bell' | 'pillar';
  hat?: string | null;
  hair?: string;
  hairdo?: 'side' | 'beehive' | 'none';
  tie?: string;
  eyes?: 'open' | 'shut' | 'wide' | 'up';
  mouth?: 'line' | 'smile' | 'o' | 'grim';
  holds?: 'case' | null;
}

export function folk(c: C2, k: C2, p: Pose, o: Folk): Joints {
  const b = cut(o.legs), j = pose(b, p), h = p.h, s = j.side, skin = o.skin ?? '#e9b48c', q = p.squash ?? 1;
  const leg = (hip: P, kn: P, ft: P, color: string) => { line(c, [hip, kn, ft], color, h * 0.034, { cap: 'butt', join: 'miter' }); fill(c, [[ft[0] - s * h * 0.022, ft[1] - h * 0.022], [ft[0] + s * h * 0.115, ft[1] + h * 0.012], [ft[0] - s * h * 0.022, ft[1] + h * 0.012]], C.ink); };
  leg(j.hipB, j.knB, j.ftB, o.trousers ?? C.ink); leg(j.hipF, j.knF, j.ftF, o.trousers ?? C.ink);
  const arm = (sh: P, el: P, ha: P) => { line(c, [sh, el, ha], o.suit, h * 0.05, { cap: 'butt', join: 'miter' }); fill(c, ellipse(ha[0], ha[1], h * 0.026, h * 0.026, 0, 12), skin); };
  arm(j.shB, j.elB, j.haB);
  // the suit is one shape, wide where the character is
  const lean = Math.atan2(j.chest[0] - j.hip[0], j.hip[1] - j.chest[1]), up = (x: number, y: number): P => { const v = turn([x * h * q, -y * h / q], lean); return [j.hip[0] + v[0], j.hip[1] + v[1]]; }, top = b.chest - b.hip + 0.02;
  const body: Record<NonNullable<Folk['shape']>, P[]> = {
    wedge: [up(-0.17, top), up(0.17, top), up(0.09, -0.05), up(-0.09, -0.05)], bell: [up(-0.09, top), up(0.09, top), up(0.21, -0.1), up(-0.21, -0.1)], pillar: [up(-0.13, top), up(0.13, top), up(0.13, -0.05), up(-0.13, -0.05)],
  };
  fill(c, body[o.shape ?? 'wedge'], o.suit);
  if (o.tie) { fill(c, [up(0.03 * s, top), up(0.1 * s, top), up(0.055 * s, top * 0.55)], C.cream); fill(k, [up(0.052 * s, top), up(0.078 * s, top), up(0.082 * s, top * 0.35), up(0.06 * s, top * 0.22), up(0.045 * s, top * 0.35)], o.tie); }
  // head: a small slab on a thin neck, the nose a wedge
  const a = j.head, H = h * 0.075, neck: P = up(0.02 * s, top), hd = (x: number, y: number): P => { const v = turn([x * s * H, -y * H], a); return [neck[0] + v[0], neck[1] + v[1]]; };
  line(c, [hd(0, -0.3), hd(0, 0.8)], skin, h * 0.034, { cap: 'butt' });
  fill(c, [hd(-0.72, 0.5), hd(-0.82, 2.35), hd(0.78, 2.35), hd(0.82, 1.62), hd(1.5, 1.2), hd(0.82, 1.08), hd(0.62, 0.42)], skin);
  if (o.hair && o.hairdo !== 'none') fill(c, o.hairdo === 'beehive' ? [hd(-0.95, 1), hd(-1.05, 2.3), hd(-0.5, 3.6), hd(0.5, 3.6), hd(0.9, 2.3), hd(0.3, 2.05), hd(-0.45, 1.9)] : [hd(-0.95, 1.2), hd(-0.95, 2.6), hd(0.85, 2.75), hd(0.8, 2.15), hd(-0.35, 2.05), hd(-0.5, 1.3)], o.hair);
  if (o.hat) { fill(c, [hd(-0.8, 2.25), hd(-0.62, 3.35), hd(0.1, 3.1), hd(0.62, 3.4), hd(0.78, 2.25)], o.hat); fill(c, [hd(-1.5, 2.1), hd(-1.4, 2.42), hd(1.6, 2.42), hd(1.7, 2.1)], o.hat); fill(k, [hd(-0.78, 2.42), hd(-0.74, 2.7), hd(0.74, 2.7), hd(0.77, 2.42)], C.ink); }
  const e = o.eyes ?? 'open';
  for (const x of [0.02, 0.5]) {
    if (e === 'shut') line(k, [hd(x - 0.18, 1.66), hd(x + 0.18, 1.6)], C.ink, H * 0.1, { cap: 'butt' });
    else { const r = H * (e === 'wide' ? 0.29 : 0.2), m = hd(x, 1.68); fill(c, ellipse(m[0], m[1], r, r * 1.25, a, 16), '#fffaf0'); const v = hd(x + 0.06, 1.68 + (e === 'up' ? 0.12 : 0)); fill(k, ellipse(v[0], v[1], H * 0.1, H * 0.1, 0, 10), C.ink); }
  }
  const m = o.mouth ?? 'line';
  if (m === 'smile') fill(k, [hd(0.05, 0.9), hd(0.66, 1), hd(0.4, 0.66)], C.tomato);
  else if (m === 'o') { const v = hd(0.4, 0.82); fill(k, ellipse(v[0], v[1], H * 0.14, H * 0.18, 0, 12), C.ink); }
  else line(k, [hd(0.14, m === 'grim' ? 0.7 : 0.82), hd(0.66, 0.84)], C.ink, H * 0.11, { cap: 'butt' });
  arm(j.shF, j.elF, j.haF);
  if (o.holds === 'case') { const v = j.haF; fill(c, [[v[0] - h * 0.1, v[1] + h * 0.03], [v[0] + h * 0.1, v[1] + h * 0.03], [v[0] + h * 0.115, v[1] + h * 0.17], [v[0] - h * 0.115, v[1] + h * 0.17]], C.brown); line(k, [[v[0] - h * 0.035, v[1] + h * 0.03], [v[0] - h * 0.03, v[1] - h * 0.002], [v[0] + h * 0.03, v[1] - h * 0.002], [v[0] + h * 0.035, v[1] + h * 0.03]], C.ink, h * 0.012); }
  return j;
}
export { polar };
