// The people: old photographs of whole people, cut out with a white edge. Drawn in greys, printed as newspaper dots; one thing on
// them may keep its colour. They are nobody real.
import { clamp01 } from '../core/util';
import { lay, piece } from '../flat/cut';
import { add, at, brush, curve, ellipse, fill, glowAt, inside, line, mixP, polar, type C2, type P } from '../flat/pen';
import { pose, type Build, type Joints, type Pose } from '../flat/rig';

export const BODY: Build = { hip: 0.47, chest: 0.735, neck: 0.775, shoulder: 0.118, pelvis: 0.052, arm: [0.165, 0.155], leg: [0.225, 0.23] };
export interface Who {
  /** what they wear on top; 'overalls' is a shirt with a bib and braces */
  wear?: 'suit' | 'shirt' | 'jumper' | 'coat' | 'dress' | 'overalls';
  /** greys: 0 is black, 1 is white */
  cloth?: number; trousers?: number; skin?: number; hairTone?: number;
  hair?: 'parting' | 'short' | 'curls' | 'bob' | 'bun' | 'long' | 'bald';
  beard?: 'none' | 'moustache' | 'beard';
  glasses?: boolean; hat?: 'cap' | 'bowler' | 'helmet' | null;
  /** the one thing in colour: tie, scarf or bow, and the band of a hat */
  accent?: string | null;
  /** a child: bigger head, rounder */
  young?: boolean;
  wide?: number;
}
export interface Act { mood?: 'calm' | 'glad' | 'joy' | 'worried' | 'sad' | 'cross' | 'oh'; /** 0 to 1: mouth open for speech */ talk?: number; /** eyes: [right, down], -1 to 1 */ look?: P; /** the face turns: -1 left, 1 right */ turn?: number; blink?: boolean; /** tilts the head, radians */ tilt?: number }

const g255 = (v: number): string => { const n = Math.round(255 * clamp01(v)); return `rgb(${n},${n},${n})`; };
const shade = (g: C2, x: number, y: number, r: number, v: number, a = 1): void => { const n = Math.round(v * 255); g.fillStyle = glowAt(g, x, y, r, [0, `rgba(${n},${n},${n},${a})`], [1, `rgba(${n},${n},${n},0)`]); g.fillRect(x - r, y - r, r * 2, r * 2); };

