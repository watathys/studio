// People of light. They are woven of gold and warm threads, with a face of a few bright strokes.
import * as THREE from 'three';
import { clamp01, lerp, smoothstep } from '../core/util';
import { along, ball, cross, mid, minus, plus, size, tube, turned, unit } from './skins';
import { light, loose, weave, type Form, type Hue, type Skin, type V3 } from './weave';

export type Mood = 'calm' | 'glad' | 'joy' | 'sad' | 'oh' | 'shut' | 'cross';
export interface Body { /** metres, 0.9 (a child) to 1.8 */ high?: number; skin?: Hue; cloth?: Hue; trim?: Hue; legs?: Hue; hair?: Hue; style?: 'long' | 'bob' | 'short' | 'bun' | 'curly' | 'bald'; wear?: 'coat' | 'dress' | 'shirt'; hat?: 'beanie' | 'brim'; beard?: boolean; glasses?: boolean; wide?: number }
export interface Pose {
  /** where the feet are, and which way they look: 0 at the lens, 1.57 to the right */
  at?: V3; turn?: number;
  /** the head: radians to their left or right, up (+) or down, and tilted */
  look?: number; nod?: number; tilt?: number;
  /** the body: forward (+), and to the side */
  lean?: number; sideways?: number;
  /** hands, in metres from the feet, seen from the person: x to the right of the picture when they look at us, y up, z in front of them. Not given: they hang */
  left?: V3; right?: V3;
  /** metres walked so far: the legs follow */
  walk?: number;
  /** the height of the seat, metres: they sit */
  sit?: number;
  mood?: Mood; /** the mouth, 0 to 1 */ talk?: number; blink?: boolean;
  /** the wind: how far the hair and the hem blow, and to which side */
  wind?: number;
}
/** the light on a head comes from above, a little from its right */
const FACE = (u: number, v: number): number => { const a = u * 6.2832, b = v * 3.1416, l = Math.sin(b) * Math.cos(a) * -0.42 + Math.cos(b) * 0.42 + Math.sin(b) * Math.sin(a) * 0.8; return (0.42 + 0.66 * Math.max(0, l)) * smoothstep(-0.25, 0.25, Math.sin(b) * Math.sin(a)) * smoothstep(0.86, 0.6, Math.cos(b)) + 0.03; };
/** features are drawn with darkness on a face that shines */
const INK: Hue = [0.86, 0.95, 0.99];
const S = 1.6; // everything below is measured on a person of 1.6 m
const HEAD: V3 = [0.128, 0.16, 0.135], NECK = 1.255, UPPER = 0.3, LOWER = 0.31;
const onFace = (x: number, y: number, out = 0.006): V3 => [x, y, Math.sqrt(Math.max(0.05, 1 - (x / HEAD[0]) ** 2 - (y / HEAD[1]) ** 2)) * HEAD[2] + out];

