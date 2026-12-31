// How a cel is made: flat paint in two tones with a hard edge between them, and an ink line that swells.
import { clamp01, hash1, noise1 } from '../core/util';
import { brush, curve, fill, inside, line, polar, resample, type C2, type P } from '../flat/pen';

export const INK = '#2b1226';
/** people are drawn anew eight to twelve times a second; pans and lights move smoothly */
export const onThrees = (t: number, perSecond = 10): number => Math.floor(t * perSecond + 1e-4) / perSecond;
let unseen: C2 | null = null;
/** a plate nobody sees: to draw only the light of something, or only its paint */
export const nowhere = (): C2 => (unseen ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d')!);
let spare: HTMLCanvasElement | null = null;
/** Something that stands in front: drawn on a cel of its own, so the light behind it (the sun, windows) does not shine through it. */
export function front<T>(c: C2, glow: C2, draw: (g: C2) => T): T {
  const { width, height } = c.canvas, m = c.getTransform(); if (!spare || spare.width !== width || spare.height !== height) { spare = document.createElement('canvas'); spare.width = width; spare.height = height; }
  const g = spare.getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, width, height); g.setTransform(m); const out = draw(g);
  for (const [to, how] of [[glow, 'destination-out'], [c, 'source-over']] as const) { to.save(); to.setTransform(1, 0, 0, 1, 0, 0); to.globalCompositeOperation = how; to.drawImage(spare, 0, 0); to.restore(); }
  return out;
}
export interface Tone { base: string; shade: string; light?: string }
export const TONES = {
  skin: { base: '#ffd3ad', shade: '#e8936f', light: '#fff0d4' }, tan: { base: '#d99a66', shade: '#a85f3f', light: '#f7c892' }, brown: { base: '#9a5f3c', shade: '#643420', light: '#cf9160' },
  red: { base: '#e5322d', shade: '#9b1438', light: '#ff8a5c' }, white: { base: '#fff3e2', shade: '#c9a3b8', light: '#ffffff' }, denim: { base: '#4d74b8', shade: '#2b3b7d', light: '#9dbbe8' }, black: { base: '#3a2f52', shade: '#1d1632', light: '#8a7bb0' },
  yellow: { base: '#ffc938', shade: '#d97a2b', light: '#fff0a0' }, teal: { base: '#2fa39a', shade: '#17606f', light: '#93e3cf' }, pink: { base: '#ff8fa8', shade: '#c4507e', light: '#ffd2d2' }, grey: { base: '#b7b3c4', shade: '#746b8e', light: '#ece8f0' },
} as const satisfies Record<string, Tone>;
/** the ink line: thin at the ends, thick in the middle */
export const ink = (c: C2, pts: readonly P[], w = 5, o: { color?: string; round?: boolean } = {}): void => brush(c, o.round === false ? pts : curve(pts), o.color ?? INK, (k) => w * (0.35 + 0.65 * Math.sin(Math.PI * clamp01(0.06 + k * 0.88)) ** 0.7));
/** a shape on a cel: outline, paint, and the shadow drawn inside it by `shade` */
export function cel(c: C2, pts: readonly P[], tone: Tone | string, o: { w?: number; round?: boolean; shade?: readonly (readonly P[])[]; light?: readonly (readonly P[])[]; line?: string } = {}): P[] {
  const path = o.round === false ? [...pts] : curve(pts, true), t: Tone = typeof tone === 'string' ? { base: tone, shade: tone } : tone; line(c, path, o.line ?? INK, (o.w ?? 5) * 2, { closed: true }); fill(c, path, t.base);
  if (o.shade || o.light) inside(c, path, () => { o.shade?.forEach((s) => fill(c, s, t.shade, true)); o.light?.forEach((s) => fill(c, s, t.light ?? t.base, true)); });
  return path;
}
/** an arm or a leg through its joints. side 1 or -1 is where the shadow lies */
export function limb(c: C2, pts: readonly P[], w0: number, w1: number, tone: Tone, o: { side?: number; line?: number; bulge?: number } = {}): void {
  const path = resample(curve(pts, false, 6, 0.32), 26), L = o.line ?? 5, b = o.bulge ?? 0.12, w = (k: number) => (w0 + (w1 - w0) * k) * (1 + b * Math.sin(k * Math.PI * 2 - 0.4)), s = o.side ?? 1;
  brush(c, path, INK, (k) => w(k) + L * 2); brush(c, path, tone.base, w);
  const off = path.map((p, i) => { const q = path[Math.min(path.length - 1, i + 1)], r = path[Math.max(0, i - 1)], a = Math.atan2(q[1] - r[1], q[0] - r[0]) + Math.PI / 2; return polar(p, a, s * w(i / 25) * 0.27); }); brush(c, off, tone.shade, (k) => w(k) * 0.46);
}
/** a lock of hair or cloth: a leaf shape along its middle line, sharp at the tip */
export const lock = (pts: readonly P[], w: number, root = 0.6): P[] => { const m = resample(curve(pts), 16), l: P[] = [], r: P[] = []; m.forEach((p, i) => { const k = i / 15, a = Math.atan2(m[Math.min(15, i + 1)][1] - m[Math.max(0, i - 1)][1], m[Math.min(15, i + 1)][0] - m[Math.max(0, i - 1)][0]) + Math.PI / 2, v = (w / 2) * (k < 0.3 ? root + (1 - root) * (k / 0.3) : Math.cos(((k - 0.3) / 0.7) * Math.PI * 0.5) ** 0.8); l.push(polar(p, a, v)); r.push(polar(p, a + Math.PI, v)); }); return [...l, ...r.reverse()]; };
/** cloth in the wind: a band from its fixed end, waves running down it. Gives its middle line */
export const streamer = (from: P, angle: number, length: number, t: number, o: { waves?: number; amp?: number; speed?: number; seed?: number } = {}): P[] => { const { waves = 1.6, amp = 0.12, speed = 2.2, seed = 1 } = o, n = 14; return Array.from({ length: n + 1 }, (_, i) => { const k = i / n, d = Math.sin(k * waves * 6.283 - t * speed * 6.283 + seed) * amp * length * k ** 0.8 + (noise1(t * 1.5 + seed, 5) - 0.5) * 0.1 * length * k; const p = polar(from, angle, k * length); return polar(p, angle + Math.PI / 2, d); }); };
export function ribbon(c: C2, mid: readonly P[], w0: number, w1: number, tone: Tone, L = 5): void {
  const m = resample(curve(mid), 40); brush(c, m, INK, (k) => w0 + (w1 - w0) * k + L * 2); brush(c, m, tone.base, (k) => w0 + (w1 - w0) * k);
  // where the cloth turns away from the light it is in shadow
  for (let i = 1; i < 39; i++) { const a = Math.atan2(m[i + 1][1] - m[i - 1][1], m[i + 1][0] - m[i - 1][0]), a0 = Math.atan2(m[39][1] - m[0][1], m[39][0] - m[0][0]); if (Math.sin(a - a0) > 0.12) { const w = (w0 + ((w1 - w0) * i) / 39) / 2; fill(c, [polar(m[i - 1], a + 1.571, w), polar(m[i + 1], a + 1.571, w), polar(m[i + 1], a - 1.571, w), polar(m[i - 1], a - 1.571, w)], tone.shade); } }
  void hash1;
}