/** The head, 200 wide and 270 high, its chin on (0, 0). */
export function head(g: C2, w: Who, a: Act): void {
  const skin = w.skin ?? 0.9, dark = w.hairTone ?? 0.12, tx = (a.turn ?? 0) * 17, mood = a.mood ?? 'calm', talk = clamp01(a.talk ?? 0), lx = (a.look?.[0] ?? 0) * 9 + tx * 0.35, ly = (a.look?.[1] ?? 0) * 7, S = (v: number) => skin * v;
  const hair = w.hair ?? 'parting', young = w.young ?? false;
  // hair that hangs behind
  if (hair === 'bob' || hair === 'long') { const low = hair === 'long' ? 96 : -18; fill(g, curve([[-116, low], [-128, -150], [-84, -272], [0, -300], [84, -272], [128, -150], [116, low], [60, low + 14], [-60, low + 14]], true), g255(dark)); shade(g, -70, -200, 80, dark + 0.3, 0.5); }
  if (hair === 'bun') { fill(g, ellipse(8, -302, 48, 42), g255(dark)); shade(g, -6, -314, 28, dark + 0.35, 0.7); }
  for (const s of [-1, 1]) { const e = ellipse(s * 98 + tx * -0.35, -122, 16, 30, s * 0.12, 14); fill(g, e, g255(S(0.78))); shade(g, s * 100 + tx * -0.35, -120, 15, S(0.35), 0.7); }
  const jaw = young ? 0.92 : 1, face = curve([[-92, -150], [-90, -84], [-72 * jaw, -34], [-36, -3], [0, 3], [36, -3], [72 * jaw, -34], [90, -84], [92, -150], [78, -226], [0, -262], [-78, -226]], true);
  fill(g, face, g255(skin));
  inside(g, face, () => {
    // light from the left, like a lamp in an old studio
    shade(g, 112, -110, 120, S(0.3), 0.72); shade(g, 70, 10, 90, S(0.35), 0.6); shade(g, -104, -40, 60, S(0.45), 0.4); shade(g, -34, -206, 84, Math.min(1, skin * 1.22), 0.8); shade(g, -48 + tx, -76, 40, Math.min(1, skin * 1.2), 0.75); shade(g, 46 + tx, -78, 32, Math.min(1, skin * 1.15), 0.5);
    for (const s of [-1, 1]) shade(g, s * 40 + tx, -140, 38, S(0.42), 0.55);
    if (mood === 'glad' || mood === 'joy') for (const s of [-1, 1]) shade(g, s * 58 + tx, -72, 24, S(0.55), 0.35);
  });
  at(g, tx, 0, {}, () => {
    const shut = a.blink || mood === 'joy';
    for (const s of [-1, 1]) {
      const ex = s * 39, ey = -134, open = mood === 'oh' || mood === 'worried' ? 17 : young ? 16 : 13;
      if (shut) line(g, curve([[ex - 24, ey + (mood === 'joy' ? 5 : 0)], [ex, ey + (mood === 'joy' ? -10 : 7)], [ex + 24, ey + (mood === 'joy' ? 5 : 0)]]), g255(0.07), 7, { round: true });
      else {
        const eye = curve([[ex - 25, ey + 2], [ex - 8, ey - open], [ex + 10, ey - open], [ex + 25, ey + 1], [ex + 8, ey + open * 0.75], [ex - 10, ey + open * 0.75]], true); fill(g, eye, g255(0.97));
        inside(g, eye, () => { fill(g, ellipse(ex + lx, ey - 1 + ly, 13.5, 14), g255(0.1)); fill(g, ellipse(ex + lx - 5, ey - 7 + ly, 4.6, 4.6), '#ffffff'); });
        line(g, curve([[ex - 27, ey + 1], [ex - 8, ey - open - 2], [ex + 10, ey - open - 2], [ex + 27, ey]]), g255(0.06), 6, { round: true });
      }
      const b = ({ calm: [0, 0], glad: [-4, -4], joy: [-8, -8], worried: [-16, 2], sad: [-13, 5], cross: [9, -8], oh: [-16, -16] } as const)[mood], by = -170 + (open > 14 ? -5 : 0), thick = w.hair === 'bob' || w.hair === 'bun' || w.hair === 'long' || young ? 6.5 : 10;
      line(g, curve([[ex - s * 25, by + b[0]], [ex, by - 8 + (b[0] + b[1]) / 2], [ex + s * 27, by + 2 + b[1]]]), g255(Math.min(0.32, dark * 0.9 + 0.02)), thick, { round: true });
    }
    // nose: a shadow at its side and its wings
    shade(g, 13, -100, 26, S(0.4), 0.6); shade(g, -5, -92, 15, Math.min(1, skin * 1.25), 0.9); line(g, curve([[-15, -80], [-6, -73], [6, -73], [15, -80]]), g255(S(0.34)), 5, { round: true });
    const y = -42, wide = ({ calm: 26, glad: 38, joy: 42, worried: 24, sad: 26, cross: 27, oh: 17 } as const)[mood], bend = ({ calm: 3, glad: 14, joy: 16, worried: -7, sad: -11, cross: -5, oh: 0 } as const)[mood], gap = mood === 'oh' ? 24 : mood === 'joy' ? 22 + talk * 10 : talk * 24;
    if (gap > 3) { const m = curve([[-wide, y - bend * 0.4], [0, y - 3], [wide, y - bend * 0.4], [wide * 0.6, y + gap * 0.8 + bend * 0.2], [0, y + gap + bend * 0.5], [-wide * 0.6, y + gap * 0.8 + bend * 0.2]], true); fill(g, m, g255(0.07)); if (mood !== 'oh') inside(g, m, () => { fill(g, [[-wide, y - 12], [wide, y - 12], [wide, y + 7], [-wide, y + 7]], g255(0.96)); }); }
    else { line(g, curve([[-wide, y - bend], [-wide * 0.4, y + bend * 0.35], [wide * 0.4, y + bend * 0.35], [wide, y - bend]]), g255(0.12), 6, { round: true }); }
    shade(g, 0, y + 22 + gap * 0.8, 24, S(0.5), 0.45);
    if (w.beard === 'moustache' || w.beard === 'beard') for (const s of [-1, 1]) fill(g, curve([[0, -70], [s * 26, -71], [s * 50, -62], [s * 68, -72], [s * 54, -52], [s * 26, -53], [0, -60]], true), g255(dark));
    if (w.glasses) for (const s of [-1, 1]) { line(g, ellipse(s * 40, -134, 33, 30, 0, 24), g255(0.05), 7, { closed: true }); line(g, [[s * 8, -138], [0, -141]], g255(0.05), 7); }
  });
  if (w.beard === 'beard') { const b = curve([[-93, -110], [-74, -62], [-40, -34], [-34, -20], [34, -20], [40, -34], [74, -62], [93, -110], [80, -8], [40, 34], [0, 44], [-40, 34], [-80, -8]], true); fill(g, b, g255(dark)); inside(g, b, () => shade(g, -40, -10, 60, dark + 0.35, 0.5)); }
  const gloss = (pts: readonly P[]) => { fill(g, curve(pts, true), g255(dark)); inside(g, curve(pts, true), () => { shade(g, -44, -248, 70, Math.min(1, dark + 0.42), 0.6); shade(g, 80, -210, 60, 0, 0.4); }); };
  if (hair === 'parting') gloss([[-101, -132], [-106, -220], [-56, -284], [26, -290], [94, -250], [104, -136], [92, -190], [58, -226], [-34, -218], [-84, -190]]);
  if (hair === 'short') gloss([[-99, -140], [-102, -226], [-50, -280], [40, -282], [98, -230], [101, -142], [88, -204], [40, -234], [-40, -234], [-86, -200]]);
  if (hair === 'bob' || hair === 'long' || hair === 'bun') gloss([[-104, -96], [-112, -214], [-56, -290], [36, -294], [106, -226], [108, -96], [92, -170], [66, -214], [10, -236], [-52, -206], [-90, -160]]);
  if (hair === 'curls') for (let i = 0; i < 19; i++) { const v = Math.PI * (0.94 + (i / 18) * 1.12), p: P = [Math.cos(v) * 102, -170 + Math.sin(v) * 104]; fill(g, ellipse(p[0], p[1], 31, 31), g255(dark + (i % 2) * 0.07)); shade(g, p[0] - 9, p[1] - 10, 15, dark + 0.45, 0.6); }
  if (w.hat === 'bowler') { fill(g, curve([[-134, -206], [0, -190], [134, -206], [120, -226], [-120, -226]], true), g255(0.08)); const d = curve([[-94, -216], [-92, -306], [-40, -346], [40, -346], [92, -306], [94, -216]], true); fill(g, d, g255(0.13)); inside(g, d, () => shade(g, -46, -306, 60, 0.5, 0.6)); }
  if (w.hat === 'cap') { const d = curve([[-112, -204], [-120, -268], [-50, -306], [50, -306], [120, -268], [112, -204]], true); fill(g, d, g255(0.2)); inside(g, d, () => shade(g, -50, -280, 70, 0.6, 0.6)); fill(g, curve([[-104, -206], [0, -190], [104, -206], [78, -174], [0, -164], [-78, -174]], true), g255(0.05)); }
  if (w.hat === 'helmet') { const d = curve([[-110, -200], [-104, -280], [-40, -326], [40, -326], [104, -280], [110, -200]], true); fill(g, d, g255(0.86)); inside(g, d, () => { shade(g, 90, -230, 90, 0.4, 0.7); }); fill(g, curve([[-132, -200], [0, -186], [132, -200], [120, -216], [-120, -216]], true), g255(0.72)); }
}

