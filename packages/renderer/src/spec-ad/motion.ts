// How things move in a spec ad: springs and colours. Pure numbers, so it can be checked without drawing.
import type { AdLook, AdPaint } from "@lore/shared";

type Spring = { /** How fast. */ omega: number; /** 1 lands dead, less overshoots. */ zeta: number };
export const SPRINGS: Record<AdLook["feel"] | "camera", Spring> = {
  smooth: { omega: 9, zeta: 0.96 },
  snappy: { omega: 13, zeta: 0.88 },
  camera: { omega: 6, zeta: 1 },
};

/** Where a spring is `t` seconds after it was let go: 0 at the start, 1 when it has landed. */
export function spring(t: number, { omega, zeta }: Spring): number {
  if (t <= 0) return 0;
  const decay = Math.exp(-zeta * omega * t);
  if (zeta >= 1) return 1 - decay * (1 + omega * t);
  const wd = omega * Math.sqrt(1 - zeta * zeta);
  return 1 - decay * (Math.cos(wd * t) + ((zeta * omega) / wd) * Math.sin(wd * t));
}

/**
 * One move: a swing that does most of it, and a glide for the rest that lasts until the next move. Where a spring alone
 * lands and waits, this never stands still. `seconds` is how long until the next one, `glide` how much is left for it.
 */
export function flow(t: number, seconds: number, s: Spring, glide: number): number {
  const u = clamp(t / Math.max(0.05, seconds));
  return (1 - glide) * spring(t, s) + glide * (0.45 * u + 0.55 * (1 - (1 - u) ** 2));
}
/** `value`, but never more than `most` either way, without a corner. */
export const soft = (value: number, most: number): number => most * Math.tanh(value / most);

export const clamp = (n: number, min = 0, max = 1): number => Math.min(max, Math.max(min, n));
export const mix = (a: number, b: number, p: number): number => a + (b - a) * p;
/** From 0 to 1 between two times, soft at both ends. */
export const ease = (t: number, from: number, to: number): number => {
  const p = clamp((t - from) / Math.max(1e-4, to - from));
  return p * p * (3 - 2 * p);
};
/** From 0 to 1 between two times, fast first. */
export const easeOut = (t: number, from: number, to: number): number => 1 - (1 - clamp((t - from) / Math.max(1e-4, to - from))) ** 3;

// ---------------------------------------------------------------- colours --

/** Lightness, a and b (OKLab), and how solid it is. */
type Lab = readonly [number, number, number, number];
const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

function lab(hex: string): Lab {
  const [r, g, b] = [1, 3, 5].map((i) => toLinear(parseInt(hex.slice(i, i + 2), 16) / 255)) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s, hex.length === 9 ? parseInt(hex.slice(7), 16) / 255 : 1];
}

function rgba([L, a, b, alpha]: Lab): string {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const out = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return `rgba(${out.map((c) => Math.round(clamp(toGamma(clamp(c))) * 255)).join(",")},${Math.round(clamp(alpha) * 1000) / 1000})`;
}

/** One colour on its way to another, through colours that stay as bright as they are. */
export const mixColor = (a: string, b: string, p: number): string => {
  const [from, to] = [lab(a), lab(b)];
  const q = clamp(p);
  return rgba([0, 1, 2, 3].map((i) => mix(from[i]!, to[i]!, q)) as unknown as Lab);
};

export type Gradient = { from: Lab; to: Lab; angle: number };
export const gradient = (paint: AdPaint): Gradient => (typeof paint === "string" ? { from: lab(paint), to: lab(paint), angle: 180 } : { from: lab(paint.from), to: lab(paint.to), angle: paint.angle });
const mixLab = (a: Lab, b: Lab, p: number): Lab => [0, 1, 2, 3].map((i) => mix(a[i]!, b[i]!, p)) as unknown as Lab;
export const mixGradient = (a: Gradient, b: Gradient, p: number): Gradient => ({ from: mixLab(a.from, b.from, clamp(p)), to: mixLab(a.to, b.to, clamp(p)), angle: mix(a.angle, b.angle, clamp(p)) });
const isFlat = ({ from, to }: Gradient) => from.every((n, i) => Math.abs(n - to[i]!) < 0.002);
export const css = (g: Gradient): string => (isFlat(g) ? rgba(g.from) : `linear-gradient(${g.angle}deg, ${rgba(g.from)}, ${rgba(g.to)})`);
/** The colour `p` of the way along a gradient. */
export const along = (g: Gradient, p: number): string => rgba(mixLab(g.from, g.to, p));
export const withAlpha = (hex: string, a: number): string => { const [L, x, y] = lab(hex); return rgba([L, x, y, a]); };
/** How light a colour looks (0 to 1), how strong it is, and which colour it is (degrees). */
export const lookOf = (hex: string): { light: number; strength: number; hue: number } => { const [L, a, b] = lab(hex); return { light: L, strength: Math.hypot(a, b), hue: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 }; };
