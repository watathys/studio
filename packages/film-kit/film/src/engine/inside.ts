// Nobody stands in the middle of a table. People are flat cards and furniture is solid, so the numbers can tell: when a body
// stands between the front and the back edge of a table, a desk or a counter, the picture shows a person growing out of its top.

export interface Solid { x0: number; x1: number; y1: number; z0: number; z1: number; round?: boolean }
export interface Body { x: number; z: number; /** half the width of the chest */ half: number; /** which way the card looks, radians */ turn: number; low: number; crown: number }

/** Lower than this it is a seat, a step, a bed or a rug: people sit and stand in those. */
const LOWEST_TOP = 0.55;
const SIZE = { x: [0.4, 4], z: [0.25, 2.5] } as const;
/** Touching an edge is fine. */
const SLACK = 0.03;
const ACROSS = [-1, -0.5, 0, 0.5, 1];

/** Could this be a table, a desk, a counter or a cabinet? Walls, poles and whole buildings are not. */
export const isFurniture = (s: Solid): boolean =>
  s.y1 >= LOWEST_TOP && s.x1 - s.x0 >= SIZE.x[0] && s.x1 - s.x0 <= SIZE.x[1] && s.z1 - s.z0 >= SIZE.z[0] && s.z1 - s.z0 <= SIZE.z[1];

const covers = (s: Solid, x: number, z: number): boolean => {
  if (!s.round) return x > s.x0 + SLACK && x < s.x1 - SLACK && z > s.z0 + SLACK && z < s.z1 - SLACK;
  return Math.hypot((x - (s.x0 + s.x1) / 2) / ((s.x1 - s.x0) / 2 - SLACK), (z - (s.z0 + s.z1) / 2) / ((s.z1 - s.z0) / 2 - SLACK)) < 1;
};

/** The piece of furniture this body stands in the middle of. */
export function insideOf(b: Body, solids: readonly Solid[]): Solid | undefined {
  return solids.find((s) => {
    if (!isFurniture(s) || s.y1 < b.low + 0.1 || s.y1 > b.crown - 0.1) return false;
    return ACROSS.filter((k) => covers(s, b.x + k * b.half * Math.cos(b.turn), b.z - k * b.half * Math.sin(b.turn))).length >= 2;
  });
}