function limb(g: C2, a: P, k: P, b: P, w: readonly [number, number, number], tone: number, side: number): void {
  const path = curve([a, mixP(a, k, 0.55), k, mixP(k, b, 0.45), b], false, 6), wide = (u: number) => (u < 0.5 ? w[0] + (w[1] - w[0]) * u * 2 : w[1] + (w[2] - w[1]) * (u - 0.5) * 2);
  brush(g, path, g255(tone), wide); for (const [p, r] of [[a, w[0] / 2], [b, w[2] / 2]] as const) fill(g, ellipse(p[0], p[1], r, r), g255(tone));
  g.save(); g.globalAlpha = 0.5; brush(g, path.map((p) => add(p, [w[0] * 0.22 * side, w[0] * 0.05])), g255(tone * 0.5), (u) => wide(u) * 0.42); g.globalAlpha = 0.42; brush(g, path.map((p) => add(p, [-w[0] * 0.24 * side, 0])), g255(Math.min(1, tone * 1.35 + 0.1)), (u) => wide(u) * 0.24); g.restore();
  for (const s of [-0.5, 0.35]) { const q = mixP(k, s < 0 ? a : b, Math.abs(s) * 0.35), d = Math.atan2(b[1] - a[1], b[0] - a[0]) + 1.3; line(g, [polar(q, d, w[1] * 0.4), polar(q, d + 0.4, -w[1] * 0.1)], g255(tone * 0.45), w[1] * 0.06, { round: true }); }
}
function hand(g: C2, p: P, a: number, r: number, skin: number): void {
  at(g, p[0], p[1], { rot: a }, () => { for (let i = 0; i < 4; i++) { const f: P[] = [[r * 0.3, (i - 1.5) * r * 0.36], [r * (1.42 - Math.abs(i - 1.4) * 0.15), (i - 1.5) * r * 0.4]]; line(g, f, g255(skin * 0.5), r * 0.42, { round: true }); line(g, f, g255(skin), r * 0.33, { round: true }); } const t: P[] = [[0, -r * 0.4], [r * 0.7, -r * 0.92]]; line(g, t, g255(skin * 0.5), r * 0.42, { round: true }); line(g, t, g255(skin), r * 0.33, { round: true }); fill(g, ellipse(0, 0, r * 0.74, r * 0.7), g255(skin)); shade(g, r * 0.1, r * 0.35, r * 0.6, skin * 0.4, 0.5); });
}

