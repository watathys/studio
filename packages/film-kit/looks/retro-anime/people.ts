// The people: seven heads tall, long legs, wide shoulders. One drawing for a bust, one for the whole body.
import { at, ellipse, line, mixP, type C2, type P } from '../flat/pen';
import { pose, type Build, type Joints, type Pose } from '../flat/rig';
import { cel, front, INK, ink, limb, nowhere, ribbon, streamer, TONES, type Tone } from './cel';
import { hairBack, head, type Face } from './head';

export const HERO: Build = { hip: 0.52, chest: 0.8, neck: 0.845, shoulder: 0.075, pelvis: 0.035, arm: [0.17, 0.16], leg: [0.26, 0.26] };
export interface Clothes { coat?: Tone; stripe?: Tone | null; shirt?: Tone; legs?: Tone; shoes?: Tone; scarf?: Tone | null; skirt?: Tone | null; /** a long coat */ long?: boolean; gloves?: Tone | null }
export const RACER: Clothes = { coat: TONES.red, stripe: TONES.white, shirt: TONES.white, legs: TONES.denim, shoes: TONES.white, scarf: TONES.yellow };

/** the legs and arms of a run; phase 0 to 1 is two steps. Move the body about 1.5 heights in that time */
export function run(phase: number): Pick<Pose, 'footF' | 'footB' | 'front' | 'back' | 'crouch' | 'lean'> {
  const key: P[] = [[0.2, 0.02], [0.04, 0], [-0.17, 0.03], [-0.36, 0.19], [-0.3, 0.33], [-0.04, 0.25], [0.2, 0.19], [0.27, 0.1]];
  const foot = (u: number): P => { const v = (((u % 1) + 1) % 1) * 8, i = Math.floor(v); return mixP(key[i % 8], key[(i + 1) % 8], v - i); }, hand = (u: number): P => { const k = Math.cos(u * 6.283); return [0.05 + 0.17 * k, -0.17 + 0.1 * k]; };
  return { footF: foot(phase), footB: foot(phase + 0.5), front: hand(phase + 0.5), back: hand(phase), crouch: 0.07 + 0.09 * Math.cos(phase * 12.566 - 0.8), lean: 0.24 };
}
/** the rise and fall of a runner, as a part of the height */
export const bounce = (phase: number): number => 0.035 * Math.max(0, Math.sin(phase * 12.566 - 1.2)); 

