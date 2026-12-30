// The pieces of a solid, and how they go from one moment to the next. Pure numbers: what draws them is solids.ts.
import type { AdPart } from "@lore/shared";
import { clamp, gradient, mix, mixGradient, type Gradient } from "./motion";

type Vec = [number, number, number];
export type DrawnPart = Omit<AdPart, "at" | "size" | "turn" | "round" | "color"> & { at: Vec; size: Vec; turn: Vec; round: number; fill: Gradient; /** 0 when it is not there yet or no more, 1 when it is. */ there: number };

export const asDrawn = (parts: readonly AdPart[]): DrawnPart[] => parts.map(({ color, turn, round, ...rest }) => ({ ...rest, turn: turn ?? [0, 0, 0], round: round ?? 0, fill: gradient(color), there: 1 }));

const mixVec = (a: Vec, b: Vec, p: number): Vec => [mix(a[0], b[0], p), mix(a[1], b[1], p), mix(a[2], b[2], p)];
/** Two pieces that can turn into each other. */
const alike = (a: DrawnPart, b: AdPart) => a.id === b.id && a.shape === b.shape && a.d === b.d && a.sides === b.sides && a.finish === b.finish;

/** `now` on its way to `next`. What is in both moves, what is new grows, what is gone shrinks. */
export function blendParts(now: readonly DrawnPart[], next: readonly AdPart[], p: number): DrawnPart[] {
  const q = clamp(p);
  const target = asDrawn(next);
  const stays = target.map((to, i): DrawnPart => {
    const from = now.find((n) => alike(n, next[i]!));
    if (!from) return { ...to, there: q };
    return { ...to, at: mixVec(from.at, to.at, p), size: mixVec(from.size, to.size, p).map((n) => Math.max(0.5, n)) as Vec, turn: mixVec(from.turn, to.turn, p), round: mix(from.round, to.round, q), part: from.part === undefined && to.part === undefined ? undefined : mix(from.part ?? 1, to.part ?? 1, q), fill: mixGradient(from.fill, to.fill, q), there: mix(from.there, 1, q) };
  });
  // Gone well before what is new is there, so that two things are never in each other.
  const goes = now.filter((n) => !next.some((b) => alike(n, b))).map((n) => ({ ...n, there: n.there * (1 - clamp(p * 1.8)) }));
  return [...stays, ...goes].filter((n) => n.there > 0.004);
}

/** How far a solid sticks out towards the viewer: what lies on it lies there. */
export const frontOf = (parts: readonly AdPart[]): number => Math.max(...parts.map((p) => p.at[2] + p.size[2] / 2)) + 1;
