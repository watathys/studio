// The loaded brush of folk painting: one mark with a wide belly and a pointed tip, a second colour laid on top, bristle
// streaks and a dark rim. Every petal and leaf is made with it.
// Ported to TypeScript from code-animation-skill (kit/scenes/folk_art/kit.js), MIT, (c) 2026 krisuuu2; see
// THIRD_PARTY_NOTICES.md.
import { mix, rgba, scale } from "../flat/color";
import { hash, lerp, TAU, type Pt } from "../flat/geom";
import type { Ctx } from "../flat/ink";

export const PAINT = {
  ink: "#0c0a12", red: "#e5391c", crim: "#b01230", pink: "#f27d9d", mari: "#f8a41c", leaf: "#4ba23c", leafD: "#1d6a3c", turq: "#1fb0a6",
  cream: "#fcecca", gold: "#dba440", wine: "#4a0c22", teal: "#0c3b40",
} as const;
export type PaintName = keyof typeof PAINT;

/** 0 to 1 with about 14 % of overshoot: how a petal opens. `x` in seconds. */
export const pop = (x: number, f = 1.75, z = 7): number => (x <= 0 ? 0 : 1 - Math.exp(-z * x) * Math.cos(TAU * f * x));

export type Profile = (u: number) => number;
/** How wide the mark is from its base (0) to its tip (1). */
export const PROFILE = {
  round: (u) => Math.pow(Math.sin(Math.PI * Math.pow(u, 0.78)), 0.72),
  fat: (u) => Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 1.25))), 0.6) * (0.35 + 0.65 * Math.min(1, u * 1.8)),
  point: (u) => Math.sin(Math.PI * Math.pow(u, 0.72)) * (1 - 0.25 * u),
  leaf: (u) => Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.62))), 1.05),
  comma: (u) => (u < 0.74 ? Math.pow(u / 0.74, 1.25) : Math.sqrt(Math.max(0, 1 - ((u - 0.74) / 0.26) ** 2))),
  wedge: (u) => 0.16 + 0.84 * Math.pow(u, 0.9),
} satisfies Record<string, Profile>;

/** A point on an axis of length `len` bent by `bend` radians, `v` across it. */
const onAxis = (len: number, bend: number, u: number, v: number): Pt => {
  const k = Math.abs(bend) < 1e-3 ? 1e-3 / len : bend / len;
  const a = k * u * len;
  return [Math.sin(a) / k - Math.sin(a) * v, (1 - Math.cos(a)) / k + Math.cos(a) * v];
};

const BLADE_STEPS = 18;
function blade(ctx: Ctx, len: number, wid: number, bend: number, profile: Profile, u0 = 0, u1 = 1): void {
  const side = (s: 1 | -1): Pt[] => Array.from({ length: BLADE_STEPS + 1 }, (_, i) => {
    const u = 0.5 - 0.5 * Math.cos((Math.PI * i) / BLADE_STEPS);
    return onAxis(len, bend, u0 + (u1 - u0) * u, (s * (profile(u) || 0) * wid) / 2);
  });
  ctx.beginPath();
  [...side(1), ...side(-1).reverse()].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

export interface Mark {
  x?: number; y?: number; /** direction */ a?: number; len: number; wid: number; bend?: number; profile?: Profile;
  c1: PaintName; /** laid on top */ c2?: PaintName; vein?: PaintName; /** how wide the second colour is */ inner?: number; seed?: number;
}
export type Tint = (hex: string) => string;
const same: Tint = (c) => c;

/** One loaded-brush mark. `tint` recolours it, for ornament that sinks into a wall. */
export function petal(ctx: Ctx, m: Mark, tint: Tint = same): void {
  const { len, wid, bend = 0, profile = PROFILE.round, seed = 1, inner = 0.64 } = m;
  if (len < 0.6) return;
  const c1 = tint(PAINT[m.c1]);
  const big = Math.min(len, wid * 2);
  ctx.save();
  ctx.translate(m.x ?? 0, m.y ?? 0);
  ctx.rotate(m.a ?? 0);
  blade(ctx, len, wid, bend, profile);
  if (big > 20) {
    const g = ctx.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0, scale(c1, 0.58)); g.addColorStop(0.5, scale(c1, 0.96)); g.addColorStop(1, mix(c1, "#ffffff", 0.12));
    ctx.fillStyle = g;
  } else ctx.fillStyle = c1;
  ctx.fill();
  if (big > 14) {
    ctx.strokeStyle = rgba(scale(c1, 0.45), 0.55);
    ctx.lineWidth = Math.min(2.2, wid * 0.05);
    ctx.stroke();
  }
  if (big > 16) bristles(ctx, len, wid, bend, profile, c1, seed, big > 60 ? 9 : 5);
  if (m.c2) { blade(ctx, len, wid * inner, bend, profile, 0.06, 0.8); ctx.fillStyle = tint(PAINT[m.c2]); ctx.fill(); }
  if (m.vein && big > 12) { blade(ctx, len, Math.max(1.6, wid * 0.07), bend, (u) => 1 - u * 0.8, 0, 0.9); ctx.fillStyle = tint(PAINT[m.vein]); ctx.fill(); }
  ctx.restore();
}

function bristles(ctx: Ctx, len: number, wid: number, bend: number, profile: Profile, c: string, seed: number, n: number): void {
  ctx.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const h = hash(seed * 31 + i, 5);
    const v = ((i + 0.5) / n) * 2 - 1 + (h - 0.5) * 0.2;
    const [u0, u1] = [0.1 + h * 0.22, 0.62 + hash(seed * 17 + i, 9) * 0.3];
    ctx.strokeStyle = rgba(i % 3 === 0 ? scale(c, 0.7) : mix(c, "#ffffff", 0.28), 0.34);
    ctx.lineWidth = wid * (0.03 + 0.05 * hash(i, seed));
    ctx.beginPath();
    for (let k = 0; k <= 5; k++) {
      const u = lerp(u0, u1, k / 5);
      const p = onAxis(len, bend, u, (v * 0.8 * (profile(u) || 0) * wid) / 2);
      if (k) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]);
    }
    ctx.stroke();
  }
}

export function dot(ctx: Ctx, x: number, y: number, r: number, c: string): void {
  if (r < 0.15) return;
  ctx.fillStyle = c;
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.93, 1, 0, TAU); ctx.fill();
}
