// Folk flowers and leaves, built ring by ring from the loaded brush. `g` = seconds since the flower was born: its rings
// open one after another; past GROWN it stands.
// Ported to TypeScript from code-animation-skill (kit/scenes/folk_art/flora.js), MIT, (c) 2026 krisuuu2; see
// THIRD_PARTY_NOTICES.md.
import { hash, TAU } from "../flat/geom";
import type { Ctx } from "../flat/ink";
import { dot, PAINT, petal, pop, PROFILE, type Mark, type PaintName, type Tint } from "./brush";

export const GROWN = 1.4;
const same: Tint = (c) => c;
type Brush = { ctx: Ctx; g: number; tint: Tint };

function rosette(b: Brush, n: number, r0: number, len: number, wid: number, late: number, m: Omit<Mark, "len" | "wid">, rot = 0): void {
  for (let i = 0; i < n; i++) {
    const k = pop(b.g - late - ((i * 5) % n) * 0.012, 1.6, 7.5);
    if (k <= 0) continue;
    const a = rot + (i / n) * TAU + (hash(i, n) - 0.5) * 0.07;
    petal(b.ctx, { ...m, x: Math.cos(a) * r0 * k, y: Math.sin(a) * r0 * k, a: a + (1 - k) * 0.9, len: len * k * (0.94 + 0.12 * hash(i, n + 7)), wid: wid * (0.4 + 0.6 * k), seed: i + n * 13 }, b.tint);
  }
}
const disc = (b: Brush, r: number, late: number, c: PaintName): void => dot(b.ctx, 0, 0, r * Math.max(0, pop(b.g - late)), b.tint(PAINT[c]));
const beads = (b: Brush, n: number, r: number, size: number, late: number, c: PaintName): void => {
  for (let i = 0; i < n; i++) dot(b.ctx, Math.cos((i / n) * TAU) * r, Math.sin((i / n) * TAU) * r, size * Math.max(0, pop(b.g - late - i * 0.008)), b.tint(PAINT[c]));
};

const FLOWERS = {
  rose(b: Brush, r: number) {
    disc(b, r * 0.62, 0, "wine");
    rosette(b, 11, r * 0.36, r * 0.64, r * 0.46, 0, { c1: "crim", c2: "red", profile: PROFILE.fat, vein: "wine" });
    rosette(b, 9, r * 0.2, r * 0.52, r * 0.4, 0.11, { c1: "pink", c2: "cream", profile: PROFILE.fat, inner: 0.4 }, 0.2);
    rosette(b, 8, r * 0.08, r * 0.4, r * 0.3, 0.22, { c1: "red", c2: "mari", profile: PROFILE.fat }, 0.1);
    disc(b, r * 0.2, 0.3, "mari");
    beads(b, 8, r * 0.135, r * 0.028, 0.36, "crim");
  },
  daisy(b: Brush, r: number) {
    rosette(b, 17, r * 0.2, r * 0.8, r * 0.25, 0, { c1: "cream", c2: "pink", profile: PROFILE.comma, inner: 0.5 });
    rosette(b, 17, r * 0.16, r * 0.42, r * 0.12, 0.12, { c1: "crim", profile: PROFILE.comma }, TAU / 34);
    disc(b, r * 0.27, 0.18, "mari");
    disc(b, r * 0.17, 0.24, "red");
    beads(b, 12, r * 0.22, r * 0.024, 0.28, "wine");
  },
  sun(b: Brush, r: number) {
    rosette(b, 16, r * 0.3, r * 0.7, r * 0.26, 0, { c1: "mari", c2: "red", profile: PROFILE.point, inner: 0.45 });
    rosette(b, 16, r * 0.26, r * 0.5, r * 0.2, 0.1, { c1: "red", c2: "mari", profile: PROFILE.point }, TAU / 32);
    disc(b, r * 0.37, 0.2, "wine");
    beads(b, 15, r * 0.34, r * 0.03, 0.26, "cream");
    beads(b, 8, r * 0.2, r * 0.03, 0.28, "gold");
    disc(b, r * 0.08, 0.3, "turq");
  },
  corn(b: Brush, r: number) {
    rosette(b, 10, r * 0.18, r * 0.76, r * 0.4, 0, { c1: "turq", c2: "cream", profile: PROFILE.wedge, inner: 0.22 });
    rosette(b, 9, r * 0.1, r * 0.42, r * 0.26, 0.12, { c1: "leafD", c2: "turq", profile: PROFILE.wedge }, 0.3);
    disc(b, r * 0.2, 0.22, "crim");
    beads(b, 9, r * 0.25, r * 0.04, 0.26, "pink");
    disc(b, r * 0.08, 0.3, "mari");
  },
  small(b: Brush, r: number) {
    rosette(b, 6, r * 0.12, r * 0.85, r * 0.66, 0, { c1: "pink", c2: "cream", profile: PROFILE.fat, inner: 0.4 }, 0.3);
    disc(b, r * 0.26, 0.1, "mari");
    disc(b, r * 0.1, 0.14, "crim");
  },
} as const;
export type FlowerName = keyof typeof FLOWERS;
export const FLOWER_NAMES = Object.keys(FLOWERS) as FlowerName[];

export function flower(ctx: Ctx, name: FlowerName, x: number, y: number, r: number, g = GROWN, tint: Tint = same): void {
  if (g <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  FLOWERS[name]({ ctx, g, tint }, r);
  ctx.restore();
}

/** A two-tone brush leaf with a gold vein. */
export function leaf(ctx: Ctx, x: number, y: number, a: number, len: number, bend: number, g = GROWN, tint: Tint = same): void {
  petal(ctx, { x, y, a, len: len * Math.max(0, pop(g)), wid: len * 0.36, bend, c1: "leaf", c2: "leafD", profile: PROFILE.leaf, inner: 0.5, vein: "gold", seed: Math.round(len) }, tint);
}

/** A fern: paired comma strokes on a gold rib. */
export function fern(ctx: Ctx, x: number, y: number, a: number, len: number, g = GROWN, tint: Tint = same): void {
  const k = Math.max(0, pop(g));
  if (k <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  const n = 6;
  for (let i = n; i >= 1; i--) {
    const u = i / n;
    for (const q of [-1, 1] as const) petal(ctx, { x: u * len * 0.8 * k, a: q * (1.05 - 0.35 * u), len: len * 0.4 * (1.1 - 0.6 * u) * Math.min(1.2, Math.max(0, k * 1.6 - u * 0.6)), wid: len * 0.1, bend: -q * 0.5, profile: PROFILE.comma, c1: i % 2 ? "leaf" : "turq", seed: i }, tint);
  }
  petal(ctx, { len: len * k, wid: len * 0.045, c1: "gold", profile: (u) => 1 - u * 0.8 }, tint);
  ctx.restore();
}