export class Person extends THREE.Group {
  private readonly parts: { body: Form; arms: Form[]; hands: Form[]; fingers: Form[]; legs: Form[]; hair?: Form; bangs?: Form; fine: Form; thick: Form; glint: Form; blush: Form };
  readonly head = new THREE.Group();
  private readonly o: Required<Pick<Body, 'wear' | 'style' | 'wide'>> & Body;
  private readonly inner = new THREE.Group();
  constructor(o: Body = {}) {
    super(); this.o = { wear: 'coat', style: 'short', wide: 1, ...o }; const skin = o.skin ?? 'peach', cloth = o.cloth ?? 'gold', trim = o.trim ?? 'cream', hair = o.hair ?? 'amber', any: Skin = () => [0, 0, 0], w = 0.0021;
    this.inner.scale.setScalar((o.high ?? 1.6) / S); this.add(this.inner); const add = <T extends THREE.Object3D>(x: T, to: THREE.Object3D = this.inner): T => { to.add(x); return x; };
    const limb = (hue: Hue, n: number) => add(weave(any, { hue, tip: trim, along: n * 2, round: 6, bits: 18, width: w, stray: 0.004, ragged: 0.4, fill: [0.15, 0.035] }));
    this.parts = {
      legs: [limb(this.o.wear === 'dress' ? skin : o.legs ?? 'blue', 26), limb(this.o.wear === 'dress' ? skin : o.legs ?? 'blue', 26)],
      body: add(weave(any, { hue: cloth, tip: trim, along: 280, round: 18, bits: 26, width: w, stray: 0.006, ragged: 0.45, dark: 0.92, fill: [0.13, 0.08] })),
      arms: [limb(cloth, 34), limb(cloth, 34)], hands: [0, 1].map(() => add(weave(any, { hue: skin, along: 22, bits: 8, width: 0.0016, stray: 0.001, bright: 0.5, fill: [0.5, 0.018] }))), fingers: [0, 1].map(() => add(weave(any, { hue: skin, along: 40, bits: 6, width: 0.004, stray: 0.0004, ragged: 0, solid: false, bright: 0.5 }))),
      hair: this.o.style === 'bald' ? undefined : add(weave(any, { hue: hair, tip: light(hair)[0] > 0.7 ? 'gold' : hair, along: this.o.style === 'curly' ? 380 : 340, bits: 22, width: 0.0021, open: true, fill: [0.05, 0.03], stray: this.o.style === 'curly' ? 0.02 : 0.005, ragged: 0.25, solid: false, bright: 0.7 }), this.head),
      bangs: this.o.style === 'bald' ? undefined : add(weave(any, { hue: hair, tip: light(hair)[0] > 0.7 ? 'gold' : hair, along: 170, bits: 14, width: 0.0021, stray: this.o.style === 'curly' ? 0.014 : 0.003, ragged: 0.1, solid: false, bright: 0.8, open: true, fill: [0.12, 0.018, 18] }), this.head),
      fine: add(loose(100, { width: 0.0062, hue: INK, tip: INK, ink: true }), this.head), thick: add(loose(14, { width: 0.0078, hue: INK, tip: INK, ink: true }), this.head), glint: add(loose(4, { top: true, width: 0.006, hue: 'white', tip: 'white' }), this.head), blush: add(loose(2, { width: 0.05, hue: 'rose', tip: 'rose' }), this.head),
    };
    add(this.head); add(weave((u, v) => { const p = ball(...HEAD)(u, v), jaw = p[1] < 0 ? 1 + p[1] * 0.9 : 1; return [p[0] * jaw, p[1], p[2] * jaw]; }, { hue: skin, along: 0, bits: 20, dark: 0.95, fill: [0.62, 0.034, 40], shade: FACE }), this.head);
    if (this.o.style === 'bun') add(weave(ball(0.075, 0.068, 0.075, [0, 0.19, -0.05]), { hue: hair, along: 110, round: 20, width: 0.0021, stray: 0.006, fill: [0.1, 0.03] }), this.head);
    if (o.hat) { add(weave(turned([[0.02, 0.235], [0.1, 0.2], [0.146, 0.1], [0.152, 0.045]], 1.03), { hue: trim, tip: cloth, along: 150, round: 20, width: 0.0021, dark: 0.95, fill: [0.07, 0.04] }), this.head); if (o.hat === 'brim') add(weave(turned([[0.14, 0.075], [0.2, 0.062], [0.265, 0.055]]), { hue: trim, along: 90, round: 5, width: 0.0034, solid: false }), this.head); else add(weave(turned([[0.15, 0.09], [0.158, 0.07], [0.152, 0.045]], 1.03), { hue: cloth, along: 80, round: 4, width: 0.0045, solid: false }), this.head); }
    if (o.beard) add(weave((u, v) => { const x = (u - 0.5) * 0.2, p = onFace(x, -0.06 - 0.05 * Math.cos(x * 12) , 0.01); return [p[0] * (1 - 0.3 * v), p[1] - v * 0.13 * (1 - (x / 0.13) ** 2), p[2] - v * 0.03]; }, { hue: hair, along: 46, bits: 8, width: 0.0034, solid: false }), this.head);
    this.pose();
  }
  /** all of them: `glow` 0 to 1 and more, `drawn` 0 to 1 (light draws them), `wild` 0 to 2 (they come undone) */
  each(fn: (f: Form) => void): this { this.traverse((x) => { if ((x as Form).threads) fn(x as Form); }); return this; }
  pose(p: Pose = {}, t = 0): this {
    const { o, parts } = this, wind = p.wind ?? 0, breath = 0.004 * Math.sin(t * 1.9), lean = p.lean ?? 0, side = p.sideways ?? 0, seat = p.sit === undefined ? undefined : p.sit / this.inner.scale.y, hip = seat === undefined ? 0.84 : seat + 0.06, drop = hip - 0.84, step = (p.walk ?? 0) / this.inner.scale.y, stride = p.walk === undefined ? 0 : 1, bob = stride * 0.018 * Math.cos((step / 0.62) * Math.PI * 2);
    if (p.at) this.position.set(...p.at); this.rotation.y = p.turn ?? 0;
    // the upper body tips over the hips
    const tip = (q: V3): V3 => { const h = Math.max(0, q[1] - 0.84), l = lean * h, s = side * h; return [q[0] + s, q[1] + drop + bob - 0.5 * h * (lean * lean + side * side) * 0.5, q[2] + l]; };
    const dress = o.wear === 'dress', shirt = o.wear === 'shirt', hem = seat !== undefined ? 0.8 : dress ? 0.36 : shirt ? 0.78 : 0.56, wide = o.wide, prof: [number, number][] = [[0.045, 1.275], [0.062, 1.235], [0.15 * wide, 1.2], [0.192 * wide, 1.12], [0.176 * wide, 1.0], [(dress ? 0.13 : 0.16) * wide, 0.9], [(dress ? 0.18 : 0.172) * wide, 0.78], [(dress ? 0.33 : 0.215) * wide, hem]], b = turned(prof, 0.66), ph = t * 1.7;
    parts.body.shape((u, v) => { const q = b(u, v), f = v * v * v; return tip([q[0] * (1 + f * 0.09 * Math.sin(u * 44 + ph)) + wind * f * 0.16 * (1 + 0.4 * Math.sin(ph * 2 + u * 9)), q[1] + breath * (1 - v), q[2] * (1 + f * 0.09 * Math.sin(u * 38 - ph))]); });
    ([-1, 1] as const).forEach((x, i) => {
      const shoulder = tip([x * 0.168 * wide, 1.148 + breath, 0]), swing = stride * 0.2 * Math.sin((step / 1.24) * Math.PI * 2 + (x > 0 ? 0 : Math.PI)), given = x < 0 ? p.left : p.right, k = 1 / this.inner.scale.y, want: V3 = given ? [given[0] * k, given[1] * k, given[2] * k] : tip([x * 0.235 * wide, 0.605 + Math.abs(swing) * 0.12, 0.05 + swing]), far = minus(want, shoulder), l = Math.min(size(far), (UPPER + LOWER) * 0.985), dir = unit(far), hand = plus(shoulder, dir, l), up = Math.sqrt(Math.max(0, UPPER ** 2 - (l / 2) ** 2));
      // the elbow hangs down and a little out
      const down: V3 = unit([x * 0.55, -1, -0.35]), bend = unit(plus(down, dir, -(down[0] * dir[0] + down[1] * dir[1] + down[2] * dir[2]))), elbow = plus(mid(shoulder, hand), bend, up);
      parts.arms[i].shape(tube([plus(shoulder, [x * -0.05, 0.01, 0]), shoulder, elbow, hand], along([[0, 0.05], [0.2, 0.062], [0.6, 0.046], [1, 0.036]]), { n: 14 }));
      const fore = unit(minus(hand, elbow)), s = unit(cross(fore, Math.abs(fore[2]) > 0.75 ? [0, 1, 0] : [0, 0, 1])), out = cross(s, fore), palm = plus(hand, fore, 0.05);
      parts.hands[i].shape(tube([hand, palm, plus(hand, fore, 0.085)], along([[0, 0.02], [0.5, 0.028], [1, 0.017]]), { flat: 1.35, side: s, n: 8 }));
      parts.fingers[i].shape((u, v) => { const f = Math.min(4, Math.floor(u * 5)), a = (u * 5 - f) * 6.28, thumb = f === 4, y = thumb ? 0.028 * -x : (f - 1.5) * 0.0155, long = thumb ? 0.05 : 0.062 - Math.abs(f - 1.4) * 0.008, curl = thumb ? 0 : -0.022 * v * v, base = plus(plus(hand, fore, thumb ? 0.03 : 0.078), s, y), r = 0.0072 * (1 - 0.35 * v); return plus(plus(plus(plus(base, fore, long * v), s, (thumb ? -x * 0.028 * v : y * 0.5 * v) + Math.cos(a) * r), out, curl), out, Math.sin(a) * r); });
      // legs
      const hipP: V3 = [x * 0.085 * wide, hip + bob, 0], q = (((step / 1.24 + (x > 0 ? 0.5 : 0)) % 1) + 1) % 1, air = q > 0.58 ? (q - 0.58) / 0.42 : -1, foot: V3 = seat !== undefined ? [x * 0.095, 0.05, 0.42] : stride ? [x * 0.075, 0.05 + (air > 0 ? 0.11 * Math.sin(air * Math.PI) : 0), air < 0 ? lerp(0.3, -0.3, q / 0.58) : lerp(-0.3, 0.3, air * air * (3 - 2 * air))] : [x * 0.095, 0.05, 0.01], gap = minus(foot, hipP), leg = Math.min(size(gap), 0.82), knee = plus(mid(hipP, foot), [0, seat !== undefined ? 0.2 : 0, 1], Math.sqrt(Math.max(0, 0.415 ** 2 - (leg / 2) ** 2)) * (seat !== undefined ? 0.8 : 1));
      parts.legs[i].shape(tube([hipP, knee, foot, plus(foot, [0, -0.02, 0.1]), plus(foot, [0, -0.022, 0.14])], along([[0, 0.085], [0.45, 0.056], [0.82, 0.04], [0.93, 0.042], [1, 0.012]]), { n: 16, side: [1, 0, 0] }));
    });
    this.head.position.set(...tip([0, NECK + 0.165 + breath, 0.012])); this.head.rotation.set(-(p.nod ?? 0) + lean * 0.35, p.look ?? 0, -(p.tilt ?? 0) - side * 0.3, 'YXZ');
    this.hairs(t, wind); this.face(p, t); return this;
  }
  private hairs(t: number, wind: number): void {
    const { hair, bangs } = this.parts, { style } = this.o; if (!hair || !bangs) return; const long = style === 'long' ? 0.42 : style === 'bob' ? 0.13 : 0, puff = style === 'curly' ? 1.24 : 1.09, end = style === 'short' || style === 'bun' ? 1.5 : style === 'curly' ? 1.95 : 1.62;
    this.hairline(bangs, style);
    // from the crown over the skull, then down; the face stays free
    hair.shape((u, v) => {
      const a = lerp(-0.62, Math.PI + 0.62, u) + Math.PI, open = Math.max(0, Math.sin(a)), front = open > 0 ? 1 - open * 0.44 : 1, k = long ? Math.min(1, v / 0.5) : v, b = k * end * front, r = puff + (style === 'curly' ? 0.05 * Math.sin(u * 60 + v * 22) : 0), y = Math.cos(b) * HEAD[1] * r, s = Math.sin(b), x = Math.cos(a) * s * HEAD[0] * r, z = Math.sin(a) * s * HEAD[2] * r - 0.006, h = long ? Math.max(0, (v - 0.5) * 2) : 0, w = h * h * wind;
      return [x * (1 + h * 0.16) + w * 0.3 * (1 + 0.5 * Math.sin(t * 2.2 + u * 7 + h * 2)) + 0.012 * h * Math.sin(u * 30 + h * 5 + t), y - h * long * (1 - 0.35 * Math.abs(wind) * h), z - h * 0.03 + w * 0.06 * Math.sin(t * 3 + u * 5)];
    });
  }
  private hairline(bangs: Form, style: string): void {
    // from the parting forward, swept to both sides over the forehead
    const part = Math.PI / 2 + 0.55, low = style === 'short' ? 0.86 : style === 'curly' ? 1.0 : 0.98, r = style === 'curly' ? 1.2 : 1.11;
    bangs.shape((u, v) => { const end = lerp(Math.PI + 0.12, -0.12, u), a = part + (end - part) * v ** 0.8, b = 0.06 + v * (low + 0.62 * Math.abs(Math.cos(end)) ** 1.6 + 0.05 * Math.sin(u * 23)), s = Math.sin(b), q = r - 0.05 * v; return [Math.cos(a) * s * HEAD[0] * q, Math.cos(b) * HEAD[1] * q, Math.sin(a) * s * HEAD[2] * q]; });
  }
  private face(p: Pose, t: number): void {
    const { fine, thick, glint, blush } = this.parts, mood = p.mood ?? 'calm', wink = p.blink ?? (t * 0.41 + this.id * 0.37) % 1 < 0.045, talk = clamp01(p.talk ?? 0); let n = 0;
    const stroke = (pts: readonly V3[], b: number) => pts.slice(1).forEach((q, i) => fine.bit(n++, pts[i], q, b)), arc = (cx: number, cy: number, w: number, bend: number, slope = 0, m = 8): V3[] => Array.from({ length: m + 1 }, (_, i) => { const x = (i / m) * 2 - 1; return onFace(cx + x * w, cy + bend * (1 - x * x) + slope * x); });
    ([-1, 1] as const).forEach((x, i) => {
      const cx = x * 0.049, closed = wink || mood === 'shut' || mood === 'joy', y = -0.022, tall = mood === 'oh' ? 0.018 : 0.013;
      stroke(arc(cx, y, 0.021, mood === 'joy' ? 0.015 : -0.011), closed ? 1 : 0); [-3, -2, -1, 0, 1, 2, 3].forEach((j) => { const q = j * 0.0034, l = tall * Math.sqrt(1 - (j / 3.6) ** 2); thick.bit(i * 7 + j + 3, onFace(cx + q, y - l, 0.008), onFace(cx + q, y + l, 0.008), closed ? 0 : 1); }); glint.bit(i, onFace(cx + 0.004, y + 0.006, 0.014), onFace(cx + 0.004, y + 0.009, 0.014), closed ? 0 : 2.6); glint.bit(i + 2, onFace(cx - 0.004, y - 0.009, 0.014), onFace(cx - 0.004, y - 0.008, 0.014), closed ? 0 : 0.5);
      const by = { calm: 0.022, glad: 0.028, joy: 0.032, sad: 0.024, oh: 0.042, shut: 0.02, cross: 0.014 }[mood], tilt = { calm: 0, glad: 0, joy: 0, sad: -0.01, oh: 0, shut: 0, cross: 0.011 }[mood]; stroke(arc(cx, by, 0.022, mood === 'cross' ? 0 : 0.006, tilt * x, 6), 0.72);
      blush.bit(i, onFace(x * 0.078, -0.05), onFace(x * 0.082, -0.05), mood === 'sad' ? 0.06 : mood === 'joy' || mood === 'glad' ? 0.26 : 0.15);
      stroke(this.o.glasses ? ring3(cx, y, 0.035) : ring3(cx, y, 0), this.o.glasses ? 0.8 : 0);
    });
    stroke([onFace(0.002, -0.036, 0.014), onFace(0.009, -0.046, 0.016), onFace(0, -0.05, 0.014)], 0.5);
    // a closed mouth is one line; an open one is a dark shape
    const open = Math.max(talk * 0.022, mood === 'oh' ? 0.017 : mood === 'joy' ? 0.016 : 0), w = Math.max(0.012, { calm: 0.019, glad: 0.03, joy: 0.032, sad: 0.021, shut: 0.019, cross: 0.021, oh: 0.013 }[mood] - talk * 0.006), bend = { calm: -0.004, glad: -0.013, joy: -0.006, sad: 0.01, oh: 0, shut: -0.006, cross: 0.005 }[mood], y = -0.087;
    [0, 1].forEach(() => stroke(arc(0, y, w, bend + (mood === 'oh' ? open : 0)), 0.9)); [1, 0.66, 0.33].forEach((k) => stroke(arc(0, y, w * (0.86 + 0.14 * k), bend - open * (mood === 'oh' ? k : 1.7 * k)), open > 0.003 ? 0.85 : 0));
  }
}
const ring3 = (cx: number, cy: number, r: number): V3[] => Array.from({ length: 9 }, (_, i) => onFace(cx + Math.sin((i / 8) * 6.28) * r, cy + Math.cos((i / 8) * 6.28) * r, 0.012));
/** someone of light. Pose them every frame: `girl.pose({ at, turn, mood, right: [0.3, 1.2, 0.3] }, t)` */
export const person = (o: Body = {}): Person => new Person(o);