/** the whole body, p.h high. Her scarf and hair fly to the back with `wind` 0 to 1 */
export function hero(plate: C2, glow: C2, p: Pose, face: Face, wear: Clothes = RACER): Joints {
  const j = front(plate, glow, (c) => { const o = figure(c, p, face, wear); crown(c, o, p.h, () => head(c, nowhere(), face)); return o; });
  crown(glow, j, p.h, () => head(nowhere(), glow, face)); return j;
}
const crown = (c: C2, j: Joints, h: number, draw: () => void): void => at(c, j.neck[0] + j.side * h * 0.006, j.neck[1] - h * 0.075, { sx: (j.side * h) / 2650, sy: h / 2650, rot: j.head }, draw);
function figure(c: C2, p: Pose, face: Face, wear: Clothes): Joints {
  const j = pose(HERO, p), h = p.h, s = j.side, L = Math.max(2.4, h * 0.0052), t = face.t ?? 0, wind = face.wind ?? 0.4, coat = wear.coat ?? TONES.red, legs = wear.legs ?? TONES.denim, skin = face.skin ?? TONES.skin, k = h / 2650;
  const shoe = (f: P, kn: P) => { const a = Math.max(-0.5, Math.min(1.1, (Math.atan2(f[1] - kn[1], (f[0] - kn[0]) * s) - Math.PI / 2) * 0.8)); at(c, f[0], f[1], { sx: s, rot: a * s, s: h * 0.001 }, () => { cel(c, [[-34, -34], [16, -38], [52, -18], [88, -6], [92, 14], [-38, 14]], wear.shoes ?? TONES.white, { w: 5, shade: [[[-50, -10], [30, 0], [100, 6], [90, 40], [-50, 40]]] }); line(c, [[-36, 12], [92, 12]], '#e5322d', 8); }); };
  const leg = (a: P, b: P, f: P) => { limb(c, [a, b, f], h * 0.082, h * 0.042, legs, { side: s, line: L, bulge: 0.1 }); shoe(f, b); };
  const arm = (a: P, e: P, f: P) => { const cuff = mixP(e, f, 0.8); at(c, f[0], f[1], { rot: Math.atan2(f[1] - e[1], f[0] - e[0]), s: h * 0.001 }, () => { cel(c, [[-26, -17], [10, -21], [38, -14], [44, 4], [30, 20], [0, 20], [-26, 15]], wear.gloves ?? skin, { w: 5, shade: [[[-30, 6], [46, 8], [30, 40], [-30, 40]]] }); for (const v of [-4, 8]) ink(c, [[20, v], [40, v]], 4); }); limb(c, [a, e, cuff], h * 0.068, h * 0.048, coat, { side: s, line: L, bulge: 0.16 }); if (wear.stripe) { const m = [mixP(a, e, 0.15), mixP(a, e, 0.8)]; line(c, m, wear.stripe.base, h * 0.011, { cap: 'butt' }); } line(c, [mixP(e, f, 0.76), cuff], INK, h * 0.052, { cap: 'butt' }); };
  arm(j.shB, j.elB, j.haB);
  if (wear.scarf) for (const n of [0, 1]) ribbon(c, streamer([j.neck[0] - s * h * 0.02, j.neck[1] + h * 0.015], Math.PI * (s > 0 ? 1 : 0) + s * (0.35 - wind * 0.3 + n * 0.16), h * (0.42 - n * 0.09) * (0.35 + wind * 0.65), t, { seed: n * 2, speed: 1.6 }), h * 0.036, h * 0.05, wear.scarf, L);
  at(c, j.neck[0] + s * h * 0.006, j.neck[1] - h * 0.075, { sx: s * k, sy: k, rot: j.head }, () => hairBack(c, face));
  leg(j.hipB, j.knB, j.ftB); leg(j.hipF, j.knF, j.ftF);
  limb(c, [j.chest, [j.neck[0] + s * h * 0.004, j.neck[1] - h * 0.02]], h * 0.036, h * 0.032, skin, { side: -s, line: L });
  const [cx, cy] = j.chest, [hx, hy] = j.hip, a = Math.atan2(hy - cy, hx - cx) - Math.PI / 2, q = (x: number, y: number, o: P = j.chest): P => { const v = [x * h * s, y * h]; return [o[0] + v[0] * Math.cos(a) - v[1] * Math.sin(a), o[1] + v[0] * Math.sin(a) + v[1] * Math.cos(a)]; }, low = wear.long ? 0.26 : 0.03;
  if (wear.skirt) cel(c, [q(-0.055, -0.03, j.hip), q(0.055, -0.03, j.hip), q(0.13, 0.13, j.hip), q(0.04, 0.15, j.hip), q(-0.05, 0.13, j.hip), q(-0.13, 0.14, j.hip)], wear.skirt, { w: L, round: false, shade: [[q(-0.13, 0), q(-0.03, 0.24), q(-0.05, 0.5), q(-0.2, 0.5)]] });
  cel(c, [q(-0.03, -0.035), q(-0.096, 0.004), q(-0.098, 0.1), q(-0.07, 0.17), q(-0.074 - (wear.long ? 0.04 : 0), low, j.hip), q(0.07 + (wear.long ? 0.03 : 0), low, j.hip), q(0.068, 0.16), q(0.094, 0.09), q(0.092, 0.004), q(0.03, -0.035)], coat, { w: L, shade: [[q(-0.12, -0.02), q(-0.03, 0.02), q(-0.036, 0.12), q(-0.012, 0.2), q(-0.03, 0.34), q(-0.13, 0.36)]], light: [[q(0.082, 0.02), q(0.1, 0.02), q(0.1, 0.12), q(0.084, 0.1)]] });
  line(c, [q(0.018, 0), q(0.02, low - 0.01, j.hip)], INK, L * 0.9); if (!wear.long) line(c, [q(-0.072, low - 0.004, j.hip), q(0.07, low - 0.004, j.hip)], coat.shade, h * 0.02, { cap: 'butt' });
  if (wear.scarf) { const n = q(0.004, -0.035); cel(c, ellipse(n[0], n[1], h * 0.052, h * 0.03, a), wear.scarf, { w: L, shade: [ellipse(n[0] - s * h * 0.02, n[1] + h * 0.016, h * 0.05, h * 0.02, a)] }); }
  arm(j.shF, j.elF, j.haF); return j;
}
/** head and shoulders, for the close shots. (x, y) is between the eyes; s 1 makes the head about 400 high */
export function bust(plate: C2, glow: C2, x: number, y: number, s: number, face: Face, wear: Clothes = RACER, o: { tilt?: number; face?: number } = {}): void {
  const coat = wear.coat ?? TONES.red, skin = face.skin ?? TONES.skin, t = face.t ?? 0, wind = face.wind ?? 0.4, f = o.face ?? 1, w = face.man ? 1.14 : 0.94, place = { sx: f * s, sy: s }, tilt = { rot: o.tilt ?? 0 };
  front(plate, glow, (c) => at(c, x, y, place, () => {
    if (wear.scarf) for (const n of [0, 1]) ribbon(c, streamer([-60, 250], Math.PI + 0.3 - wind * 0.34 + n * 0.2, (560 - n * 120) * (0.4 + wind * 0.6), t, { seed: n * 2, speed: 1.3 }), 62, 96, wear.scarf, 5);
    at(c, 0, 0, tilt, () => hairBack(c, face));
    cel(c, [[-62, 60], [-58, 210], [-120, 280], [90, 280], [46, 200], [40, 120]], skin, { shade: [[[-80, 60], [56, 116], [30, 168], [-20, 188], [-10, 290], [-140, 290]]] });
    // the far arm, the near arm, then the front of the jacket between them
    cel(c, [[120 * w, 306], [250 * w, 336], [332 * w, 452], [368 * w, 1240], [200 * w, 1240]], coat, { w: 6, shade: [[[120, 420], [226 * w, 470], [250 * w, 1240], [120, 1240]]], light: [[[276 * w, 350], [344 * w, 450], [380 * w, 760], [352 * w, 740], [322 * w, 480]]] });
    cel(c, [[-140, 262], [-262 * w, 320], [-338 * w, 430], [-386 * w, 1240], [-150 * w, 1240], [-168 * w, 560]], coat, { w: 6, shade: [[[-420, 380], [-280 * w, 420], [-262 * w, 640], [-290 * w, 1240], [-460, 1240]], [[-200 * w, 520], [-120, 560], [-100, 1240], [-196 * w, 1240]]] });
    cel(c, [[-128, 262], [-196 * w, 420], [-186 * w, 640], [-196 * w, 1240], [226 * w, 1240], [214 * w, 620], [200 * w, 410], [108, 276], [20, 330]], coat, { w: 6, shade: [[[-240, 280], [-96, 380], [-120, 620], [-60, 1240], [-260, 1240]], [[-4, 330], [44, 430], [34, 1240], [-22, 1240]]] });
    line(c, [[24, 330], [28, 1240]], INK, 9); line(c, [[24, 330], [28, 1240]], '#ffd98a', 3.4, { dash: [9, 7] }); for (const [a, b, d] of [[-168, 470, 1], [-172, 560, 1], [196, 500, -1]] as const) ink(c, [[a * w, b], [a * w + d * 56, b + 34], [a * w + d * 110, b + 30]], 6); ink(c, [[70, 640], [180 * w, 610]], 7); ink(c, [[72, 652], [92, 700]], 5);
    if (wear.stripe) for (const d of [0, 46]) { const q: P[] = [[-352 * w + d, 660], [-326 * w + d, 462]]; line(c, q, INK, 31, { cap: 'butt' }); line(c, q, d ? coat.shade : wear.stripe.base, 21, { cap: 'butt' }); }
    if (wear.scarf) { const sc: P[] = [[-128, 190], [-152, 256], [-98, 318], [28, 340], [116, 292], [106, 224], [30, 256], [-60, 240]]; cel(c, sc, wear.scarf, { w: 6, shade: [[[-160, 206], [-70, 266], [30, 292], [60, 350], [-160, 350]]] }); ink(c, [[-116, 242], [-40, 282], [50, 286]], 5); ink(c, [[-90, 296], [-20, 314], [40, 310]], 4); }
    else for (const d of [-1, 1]) cel(c, [[d * 40 - 10, 330], [d * 130 - 10, 236], [d * 158 - 10, 300], [d * 88 - 10, 410]], coat, { w: 6, round: false, shade: d < 0 ? [[[-200, 200], [-40, 330], [-100, 440]]] : [] });
    at(c, 0, 0, tilt, () => head(c, nowhere(), face));
  }));
  at(glow, x, y, place, () => at(glow, 0, 0, tilt, () => head(nowhere(), glow, face)));
}
