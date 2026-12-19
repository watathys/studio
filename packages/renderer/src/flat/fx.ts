// The little marks a cartoon puts round people: shock lines, confetti, sweat, dots of thought, dust where somebody
// lands. Plate pixels; every style draws them in its own paint. Pure data.
import { actAt, HIP_Y, type Actor, type Part } from "./act";
import { clamp, easeOut, hash, TAU } from "./geom";
import type { Role } from "./shapes";

/** One mark: a bar or a dot, `len` by `wid`, turned by `a`. */
export interface Mark { x: number; y: number; len: number; wid: number; a: number; c: Role; round: boolean; alpha: number }

const BITS: readonly Role[] = ["accent", "accent3", "accent2", "gold", "white"];
const ARRIVED: Readonly<Record<Part["entrance"], number>> = { there: 0.02, walk: 0.5, slide: 0.36, hop: 0.2, pop: 0.16, spin: 0.34 };

const burst = (cx: number, cy: number, r: number, j: number, seed: number, c: Role): Mark[] => {
  const u = clamp(j / 0.36);
  if (u <= 0 || u >= 1) return [];
  return Array.from({ length: 7 }, (_, i) => {
    const a = -Math.PI + (i / 6) * Math.PI + (hash(seed, i) - 0.5) * 0.12;
    const d = r * (1.1 + 0.75 * easeOut(u));
    return { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, len: r * 0.62 * (1 - u) + 4, wid: r * 0.13, a, c, round: false, alpha: 1 };
  });
};
const confetti = (cx: number, cy: number, r: number, j: number, seed: number): Mark[] => {
  if (j <= 0 || j > 1.5) return [];
  return Array.from({ length: 22 }, (_, i) => {
    const q = (n: number) => hash(seed, i, n);
    const a = -Math.PI / 2 + (q(1) - 0.5) * 2.3;
    const v = r * (9 + q(2) * 9);
    return { x: cx + Math.cos(a) * v * j * (1 - 0.3 * j), y: cy + Math.sin(a) * v * j + r * 15 * j * j, len: r * (0.2 + q(3) * 0.16), wid: r * 0.14 * (0.35 + 0.65 * Math.abs(Math.cos(j * 11 + i))), a: j * (6 + q(4) * 8) + i, c: BITS[i % BITS.length]!, round: i % 4 === 3, alpha: clamp((1.5 - j) * 3) };
  });
};
const dust = (x: number, y: number, h: number, j: number, seed: number): Mark[] => {
  const u = clamp(j / 0.42);
  if (u <= 0 || u >= 1) return [];
  return Array.from({ length: 8 }, (_, i) => {
    const s = i % 2 ? 1 : -1;
    const d = h * (0.1 + 0.3 * easeOut(u) * (0.5 + hash(seed, i)));
    const w = h * 0.07 * (0.5 + hash(seed, i, 2)) * (1 - u * 0.7);
    return { x: x + s * d, y: y - h * 0.05 * hash(seed, i, 3) - h * 0.05 * u, len: w, wid: w * 0.8, a: 0, c: "paper" as Role, round: true, alpha: 0.85 * (1 - u) };
  });
};

