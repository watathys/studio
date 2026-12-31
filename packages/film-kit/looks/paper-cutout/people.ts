// The people: clipped from the pages of an old picture magazine. Each is one piece of paper with a white edge. Ours, invented.
import { hash1 } from '../core/util';
import type { C2 } from '../flat/pen';
import { stepped } from '../flat/view';
import { printed, rim, type Light } from './cut';
import { CAST, type CastId, type Who } from './parts/cast';
import { figureParts, type FigureLook } from './parts/figure';
import { clamp, lerp, type Pt } from './parts/geom';
import { PROP_BY_ID } from './parts/props';
import { faceOf, poseOf, type ArmPose, type Gesture, type Mouth } from './parts/rig';

export { CAST, type CastId, type Who };

export type PoseId = 'rest' | 'open' | 'point' | 'raise' | 'shrug' | 'chin' | 'chest' | 'hips' | 'wave' | 'present' | 'fists' | 'cross';
export type FaceId = 'neutral' | 'deadpan' | 'smug' | 'happy' | 'joy' | 'excited' | 'worried' | 'sheepish' | 'sad' | 'angry' | 'surprised' | 'shocked' | 'skeptical' | 'thinking' | 'sly' | 'proud' | 'amused' | 'laugh';
export interface Stand {
  /** the feet, and how high a grown-up is here, in px; the cast's own height comes on top */
  x: number; y: number; h: number;
  /** -1 left, 0 to us, 1 right; `look`: where the head is turned, if not there */
  facing?: -1 | 0 | 1; look?: -1 | 0 | 1;
  pose?: PoseId; /** the pose they change to, and how far they are: 0 to 1 */ then?: PoseId; k?: number;
  face?: FaceId; talk?: boolean;
  /** one hand (the one on the side they face) at a place on the page; it wins from the pose */
  hand?: Pt; grip?: ArmPose['kind'];
  /** what that hand holds: a prop by name (phone, coffee_cup, marker, card, cash, bottle, bowl, open_book, clipboard, sheet, pencil) */
  holds?: string;
  /** px they have walked, or null when they stand */
  walk?: number | null;
  /** forward in radians, 0 to 1 how far the knees are bent, and a tilt of the head */
  lean?: number; crouch?: number; tilt?: number;
  /** printed in black and white, for people in the background */
  news?: boolean; light?: Light;
}
const LOOK_: FigureLook = { ink: '#26201c', blush: '#df8a6e', nose: '#94593f', mouth: '#9a3a28', head: 1.3, outlineHands: false }, H = 560, MOUTHS: readonly Mouth[] = ['small_o', 'grin', 'flat', 'small_o', 'big_o', 'flat'];
const between = (a: ArmPose, b: ArmPose, k: number): ArmPose => ({ el: [lerp(a.el[0], b.el[0], k), lerp(a.el[1], b.el[1], k)], hand: [lerp(a.hand[0], b.hand[0], k), lerp(a.hand[1], b.hand[1], k)], kind: k < 0.5 ? a.kind : b.kind, over: k < 0.5 ? a.over : b.over });
/** the elbow for a hand at this place (from the shoulder), out and down */
function bent(dx: number, dy: number): Pt { const d = Math.max(1, Math.hypot(dx, dy)), l = 104, q = Math.sqrt(Math.max(0, l * l - (d / 2) ** 2)), m: Pt = [dx / 2, dy / 2], n: Pt = [-dy / d, dx / d], s = n[1] >= 0 ? 1 : -1; return [m[0] + n[0] * q * s, m[1] + n[1] * q * s]; }

export function person(c: C2, who: CastId | Who, p: Stand, t: number): void {
  const spec: Who = typeof who === 'string' ? CAST[who] : who, q = stepped(t), id = spec.skin.length + Math.round((spec.width ?? 1) * 100) + spec.hairStyle.length * 7, tall = p.h * (spec.height ?? 1), s = tall / H, facing = p.facing ?? 1, side = facing === -1 ? -1 : 1, light = p.light ?? 'day';
  const holds = p.holds ? PROP_BY_ID[p.holds] : undefined; if (p.holds && !holds) throw new Error(`nobody can hold "${p.holds}": it is not in the props`);
  const k = clamp(p.k ?? 0), a = poseOf(p.pose ?? 'rest', !!holds), b = poseOf(p.then ?? p.pose ?? 'rest', !!holds), breath = Math.sin(q * 2.1 + id) * 2.2, w = spec.width ?? 1;
  let main = between(a.main, b.main, k); const off = between(a.off, b.off, k);
  if (p.hand) { const hx = ((p.hand[0] - p.x) / s) * side, hy = (p.hand[1] - p.y) / s, sx = 44 * w, dx = hx - sx, dy = hy + 378, far = Math.hypot(dx, dy), r = Math.min(1, 200 / far); main = { el: bent(dx * r, dy * r), hand: [sx + dx * r, -378 + dy * r], kind: p.grip ?? (holds ? 'fist' : 'relaxed'), over: true }; }
  const step = p.walk === undefined || p.walk === null ? null : (p.walk / s / 150) * Math.PI, foot = (o: number): Pt => (step === null ? [0, 0] : [Math.cos(step + o) * 62, -Math.max(0, -Math.sin(step + o)) * 34]);
  const face = faceOf(p.face ?? 'neutral'), blink = (q + hash1(id) * 3) % 3.3 < 0.12;
  const g: Gesture = { main, off, lift: lerp(a.lift, b.lift, k) + breath * 0.6, lean: (p.lean ?? 0) + (step === null ? 0 : 0.04), crouch: (p.crouch ?? 0) * 90 + (step === null ? 0 : 7 + 7 * Math.cos(step * 2)), head: { a: (p.tilt ?? 0) + Math.sin(q * 1.3 + id) * 0.014, dx: 0, dy: breath * 0.5 }, feet: [foot(0), foot(Math.PI)], face: p.talk ? { ...face, mouth: MOUTHS[Math.floor(q * 10) % MOUTHS.length] } : face, blink };
  const parts = figureParts(spec, LOOK_, { g, facing, look: p.look, holds, t: q }), all = [...parts.behind, ...parts.body, ...parts.head, ...parts.front];
  c.save(); c.translate(p.x, p.y); c.rotate((0.6 * Math.PI / 180) * Math.sin(Math.floor(q * 7.5) * 0.31 + id * 1.7)); c.scale(s, s); rim(c, all, (p.news ? 9 : 13) * Math.min(1.1, 0.75 / s + 0.35), 40 + id); for (const q_ of all) printed(c, q_, p.news ? 'extra' : 'person', light, q_.c === spec.skin); c.restore();
}
