// Drawing by hand on a 2D canvas: points, curves, brush strokes, joints. Pure; nothing here knows a style.
// The frame is 1080 x 1920, x right, y down.
import { clamp01, lerp, noise1, rng } from '../core/util';

export type P = readonly [number, number];
export type C2 = CanvasRenderingContext2D;
export const W = 1080, H = 1920;
export const TAU = Math.PI * 2;
export const deg = Math.PI / 180;

export const add = (a: P, b: P): P => [a[0] + b[0], a[1] + b[1]];
export const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]];
export const mul = (a: P, k: number): P => [a[0] * k, a[1] * k];
export const mixP = (a: P, b: P, k: number): P => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
export const dist = (a: P, b: P): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const polar = (o: P, angle: number, r: number): P => [o[0] + Math.cos(angle) * r, o[1] + Math.sin(angle) * r];
export const turn = (p: P, angle: number, o: P = [0, 0]): P => {
  const c = Math.cos(angle), s = Math.sin(angle), x = p[0] - o[0], y = p[1] - o[1];
  return [o[0] + x * c - y * s, o[1] + x * s + y * c];
};
/** the direction from a to b */
export const dirOf = (a: P, b: P): number => Math.atan2(b[1] - a[1], b[0] - a[0]);

// ------------------------------------------------------------ lists of points --

export const ellipse = (x: number, y: number, rx: number, ry = rx, rot = 0, n = 28, from = 0, to = TAU): P[] =>
  Array.from({ length: n }, (_, i) => turn([Math.cos(lerp(from, to, i / (to - from >= TAU ? n : n - 1))) * rx, Math.sin(lerp(from, to, i / (to - from >= TAU ? n : n - 1))) * ry], rot)).map((p) => [p[0] + x, p[1] + y] as P);
export const rect = (x: number, y: number, w: number, h: number): P[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
export const move = (pts: readonly P[], dx: number, dy: number, s = 1, rot = 0): P[] => pts.map((p) => add(turn(mul(p, s), rot), [dx, dy]));
export const flipX = (pts: readonly P[], x = 0): P[] => pts.map((p) => [2 * x - p[0], p[1]] as P);

/** A smooth curve through the points, as many short steps. */
export function curve(pts: readonly P[], closed = false, step = 8, tension = 0.5): P[] {
  if (pts.length < 3) return [...pts];
  const n = pts.length, at = (i: number): P => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const out: P[] = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)], k = Math.max(2, Math.min(40, Math.ceil(dist(p1, p2) / step)));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => { const m1 = (c - a) * tension, m2 = (d - b) * tension; return (2 * t3 - 3 * t2 + 1) * b + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * c + (t3 - t2) * m2; };
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}

export function lengthOf(pts: readonly P[]): number {
  let l = 0;
  for (let i = 1; i < pts.length; i++) l += dist(pts[i - 1], pts[i]);
  return l;
}
/** the same line as n points at equal distances */
export function resample(pts: readonly P[], n: number): P[] {
  if (pts.length < 2) return Array.from({ length: n }, () => pts[0] ?? [0, 0]);
  const total = lengthOf(pts), out: P[] = [];
  let i = 1, gone = 0;
  for (let k = 0; k < n; k++) {
    const want = (total * k) / (n - 1);
    while (i < pts.length - 1 && gone + dist(pts[i - 1], pts[i]) < want) { gone += dist(pts[i - 1], pts[i]); i++; }
    const d = dist(pts[i - 1], pts[i]) || 1;
    out.push(mixP(pts[i - 1], pts[i], clamp01((want - gone) / d)));
  }
  return out;
}
/** the part of a line from k0 to k1 (0 to 1 of its length) */
export function part(pts: readonly P[], k0: number, k1: number): P[] {
  const total = lengthOf(pts), a = total * clamp01(k0), b = total * clamp01(k1), out: P[] = [];
  if (b <= a || pts.length < 2) return out;
  let gone = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = dist(pts[i - 1], pts[i]), s = gone, e = gone + d;
    gone = e;
    if (e < a || s > b || !d) continue;
    if (!out.length) out.push(mixP(pts[i - 1], pts[i], clamp01((a - s) / d)));
    out.push(e <= b ? pts[i] : mixP(pts[i - 1], pts[i], (b - s) / d));
  }
  return out;
}
/** An unsteady hand: moves the points by a smooth noise. `drawing` changes the wobble from drawing to drawing. */
export const shaky = (pts: readonly P[], px: number, seed: number, wave = 60): P[] => {
  let l = 0;
  return pts.map((p, i) => { if (i) l += dist(pts[i - 1], p); return [p[0] + noise1(l / wave, seed) * px, p[1] + noise1(l / wave + 40, seed + 7) * px] as P; });
};

