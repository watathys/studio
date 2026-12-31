// The people: long faces in fine line, big sleeves, cloth that falls in folds. They act with the whole robe.
import { ellipse, fill, inside, line, polar, turn, type C2, type P } from '../flat/pen';
import { pose, type Build, type Joints, type Pose } from '../flat/rig';
import { cut, INK, knife, SKIN, OCHRE } from './block';

export const ROBE: Build = { hip: 0.42, chest: 0.72, neck: 0.78, shoulder: 0.09, pelvis: 0.05, arm: [0.19, 0.18], leg: [0.22, 0.22] };
export interface Robe {
  cloth: string;
  sash?: string;
  /** stripes, checks, waves on the cloth */
  print?: 'plain' | 'stripe' | 'check' | 'dots';
  printColor?: string;
  hat?: 'straw' | 'band' | 'topknot' | 'bun' | 'hood';
  /** the robe to the ankles, or tucked up for work */
  long?: boolean;
  eyes?: 'calm' | 'wide' | 'shut' | 'cross';
  mouth?: 'line' | 'open' | 'smile';
  /** no legs: sits or stands behind something */
  legs?: boolean;
}

export function robed(c: C2, k: C2, p: Pose, o: Robe): Joints {
  const j = pose(ROBE, p), h = p.h, s = j.side, w = Math.max(2.6, h * 0.008), u = (a: P, x: number, y: number): P => [a[0] + s * x * h, a[1] + y * h];
  const print = (path: P[]) => { if (!o.print || o.print === 'plain') return; const col = o.printColor ?? '#f3dcb8'; inside(c, path, () => { for (let i = -14; i < 15; i++) { if (o.print !== 'dots') line(c, [[j.hip[0] + i * h * 0.034 + (p.lean ?? 0) * s * h * 0.4, j.neck[1] - 10], [j.hip[0] + i * h * 0.042 - (p.lean ?? 0) * s * h * 0.2, p.y + 10]], col, h * 0.007); if (o.print === 'check') line(c, [[p.x - h * 0.5, j.neck[1] + (i + 14) * h * 0.036], [p.x + h * 0.5, j.neck[1] + (i + 14) * h * 0.036]], col, h * 0.007); if (o.print === 'dots') for (let v = 0; v < 16; v++) fill(c, ellipse(j.hip[0] + (i + (v % 2) * 0.5) * h * 0.05, j.neck[1] + v * h * 0.045, h * 0.009, h * 0.009, 0, 8), col); } }); };
  const leg = (hip: P, kn: P, ft: P) => { cut(c, k, [u(hip, -0.045, 0), u(kn, -0.032, 0), u(ft, -0.016, -0.01), u(ft, 0.014, -0.01), u(kn, 0.032, 0), u(hip, 0.045, 0)], SKIN, { w, round: false }); cut(c, k, [u(ft, -0.02, -0.02), u(ft, 0.03, -0.022), u(ft, 0.075, 0), u(ft, -0.02, 0.004)], SKIN, { w }); line(k, [u(ft, -0.03, 0.008), u(ft, 0.085, 0.008)], INK, w * 1.6); };
  if (o.legs !== false) { leg(j.hipB, j.knB, j.ftB); leg(j.hipF, j.knF, j.ftF); }
  const sleeve = (sh: P, el: P, ha: P) => { const n = turn([0, h * 0.13], 0), hang: P = [ha[0] - s * h * 0.03 + n[0], ha[1] + n[1]]; cut(c, k, [ha, u(ha, 0.02, 0.03), u(ha, 0.004, 0.075), u(ha, -0.02, 0.026)].slice(0, 4), SKIN, { w: w * 0.8 }); const path = cut(c, k, [u(sh, -0.05, -0.02), u(el, 0, -0.045), u(ha, -0.01, -0.03), u(ha, 0, 0.03), hang, u(el, -0.05, 0.1), u(sh, 0.03, 0.1)], o.cloth, { w }); print(path); knife(k, [u(el, 0.02, -0.02), u(el, -0.02, 0.05), hang], w * 0.9); };
  sleeve(j.shB, j.elB, j.haB);
  const hem = o.long ? 0.38 : 0.13, body = cut(c, k, [u(j.neck, -0.05, 0.01), u(j.shB, -0.035, 0), u(j.hip, -0.12, -0.05), u(j.hip, -0.15, hem), u(j.hip, 0, hem + 0.03), u(j.hip, 0.15, hem), u(j.hip, 0.12, -0.05), u(j.shF, 0.035, 0), u(j.neck, 0.05, 0.01)], o.cloth, { w: w * 1.2 });
  print(body); knife(k, [u(j.neck, 0.045, 0), u(j.chest, 0.03, 0.09), u(j.hip, -0.03, -0.03), u(j.hip, -0.02, hem * 0.9)], w * 1.2); knife(k, [u(j.neck, -0.04, 0.01), u(j.chest, 0.02, 0.07)], w); for (const v of [-0.09, 0.07]) knife(k, [u(j.hip, v * 0.6, 0.02), u(j.hip, v, hem * 0.85)], w * 0.9);
  cut(c, k, [u(j.hip, -0.125, -0.07), u(j.hip, 0.125, -0.07), u(j.hip, 0.13, -0.015), u(j.hip, -0.13, -0.015)], o.sash ?? OCHRE, { w, round: false });
  head(c, k, j, h, s, w, o); sleeve(j.shF, j.elF, j.haF);
  return j;
}
function head(c: C2, k: C2, j: Joints, h: number, s: number, w: number, o: Robe): void {
  const r = h * 0.078, at = (x: number, y: number): P => { const v = turn([x * r * s, y * r], j.head); return [j.neck[0] + v[0], j.neck[1] - r * 0.9 + v[1]]; };
  cut(c, k, [at(-0.4, 0.5), at(-0.45, 1.25), at(0.35, 1.25), at(0.3, 0.6)], SKIN, { w, round: false });
  cut(c, k, [at(-0.75, -0.9), at(-0.72, 0.1), at(-0.3, 0.72), at(0.32, 0.98), at(0.62, 0.72), at(0.72, 0.36), at(0.98, 0.2), at(0.74, -0.2), at(0.72, -0.8), at(0.1, -1.2)], SKIN, { w });
  // side lock and ear
  fill(k, [at(-0.85, -0.95), at(-0.1, -1.25), at(0.6, -1.02), at(0.3, -0.82), at(-0.24, -0.72), at(-0.3, -0.12), at(-0.52, 0.12), at(-0.8, -0.1)], INK, true); cut(c, k, ellipse(at(-0.34, 0.08)[0], at(-0.34, 0.08)[1], r * 0.15, r * 0.24, 0, 10), SKIN, { w: w * 0.8 });
  const e = o.eyes ?? 'calm'; for (const x of [0.12, 0.6]) { knife(k, [at(x - 0.2, -0.5 - (e === 'wide' ? 0.12 : 0)), at(x, -0.6 - (e === 'wide' ? 0.14 : 0) + (e === 'cross' ? 0.1 : 0)), at(x + 0.16, -0.5 + (e === 'cross' ? -0.14 : 0))], w * 1.4); if (e === 'shut') knife(k, [at(x - 0.17, -0.2), at(x, -0.12), at(x + 0.15, -0.2)], w); else { knife(k, [at(x - 0.19, -0.18), at(x, -0.3 - (e === 'wide' ? 0.08 : 0)), at(x + 0.17, -0.22)], w * 1.2); const m = at(x + 0.02, -0.17); fill(k, ellipse(m[0], m[1], r * (e === 'wide' ? 0.1 : 0.075), r * 0.1, 0, 8), INK); } }
  if (o.mouth === 'open') cut(c, k, ellipse(at(0.42, 0.56)[0], at(0.42, 0.56)[1], r * 0.17, r * 0.2, 0, 10), '#7d2a22', { w }); else knife(k, [at(0.2, 0.54), at(0.44, o.mouth === 'smile' ? 0.64 : 0.56), at(0.66, 0.5)], w * 1.2);
  const hat = o.hat ?? 'topknot';
  if (hat === 'straw') { const path = cut(c, k, [at(-1.75, -0.36), at(-0.1, -2.05), at(0.1, -2.05), at(1.75, -0.36), at(0, -0.62)], OCHRE, { w: w * 1.2, round: false }); inside(k, path, () => { for (let i = -5; i <= 5; i++) knife(k, [at(0, -2.05), at(i * 0.34, -0.36)], w * 0.7, INK, false); }); }
  if (hat === 'band') { cut(c, k, [at(-0.82, -0.98), at(0.74, -0.96), at(0.76, -0.68), at(-0.82, -0.66)], '#fbf3df', { w, round: false }); knife(k, [at(-0.82, -0.8), at(-1.2, -0.6), at(-1.35, -0.2)], w * 1.6); }
  if (hat === 'topknot' || hat === 'band') { fill(k, [at(-0.7, -1), at(-0.5, -1.35), at(0.05, -1.42), at(0.1, -1.24), at(-0.2, -1.16)], INK, true); }
  if (hat === 'bun') { for (const [x, y, q] of [[-0.55, -1.2, 0.62], [0.15, -1.35, 0.5], [-1, -0.5, 0.42]] as const) fill(k, ellipse(at(x, y)[0], at(x, y)[1], r * q, r * q * 0.8, 0, 16), INK); knife(k, [at(-1.1, -1.7), at(0.5, -1.1)], w * 2, '#c2412f', false); }
  void polar;
}
