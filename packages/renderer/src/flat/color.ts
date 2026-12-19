// Colour maths shared by the flat styles, on hex strings.
import type { Color, Role } from "./shapes";

type Rgb = [number, number, number];
export type Palette = Readonly<Record<Role, string>>;

export const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const hex = (c: readonly number[]): string => `#${c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;

export const mix = (a: string, b: string, k: number): string => {
  const [p, q] = [rgb(a), rgb(b)];
  return hex(p.map((v, i) => v + (q[i]! - v) * k));
};
export const scale = (a: string, k: number): string => hex(rgb(a).map((v) => v * k));
export const rgba = (a: string, alpha: number): string => `rgba(${rgb(a).join(",")},${alpha})`;

/** A role or a plain hex, as a hex. */
export const paint = (pal: Palette, c: Color): string => (c.startsWith("#") ? c : pal[c as Role]);

/** The light of the scene: everything leans towards `tint` by `k`, then dims by `dim`. */
export interface Tone { tint: string; k: number; dim: number }
export const tone = (c: string, t: Tone, amount = 1): string => scale(mix(c, t.tint, t.k * amount), 1 - (1 - t.dim) * amount);
