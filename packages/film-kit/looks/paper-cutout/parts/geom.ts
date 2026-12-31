// 2D geometry and easing for the flat styles (existential, mid-century, impasto): plain point lists, pure functions.
// The spline, rounded box, polyline and hash helpers are ported from Lemo-Opuscar's mid-century demo engine (toon.js),
// MIT, (c) 2026 SecondFirst Pty Ltd, trading as LemoLab; see THIRD_PARTY_NOTICES.md at the top of the repository.

export type Pt = readonly [number, number];

export const TAU = Math.PI * 2;
export const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
export const seg = (t: number, a: number, b: number): number => clamp((t - a) / (b - a));
export const easeInOut = (u: number): number => 0.5 - 0.5 * Math.cos(Math.PI * clamp(u));
export const easeOut = (u: number): number => 1 - Math.pow(1 - clamp(u), 3);

/** 0..1, the same for the same numbers. */
export const hash = (x: number, y = 0, z = 0): number => {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
};
export const hashStr = (s: string): number => {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 100003;
  return h;
};
/** A seeded random stream. */
export const rng = (seed: number): (() => number) => {
  let s = seed | 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** A smooth curve through points (Catmull-Rom), as a finer point list. */
export function spline(pts: readonly Pt[], closed = true, n = 8): Pt[] {
  const N = pts.length;
  const get = (i: number): Pt => (closed ? pts[(i + N) % N]! : pts[clamp(i, 0, N - 1)]!);
  const at = (a: number, b: number, c: number, d: number, t: number) =>
    0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
  const out: Pt[] = [];
  for (let i = 0; i < (closed ? N : N - 1); i++) {
    const [p0, p1, p2, p3] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    for (let k = 0; k < n; k++) out.push([at(p0[0], p1[0], p2[0], p3[0], k / n), at(p0[1], p1[1], p2[1], p3[1], k / n)]);
  }
  if (!closed) out.push(pts[N - 1]!);
  return out;
}

export function ellipse(cx: number, cy: number, rx: number, ry: number, n = 36, a0 = 0, a1 = TAU, rot = 0): Pt[] {
  const whole = Math.abs(a1 - a0 - TAU) < 1e-6;
  const [c, s] = [Math.cos(rot), Math.sin(rot)];
  return Array.from({ length: whole ? n : n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    return [cx + x * c - y * s, cy + x * s + y * c] as const;
  });
}

export const rect = (x: number, y: number, w: number, h: number): Pt[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];

export function rrect(x: number, y: number, w: number, h: number, r: number, n = 5): Pt[] {
  const q = Math.min(r, w / 2, h / 2);
  const corners = [[x + w - q, y + q, -0.5], [x + w - q, y + h - q, 0], [x + q, y + h - q, 0.5], [x + q, y + q, 1]] as const;
  return corners.flatMap(([cx, cy, a]) => Array.from({ length: n + 1 }, (_, i) => {
    const t = (a + (0.5 * i) / n) * Math.PI;
    return [cx + Math.cos(t) * q, cy + Math.sin(t) * q] as const;
  }));
}

/** Scale, turn, then move. */
export const xform = (pts: readonly Pt[], ox: number, oy: number, a = 0, sx = 1, sy = sx): Pt[] => {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return pts.map(([x, y]) => [ox + c * x * sx - s * y * sy, oy + s * x * sx + c * y * sy] as const);
};
export const move = (pts: readonly Pt[], dx: number, dy: number): Pt[] => pts.map(([x, y]) => [x + dx, y + dy] as const);

export interface Bounds { x0: number; y0: number; x1: number; y1: number }
export function bounds(pts: readonly Pt[]): Bounds {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return { x0, y0, x1, y1 };
}

/** Where two segments cross, if they do. */
function crossing(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null {
  const [rx, ry, sx, sy] = [b[0] - a[0], b[1] - a[1], d[0] - c[0], d[1] - c[1]];
  const det = rx * sy - ry * sx;
  if (Math.abs(det) < 1e-9) return null;
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / det;
  const u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / det;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + rx * t, a[1] + ry * t] : null;
}
/** The same line without the little loop that the inside of a sharp bend ties itself into. */
function unlooped(line: readonly Pt[]): Pt[] {
  for (let i = 0; i < line.length - 3; i++) for (let j = line.length - 2; j > i + 1; j--) {
    const at = crossing(line[i]!, line[i + 1]!, line[j]!, line[j + 1]!);
    if (at) return [...line.slice(0, i + 1), at, ...line.slice(j + 1)];
  }
  return [...line];
}

/** A limb: a constant-width ribbon with round ends along a bent line, as a closed outline. */
export function limb(pts: readonly Pt[], w0: number, w1 = w0, bend = 6): Pt[] {
  const line = pts.length > 2 ? spline(pts, false, bend) : [...pts];
  const left: Pt[] = [];
  const right: Pt[] = [];
  const last = line.length - 1;
  line.forEach((p, i) => {
    const a = line[Math.max(0, i - 1)]!;
    const b = line[Math.min(last, i + 1)]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / l;
    const ny = (b[0] - a[0]) / l;
    const r = lerp(w0, w1, i / last) / 2;
    left.push([p[0] + nx * r, p[1] + ny * r]);
    right.push([p[0] - nx * r, p[1] - ny * r]);
  });
  const cap = (at: Pt, from: Pt, r: number): Pt[] => {
    const a = Math.atan2(from[1] - at[1], from[0] - at[0]);
    return [1, 2, 3, 4].map((k) => [at[0] + Math.cos(a - (k * Math.PI) / 5) * r, at[1] + Math.sin(a - (k * Math.PI) / 5) * r] as const);
  };
  return [...unlooped(left), ...cap(line[last]!, left[last]!, w1 / 2), ...unlooped(right).reverse(), ...cap(line[0]!, right[0]!, w0 / 2)];
}

/** 1 at 0, dying away past 0 and back: what is left of a move that lands with a little overshoot in about `dur` seconds. */
export const land = (s: number, dur: number): number => (s <= 0 ? 1 : Math.exp((-5 * s) / dur) * Math.cos((4.4 * s) / dur));
/** 0 to 1 with a bounce past 1: how a pose or a word arrives. */
export const springIn = (s: number, dur = 0.34): number => (s <= 0 ? 0 : 1 - Math.exp((-5.2 * s) / dur) * Math.cos((7.5 * s) / dur));

/** Smooth 2D noise, 0..1. */
export const noise = (seed: number) => (x: number, y = 0): number => {
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - ix, y - iy].map((q) => q * q * (3 - 2 * q)) as [number, number];
  const g = (a: number, b: number) => hash(a, b, seed);
  return (g(ix, iy) * (1 - u) + g(ix + 1, iy) * u) * (1 - v) + (g(ix, iy + 1) * (1 - u) + g(ix + 1, iy + 1) * u) * v;
};
/** An outline that a hand cut: long edges bow and wander a little. `amp` in pixels. */
export function wobble(p: readonly Pt[], amp: number, seed: number): Pt[] {
  const n = noise(seed * 7 + 3);
  return p.flatMap(([x, y], i) => {
    const [x1, y1] = p[(i + 1) % p.length]!;
    const steps = Math.max(1, Math.round(Math.hypot(x1 - x, y1 - y) / 34));
    return Array.from({ length: steps }, (_, k) => {
      const [px, py] = [x + ((x1 - x) * k) / steps, y + ((y1 - y) * k) / steps];
      return [px + (n(px / 46, py / 46) - 0.5) * amp * 2, py + (n(px / 46 + 40, py / 46) - 0.5) * amp * 2] as const;
    });
  });
}