/** A whole person. `key` is their name in the film; p is where and how they stand (feet at x, y); `rim` px of white edge. */
export function person(c: C2, key: string, p: Pose, w: Who = {}, a: Act = {}, o: { rim?: number; print?: 'dots' | 'grey'; behind?: boolean } = {}): Joints {
  const h = p.h, build = w.young ? { ...BODY, hip: 0.4, chest: 0.66, neck: 0.7, arm: [0.15, 0.14] as const, leg: [0.19, 0.2] as const } : BODY, j = pose(build, p), sc = c.getTransform(), hs = (h / 1000) * (w.young ? 1.06 : 0.86), tone = w.cloth ?? 0.3, legs = w.trousers ?? 0.16, skin = w.skin ?? 0.9, wide = w.wide ?? 1, s = j.side, rot = j.head + (a.tilt ?? 0), n = add(j.neck, [0, h * 0.012]);
  const pts = [j.haF, j.haB, j.elF, j.elB, j.ftF, j.ftB, polar(n, rot - Math.PI / 2, 330 * hs)], xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), m = h * 0.1;
  const box = [Math.min(...xs, j.hip[0] - h * 0.2 * wide) - m, Math.min(...ys) - m, Math.max(...xs, j.hip[0] + h * 0.2 * wide) + m, Math.max(...ys) + h * 0.03] as const;
  const sleeve = w.wear === 'overalls' || w.wear === 'shirt' ? 0.9 : tone, bib = w.wear === 'overalls';
  const draw = (g: C2) => {
    const arm = (sh: P, el: P, ha: P) => { limb(g, sh, el, mixP(el, ha, 0.86), [h * 0.078, h * 0.064, h * 0.05], sleeve, s); if (w.wear === 'suit' || w.wear === 'coat') { const d = Math.atan2(ha[1] - el[1], ha[0] - el[0]) + Math.PI / 2, q = mixP(el, ha, 0.88); line(g, [polar(q, d, h * 0.024), polar(q, d, -h * 0.024)], g255(0.95), h * 0.012); } hand(g, ha, Math.atan2(ha[1] - el[1], ha[0] - el[0]), h * 0.034, skin); };
    const shoe = (f: P) => fill(g, curve([[f[0] - s * h * 0.034, f[1] - h * 0.045], [f[0] + s * h * 0.03, f[1] - h * 0.042], [f[0] + s * h * 0.1, f[1] - h * 0.014], [f[0] + s * h * 0.104, f[1] + h * 0.006], [f[0] - s * h * 0.036, f[1] + h * 0.006]], true), g255(0.07));
    arm(j.shB, j.elB, j.haB);
    if (w.wear !== 'dress') for (const [q, k, f] of [[j.hipB, j.knB, j.ftB], [j.hipF, j.knF, j.ftF]] as const) { shoe(f); limb(g, q, k, add(f, [0, -h * 0.03]), [h * 0.102 * wide, h * 0.078, h * 0.062], bib ? tone : legs, s); }
    else for (const [k, f] of [[j.knB, j.ftB], [j.knF, j.ftF]] as const) { shoe(f); limb(g, k, mixP(k, f, 0.5), add(f, [0, -h * 0.03]), [h * 0.056, h * 0.05, h * 0.034], skin * 0.92, s); }
    const u = j.chest, b = j.hip, sw = h * 0.15 * wide, low = w.wear === 'dress' ? h * 0.2 : w.wear === 'coat' ? h * 0.135 * wide : h * 0.112 * wide, end = w.wear === 'dress' ? h * 0.2 : w.wear === 'coat' ? h * 0.17 : w.wear === 'suit' ? h * 0.075 : h * 0.03, waist = mixP(u, b, 0.72);
    const torso = curve([[u[0] - h * 0.045, u[1] - h * 0.052], [u[0] - sw, u[1] - h * 0.012], [u[0] - sw * 1.02, u[1] + h * 0.07], [waist[0] - h * 0.108 * wide, waist[1]], [b[0] - low, b[1] + end], [b[0], b[1] + end + h * 0.008], [b[0] + low, b[1] + end], [waist[0] + h * 0.108 * wide, waist[1]], [u[0] + sw * 1.02, u[1] + h * 0.07], [u[0] + sw, u[1] - h * 0.012], [u[0] + h * 0.045, u[1] - h * 0.052]], true, 6);
    const front = bib ? 0.9 : w.wear === 'shirt' ? 0.92 : tone; fill(g, torso, g255(front));
    // the neck
    fill(g, [[n[0] - h * 0.036, n[1] - h * 0.05], [n[0] + h * 0.036, n[1] - h * 0.05], [u[0] + h * 0.046, u[1] - h * 0.03], [u[0], u[1] + h * 0.012], [u[0] - h * 0.046, u[1] - h * 0.03]], g255(skin * 0.72));
    inside(g, torso, () => {
      if (w.wear === 'suit' || w.wear === 'coat' || !w.wear) { fill(g, [[u[0] - h * 0.05, u[1] - h * 0.05], [u[0] - h * 0.006, u[1] - h * 0.006], [u[0] + h * 0.006, u[1] - h * 0.006], [u[0] + h * 0.05, u[1] - h * 0.05], [u[0] + h * 0.004, u[1] + h * 0.17]], g255(0.95)); for (const q of [-1, 1]) { const lap: P[] = [[u[0] + q * h * 0.05, u[1] - h * 0.055], [u[0] + q * h * 0.094, u[1] + h * 0.03], [u[0] + q * h * 0.066, u[1] + h * 0.044], [u[0] + h * 0.004, u[1] + h * 0.18]]; fill(g, lap, g255(tone * 1.2 + 0.03)); line(g, lap, g255(tone * 0.4), h * 0.004); } line(g, [[u[0] + h * 0.004, u[1] + h * 0.18], [b[0] + h * 0.01, b[1] + end]], g255(tone * 0.35), h * 0.005); for (let i = 0; i < 2; i++) fill(g, ellipse(b[0] + h * 0.022, u[1] + h * (0.205 + i * 0.05), h * 0.007, h * 0.007), g255(tone * 0.3)); }
      if (bib) { fill(g, [[u[0] - h * 0.076, u[1] + h * 0.07], [u[0] + h * 0.076, u[1] + h * 0.07], [b[0] + low, b[1] - h * 0.04], [b[0] + low * 1.2, b[1] + h * 0.1], [b[0] - low * 1.2, b[1] + h * 0.1], [b[0] - low, b[1] - h * 0.04]], g255(tone)); for (const q of [-1, 1]) line(g, [[u[0] + q * h * 0.066, u[1] + h * 0.08], [u[0] + q * h * 0.082, u[1] - h * 0.06]], g255(tone), h * 0.026); line(g, [[u[0] - h * 0.04, u[1] + h * 0.1], [u[0] + h * 0.04, u[1] + h * 0.1], [u[0] + h * 0.036, u[1] + h * 0.16], [u[0] - h * 0.036, u[1] + h * 0.16]], g255(tone * 0.45), h * 0.004, { closed: true }); }
      if (w.wear === 'shirt') { line(g, [[u[0], u[1]], [b[0], b[1] + end]], g255(0.6), h * 0.004); for (const q of [-1, 1]) fill(g, [[u[0], u[1] - h * 0.008], [u[0] + q * h * 0.05, u[1] - h * 0.058], [u[0] + q * h * 0.056, u[1] - h * 0.006]], g255(1)); }
      shade(g, u[0] + sw * 1.1, u[1] + h * 0.12, h * 0.17, 0, 0.5); shade(g, b[0] + low * 1.1, b[1], h * 0.16, 0, 0.42); shade(g, u[0] - sw * 0.6, u[1] + h * 0.05, h * 0.11, 1, 0.26);
      if (w.wear === 'dress') for (const q of [-0.6, -0.1, 0.45]) line(g, curve([[waist[0] + q * h * 0.1, waist[1]], [b[0] + q * h * 0.18, b[1] + h * 0.09], [b[0] + q * h * 0.26, b[1] + h * 0.2]]), g255(front * 0.55), h * 0.006, { round: true });
    });
    arm(j.shF, j.elF, j.haF);
    shade(g, n[0], n[1] + h * 0.012, h * 0.05, 0, 0.5); at(g, n[0], n[1], { rot, s: hs }, () => head(g, w, a));
  };
  const u = j.chest, colour = w.accent, after = colour ? (g: C2) => { if (w.wear === 'dress' || w.wear === 'jumper' || w.wear === 'overalls') { fill(g, curve([[u[0] - h * 0.07, u[1] - h * 0.05], [u[0], u[1] - h * 0.014], [u[0] + h * 0.07, u[1] - h * 0.05], [u[0] + h * 0.076, u[1] - h * 0.01], [u[0], u[1] + h * 0.036], [u[0] - h * 0.076, u[1] - h * 0.01]], true), colour); fill(g, [[u[0] + h * 0.01, u[1] + h * 0.01], [u[0] + h * 0.054, u[1] + h * 0.12], [u[0] + h * 0.012, u[1] + h * 0.126]], colour); } else fill(g, [[u[0] - h * 0.014, u[1] - h * 0.012], [u[0] + h * 0.016, u[1] - h * 0.012], [u[0] + h * 0.026, u[1] + h * 0.12], [u[0] + h * 0.004, u[1] + h * 0.158], [u[0] - h * 0.018, u[1] + h * 0.12]], colour); if (w.hat === 'cap' || w.hat === 'bowler') at(g, n[0], n[1], { rot, s: hs }, () => fill(g, curve([[-95, -222], [0, -208], [95, -222], [95, -244], [0, -230], [-95, -244]], true), colour)); } : undefined;
  const state = [box, j.head, rot, j.haF, j.haB, j.elF, j.ftF, j.ftB, j.knF].flat().map((v) => Math.round(v * 10)).join() + JSON.stringify(a) + JSON.stringify(w);
  lay(c, piece(`person:${key}`, box, draw, { print: o.print ?? 'dots', live: state, edge: o.rim ?? Math.max(7, h * 0.0125), lift: 13, dot: Math.min(6.6, Math.max(4.4, h * 0.0058)), res: Math.min(1.5, Math.max(0.6, Math.abs(sc.a))), after }), 0, 0);
  return j;
}