/** An SVG path (M L H V C S Q Z, big or small letters) as lines of points. */
export function svg(d: string, step = 8): P[][] {
  const out: P[][] = [];
  let line: P[] = [], at: P = [0, 0], start: P = [0, 0], ctrl: P | null = null;
  for (const [, cmd, rest] of d.matchAll(/([MLHVCSQZmlhvcsqz])([^MLHVCSQZmlhvcsqz]*)/g)) {
    const n = (rest.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number), rel = cmd === cmd.toLowerCase(), c = cmd.toUpperCase();
    const size = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, Z: 0 }[c]!;
    if (c === 'Z') { line.push(start); at = start; continue; }
    for (let i = 0; i < n.length; i += size) {
      const o: P = rel ? at : [0, 0], q = (j: number): P => [n[i + j] + o[0], n[i + j + 1] + o[1]];
      if (c === 'M') { if (i === 0) { if (line.length > 1) out.push(line); at = q(0); start = at; line = [at]; } else { at = q(0); line.push(at); } ctrl = null; }
      else if (c === 'L') { at = q(0); line.push(at); ctrl = null; }
      else if (c === 'H') { at = [n[i] + o[0], at[1]]; line.push(at); ctrl = null; }
      else if (c === 'V') { at = [at[0], n[i] + o[1]]; line.push(at); ctrl = null; }
      else {
        const a = at, cub = c !== 'Q';
        const c1 = c === 'C' ? q(0) : c === 'S' ? (ctrl ? sub(mul(a, 2), ctrl) : a) : q(0), c2 = c === 'C' ? q(2) : q(0), e = c === 'C' ? q(4) : q(2);
        const k = Math.max(3, Math.min(60, Math.ceil((dist(a, c1) + dist(c1, c2) + dist(c2, e)) / step)));
        for (let j = 1; j <= k; j++) {
          const t = j / k, u = 1 - t;
          line.push(cub ? [u * u * u * a[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * e[0], u * u * u * a[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * e[1]]
            : [u * u * a[0] + 2 * u * t * c1[0] + t * t * e[0], u * u * a[1] + 2 * u * t * c1[1] + t * t * e[1]]);
        }
        ctrl = c2; at = e;
      }
    }
  }
  if (line.length > 1) out.push(line);
  return out;
}

// ------------------------------------------------------------------- on canvas --

export function trace(c: C2, pts: readonly P[], closed = false): void {
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  if (closed) c.closePath();
}
/** a filled shape through the points; `round` false keeps its corners */
export function fill(c: C2, pts: readonly P[], color: string | CanvasGradient | CanvasPattern, round = false): void {
  trace(c, round ? curve(pts, true) : pts, true);
  c.fillStyle = color;
  c.fill();
}
export function line(c: C2, pts: readonly P[], color: string | CanvasGradient, width: number, o: { round?: boolean; closed?: boolean; cap?: CanvasLineCap; join?: CanvasLineJoin; dash?: number[] } = {}): void {
  trace(c, o.round ? curve(pts, o.closed) : pts, o.closed);
  c.strokeStyle = color; c.lineWidth = width; c.lineCap = o.cap ?? 'round'; c.lineJoin = o.join ?? 'round';
  if (o.dash) c.setLineDash(o.dash);
  c.stroke();
  if (o.dash) c.setLineDash([]);
}
/** A brush stroke: `width(k)` along its length, k 0 to 1. */
export function brush(c: C2, pts: readonly P[], color: string | CanvasGradient, width: (k: number) => number): void {
  if (pts.length < 2) return;
  const n = pts.length, left: P[] = [], right: P[] = [];
  for (let i = 0; i < n; i++) {
    const a = dirOf(pts[Math.max(0, i - 1)], pts[Math.min(n - 1, i + 1)]) + Math.PI / 2, w = width(i / (n - 1)) / 2;
    left.push(polar(pts[i], a, w)); right.push(polar(pts[i], a + Math.PI, w));
  }
  const cap = (at: P, r: number) => { c.beginPath(); c.arc(at[0], at[1], Math.max(0, r), 0, TAU); c.fill(); };
  trace(c, [...left, ...right.reverse()], true);
  c.fillStyle = color; c.fill();
  cap(pts[0], width(0) / 2); cap(pts[n - 1], width(1) / 2);
}
/** the usual brush: thin where it lands and leaves */
export const swell = (max: number, min = 0.25, peak = 0.45) => (k: number): number => max * (min + (1 - min) * (k < peak ? Math.sin((k / peak) * Math.PI * 0.5) : Math.cos(((k - peak) / (1 - peak)) * Math.PI * 0.5)));
/** a limb: thick at a, thin at b, bent at the joint */
export const taper = (a: number, b: number) => (k: number): number => lerp(a, b, k);

/** draw with the origin at (x, y) */
export function at(c: C2, x: number, y: number, o: { rot?: number; s?: number; sx?: number; sy?: number }, draw: () => void): void {
  c.save(); c.translate(x, y); if (o.rot) c.rotate(o.rot); c.scale((o.s ?? 1) * (o.sx ?? 1), (o.s ?? 1) * (o.sy ?? 1)); draw(); c.restore();
}
/** draw only inside a shape */
export function inside(c: C2, pts: readonly P[], draw: () => void): void {
  c.save(); trace(c, pts, true); c.clip(); draw(); c.restore();
}
/** a canvas of its own, for textures and things drawn once */
export function sheet(w: number, h: number, draw: (c: C2, w: number, h: number) => void): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = Math.ceil(w); cv.height = Math.ceil(h);
  draw(cv.getContext('2d', { willReadFrequently: false })!, w, h);
  return cv;
}