function mood(face: string, cx: number, cy: number, r: number, j: number, s: number, seed: number, side: number): Mark[] {
  switch (face) {
    case "surprised": case "shocked": return burst(cx, cy, r, j, seed, "white");
    case "excited": case "joy": case "laugh": return [...burst(cx, cy, r, j, seed, "accent3"), ...confetti(cx, cy - r, r, j, seed)];
    case "proud": case "amused": case "happy": return [0, 1, 2].flatMap((i): Mark[] => { // sparkles
      const q = ((s * 1.1 + i * 0.37 + hash(seed, i)) % 1);
      const z = r * 0.5 * Math.sin(Math.PI * q);
      const [x, y] = [cx + side * r * (1.25 + 0.35 * hash(seed, i, 1)) * (i % 2 ? -1 : 1), cy - r * (0.2 + i * 0.5)];
      return j < 0 ? [] : [0, Math.PI / 2].map((a) => ({ x, y, len: z, wid: r * 0.09, a, c: "accent3" as Role, round: false, alpha: 1 }));
    });
    case "worried": case "sheepish": return j < 0 ? [] : [0, 1].map((i) => { // sweat
      const q = (s * 1.15 + i * 0.5) % 1;
      return { x: cx - side * r * (1.02 + 0.28 * q), y: cy - r * 0.55 + r * 1.1 * q * q + i * 6, len: r * 0.34, wid: r * 0.2, a: Math.PI / 2 - side * 0.3, c: "glass" as Role, round: true, alpha: clamp((1 - q) * 4) };
    });
    case "sad": return j < 0 ? [] : [-1, 1].map((i) => { const q = (s * 0.8 + (i + 1) * 0.25) % 1; return { x: cx + i * r * 0.42, y: cy + r * 0.2 + r * 1.2 * q * q, len: r * 0.26, wid: r * 0.16, a: Math.PI / 2, c: "glass" as Role, round: true, alpha: clamp((1 - q) * 4) }; });
    case "angry": return j < 0 ? [] : [0, 1, 2, 3].map((i) => { const q = (s * 1.5 + i * 0.25) % 1; const w = r * (0.2 + 0.4 * q); return { x: cx + (i % 2 ? 1 : -1) * r * (0.8 + 0.7 * q), y: cy - r * (0.9 + 0.9 * q), len: w, wid: w * 0.85, a: 0, c: "paper" as Role, round: true, alpha: 0.9 * (1 - q) }; });
    case "thinking": case "skeptical": case "deadpan": return [0, 1, 2].flatMap((i): Mark[] => {
      const on = ((s % 1.5) - 0.15 - i * 0.26);
      const z = r * 0.24 * (on < 0 ? 0 : Math.min(1, on * 9) * (1 + 0.5 * Math.exp(-on * 9)));
      return j < 0 || z <= 0 ? [] : [{ x: cx + side * r * (1.05 + i * 0.42), y: cy - r * (1.05 + i * 0.16), len: z, wid: z, a: 0, c: "white", round: true, alpha: 1 }];
    });
    default: return [];
  }
}

/** In a peaceful film nothing bursts: big feelings get a few slow sparkles, shocks none at all. */
const QUIETER: Readonly<Record<string, string>> = { excited: "happy", joy: "happy", laugh: "happy", surprised: "neutral", shocked: "neutral" };

const GLAD = new Set(["happy", "proud", "amused"]);
/** Slow sparkles over somebody's head, clear of their face and of whoever stands next to them. */
const twinkle = (cx: number, cy: number, r: number, j: number, s: number, seed: number): Mark[] => (j < 0 ? [] : [0, 1, 2].flatMap((i): Mark[] => {
  const q = (s * 0.5 + i / 3 + hash(seed, i)) % 1;
  const [x, y] = [cx + r * ((i - 1) * 0.95 + 0.3 * (hash(seed, i, 1) - 0.5)), cy - r * (2.15 + 0.35 * hash(seed, i, 2) - (i === 1 ? 0 : 0.3))];
  return [0, Math.PI / 2].map((a) => ({ x, y, len: r * 0.42 * Math.sin(Math.PI * q), wid: r * 0.085, a, c: "accent3" as Role, round: false, alpha: 1 }));
}));

/** Every mark round one person at `s` seconds into the shot. */
export function marksFor(p: Part, x: number, y: number, s: number, a: Actor = actAt(p, s), face: { y: number; r: number } = { y: 505, r: 70 }): Mark[] {
  const k = p.h / 560;
  const side = a.facing === -1 ? -1 : 1;
  const up = -(face.y + HIP_Y); // hips to the middle of the head
  const [cx, cy] = [x + a.dx - side * k * Math.sin(a.g.lean) * up, y + a.dy + k * a.sy * (HIP_Y + a.g.crouch + Math.cos(a.g.lean) * up)];
  const hit = s - p.delay - ARRIVED[p.entrance];
  const quiet = QUIETER[p.face] ?? p.face;
  if (p.calm) return GLAD.has(quiet) ? (p.wordsAbove ? [] : twinkle(cx, cy, face.r * k, hit, s, p.seed)) : mood(quiet, cx, cy, face.r * k, hit, s * 0.6, p.seed, side);
  const landed = p.entrance === "hop" || p.entrance === "slide" || p.entrance === "pop" || p.entrance === "spin" ? dust(x + a.dx, y, p.h, hit, p.seed) : [];
  const hops = p.beats.filter((b) => b.do === "hop").flatMap((b) => dust(x + a.dx, y, p.h, s - b.at - 0.34, p.seed + 9));
  return [...landed, ...hops, ...mood(p.face, cx, cy, face.r * k, hit, s, p.seed, side)];
}
/** The outline of a mark. */
export const markAngle = (m: Mark): number => m.a % TAU;
