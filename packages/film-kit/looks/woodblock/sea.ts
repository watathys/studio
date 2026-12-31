// The sea: a wave that stands up and claws, swells in bands, a boat, a fish as red as a seal.
import { hash1, lerp } from '../core/util';
import { at, curve, ellipse, fill, line, mixP, polar, resample, turn, dirOf, type C2, type P } from '../flat/pen';
import { BLUE, cover, cut, INDIGO, INK, knife, PALE, RED, SNOW, OCHRE } from './block';

/** one swell across the page: a row of humps with bands under it. t slides it */
export function swellLine(c: C2, k: C2, y: number, high: number, wave: number, t: number, colors: readonly [string, string] = [INDIGO, BLUE], seed = 0): void {
  const top = (dy: number, amp: number): P[] => Array.from({ length: 61 }, (_, i) => { const x = -60 + i * 20, u = (x + t) / wave + seed; return [x, y + dy - Math.abs(Math.sin(u * Math.PI)) ** 1.6 * high * amp - Math.sin(u * 2.1) * high * 0.12] as P; });
  const down = (pts: P[]): P[] => [...pts, [1140, 1990], [-60, 1990]];
  cover(c, k, down(top(0, 1)), colors[0]); knife(k, top(0, 1), 7, INK, false);
  for (let i = 1; i < 5; i++) { fill(c, [...top(i * high * 0.24, 1 - i * 0.16), ...top(i * high * 0.24 + high * 0.09, 1 - i * 0.16).reverse()], i % 2 ? PALE : colors[1]); }
}
/** The wave. (x, y) is the foot of its hollow, s its height in px, curl 0 to 1 how far it has come over; it breaks to the right (flip -1: left). */
export function greatWave(c: C2, k: C2, x: number, y: number, s: number, curl: number, t: number, flip = 1): void {
  const q = (a: number, b: number): P => [x + flip * a * s, y + b * s], u = curl;
  const back = resample(curve([q(-1.5, 0.12), q(-1.12, -0.12), q(-0.82, -0.44), q(-0.52, -0.76), q(-0.16, -0.98), q(0.2 * u, -1.06), q(0.34 + 0.16 * u, -0.99 + 0.02 * u), q(0.46 + 0.22 * u, -0.86 + 0.12 * u)]), 60);
  const front = resample(curve([q(0.5, 0.12), q(0.1, 0.06), q(-0.16, -0.12), q(-0.26, -0.38), q(-0.16, -0.64), q(0.06, -0.8), q(0.26 + 0.1 * u, -0.82), q(0.46 + 0.22 * u, -0.86 + 0.12 * u)]), 60);
  cover(c, k, [...back, ...[...front].reverse()], INDIGO);
  // the bands climb from the sea into the crest
  for (let i = 0; i < 7; i++) { const a = 0.1 + i * 0.128, lo = back.map((p, n) => mixP(p, front[n], a)), hi = back.map((p, n) => mixP(p, front[n], a + 0.062)); fill(c, [...lo, ...hi.reverse()], i % 2 ? BLUE : PALE); knife(k, lo.filter((_, n) => n % 3 === 0 || n === 59), 3.5); }
  knife(k, back.filter((_, n) => n % 3 === 0 || n === 59), 9); knife(k, front.filter((_, n) => n % 3 === 0 || n === 59), 8);
  // foam: a white edge along the crest and the lip, and claws that reach out of it
  const lip = [...back.slice(26), ...[...front].reverse().slice(1, 26)], m = lip.length;
  const thick = (i: number) => s * (0.035 + 0.075 * Math.sin((i / (m - 1)) * Math.PI));
  const inn: P[] = lip.map((p, i) => { const d = dirOf(lip[Math.max(0, i - 1)], lip[Math.min(m - 1, i + 1)]) + (Math.PI / 2) * flip; return polar(p, d, thick(i)); });
  for (let i = 1; i < m - 1; i += 1) {
    const p = lip[i], o = dirOf(lip[i - 1], lip[i + 1]) - (Math.PI / 2) * flip, l = s * (0.07 + 0.075 * Math.sin((i / (m - 1)) * Math.PI) + 0.03 * hash1(i)) * (i % 2 ? 1.12 : 0.6) * (1 + 0.12 * Math.sin(t * 5 + i)), hook = (0.7 + 0.5 * hash1(i * 7)) * flip;
    for (const f of [0]) { const a = o + f * 0.7, e1 = polar(p, a, l * 0.62), e2 = polar(e1, a + hook, l * 0.6), e3 = polar(e2, a + hook * 2.1, l * 0.3); const w = l * 0.36; cut(c, k, [polar(p, a - 1.5, w), polar(e1, a - 1.4, w * 0.8), e2, e3, polar(e1, a + 1.9, w * 0.5), polar(p, a + 1.5, w)], SNOW, { w: 3 }); }
  }
  // the body of the foam goes over the roots of the claws, so they grow out of it
  const out: P[] = lip.map((p, i) => polar(p, dirOf(lip[Math.max(0, i - 1)], lip[Math.min(m - 1, i + 1)]) - (Math.PI / 2) * flip, s * 0.028 * Math.sin((i / (m - 1)) * Math.PI)));
  cover(c, k, [...out, ...[...inn].reverse()], SNOW);
  for (const part of [inn.slice(1, 20), inn.slice(32, m - 1)]) knife(k, part.filter((_, i) => i % 3 === 0), 4);
  for (let i = 0; i < 34; i++) { const g = hash1(i) * 1.7 - 0.9, r = s * (0.16 + 0.42 * hash1(i * 5)), o = q(0.42 + 0.2 * u, -0.86), dr = (t * 0.5 + hash1(i * 9)) % 1; fill(c, ellipse(o[0] + flip * Math.cos(g) * r, o[1] + Math.sin(g) * r + dr * s * 0.16, 5 + 7 * hash1(i * 2), 5 + 7 * hash1(i * 2), 0, 9), SNOW); }
}
/** A long narrow boat; `ride` tilts it. draw people in the returned place: (0, 0) is its floor's middle */
export function boat(c: C2, k: C2, x: number, y: number, s: number, tilt: number, crew?: (c: C2, k: C2) => void): void {
  const both = (f: () => void) => { for (const g of [c, k]) { g.save(); g.translate(x, y); g.rotate(tilt); g.scale(s, s); } f(); for (const g of [c, k]) g.restore(); };
  both(() => { crew?.(c, k); const hull: P[] = [[-290, -64], [-200, -16], [0, 0], [190, -22], [330, -120], [300, -40], [190, 34], [0, 52], [-190, 34]]; cut(c, k, hull, OCHRE, { w: 6 }); fill(c, curve([[-240, -2], [0, 30], [220, 6], [180, 34], [0, 52], [-190, 34]], true), '#a8713a'); knife(k, [[-262, -40], [-180, 4], [0, 18], [190, -4], [312, -96]], 5); knife(k, [[-226, 8], [0, 36], [214, 12]], 4); for (const v of [-150, 0, 140]) knife(k, [[v, -8], [v + 4, 44]], 4, INK, false); });
}
/** a big red sea bream; bend -1 to 1 is its swimming */
export function fish(c: C2, k: C2, x: number, y: number, s: number, rot: number, bend: number, o: { eye?: 'open' | 'polite'; flip?: number } = {}): void {
  const f = o.flip ?? 1, g = (a: number, b: number): P => { const w = bend * 34 * Math.max(0, (-a - 20) / 200) ** 1.4 * (a < 0 ? 1 : 0); const v = turn([a * f * s, (b + w * 1.6) * s], rot); return [x + v[0], y + v[1]]; };
  cut(c, k, [g(-190, -6), g(-260, -86), g(-290, -96), g(-262, 0), g(-292, 92), g(-256, 84), g(-190, 12)], RED, { w: 5 });
  cut(c, k, [g(60, -92), g(-10, -140), g(-90, -128), g(-140, -70), g(-60, -60)], RED, { w: 5 }); for (const v of [30, -10, -50, -90]) knife(k, [g(v, -84), g(v - 18, -124)], 4, INK, false);
  cut(c, k, [g(206, 6), g(170, -48), g(90, -92), g(-20, -90), g(-120, -48), g(-196, -8), g(-190, 14), g(-110, 52), g(0, 84), g(110, 72), g(180, 36)], RED, { w: 6 });
  fill(c, curve([g(196, 18), g(110, 26), g(0, 34), g(-110, 26), g(-186, 10), g(-108, 48), g(0, 78), g(108, 66), g(176, 34)], true), '#f3dcb8'); knife(k, [g(120, -76), g(88, -20), g(118, 60)], 6);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const a = 62 - i * 38 - (j % 2) * 18, b = -56 + j * 24; knife(k, [g(a, b - 12), g(a - 16, b), g(a, b + 12)], 3.4); }
  cut(c, k, [g(70, 20), g(20, 40), g(-14, 78), g(36, 66)], '#e9b44c', { w: 4 });
  if (o.eye === 'polite') knife(k, [g(166, -16), g(150, -26), g(134, -16)], 6); else { const e = g(150, -22); cut(c, k, ellipse(e[0], e[1], 19 * s, 19 * s, 0, 14), SNOW, { w: 4 }); fill(k, ellipse(e[0] + 3 * f * s, e[1], 9 * s, 9 * s, 0, 10), INK); } knife(k, [g(208, 8), g(186, 16), g(170, 12)], 5);
}
/** the spray where something leaves the water: fingers of foam that curl outwards. a 0 to 1 is how high it stands */
export function splash(c: C2, k: C2, x: number, y: number, s: number, a: number): void {
  for (const i of [-3, 3, -2, 2, -1, 1, 0]) {
    const g = -Math.PI / 2 + i * 0.3, l = s * (0.95 - Math.abs(i) * 0.13) * a, o: P = [x + i * s * 0.14, y + s * 0.1], e1 = polar(o, g, l * 0.7), b = (i || 0.6) > 0 ? 1 : -1, e2 = polar(e1, g + b * 0.9, l * 0.34), e3 = polar(e2, g + b * 2.3, l * 0.2), w = s * 0.1;
    cut(c, k, [[o[0] - w, o[1]], polar(e1, g - b * 1.5, w * 0.7), e2, e3, polar(e1, g + b * 1.5, w * 0.55), [o[0] + w, o[1]]], SNOW, { w: 4 });
  }
  for (let i = 0; i < 9; i++) fill(c, ellipse(x + (hash1(i) - 0.5) * s * 1.6, y - s * (0.5 + 0.8 * hash1(i * 3)) * a, 6 + 5 * hash1(i * 5), 6 + 5 * hash1(i * 5), 0, 9), SNOW);
}
export { lerp, line, at };