// ------------------------------------------------------------------- colour --

const bytes = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const mixC = (a: string, b: string, k: number): string => { const x = bytes(a), y = bytes(b); return `#${x.map((v, i) => Math.round(lerp(v, y[i], clamp01(k))).toString(16).padStart(2, '0')).join('')}`; };
export const alpha = (hex: string, a: number): string => `rgba(${bytes(hex).join(',')},${clamp01(a)})`;
export const down = (c: C2, y0: number, y1: number, ...stops: [number, string][]): CanvasGradient => { const g = c.createLinearGradient(0, y0, 0, y1); stops.forEach(([k, v]) => g.addColorStop(k, v)); return g; };
export const glowAt = (c: C2, x: number, y: number, r: number, ...stops: [number, string][]): CanvasGradient => { const g = c.createRadialGradient(x, y, 0, x, y, r); stops.forEach(([k, v]) => g.addColorStop(k, v)); return g; };

// ------------------------------------------------------------------- joints --

/** Where the elbow or knee is, for a limb of two bones from a that reaches for b. `bend` 1 or -1 is the side it bends to. */
export function joint(a: P, b: P, l1: number, l2: number, bend: number): { mid: P; end: P } {
  const d = Math.min(dist(a, b), (l1 + l2) * 0.999), dir = dirOf(a, b), end = polar(a, dir, d);
  const k = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d || 1))));
  return { mid: polar(a, dir + k * bend, l1), end };
}
/** a rubber hose from a to b: one bow, `sag` px to its side */
export const hose = (a: P, b: P, sag: number, n = 18): P[] => {
  const m = polar(mixP(a, b, 0.5), dirOf(a, b) + Math.PI / 2, sag * 1.33);
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * a[0] + 2 * u * t * m[0] + t * t * b[0], u * u * a[1] + 2 * u * t * m[1] + t * t * b[1]] as P; });
};

export { rng };
