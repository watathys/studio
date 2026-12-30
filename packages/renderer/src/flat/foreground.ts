// Dark things close to the lens, at the edge of the frame. They rush by when the camera moves, which is most of what
// makes a flat picture look deep. Screen pixels for a 1080 x 1920 frame; they slide faster than the people. Pure data.
import { FRAME, type FlatCam } from "./camera";
import { clamp, ellipse, hash } from "./geom";
import type { FlatSet } from "./sets";
import { blob, bar, box, oval, poly, type Shape } from "./shapes";

const leaves = (x: number, y: number, k: number, seed: number): Shape[] => Array.from({ length: 6 }, (_, i): Shape => {
  const a = -Math.PI / 2 + (i - 2.5) * 0.36 + (hash(seed, i) - 0.5) * 0.2;
  const d = (200 + hash(seed, i, 2) * 90) * k;
  return { p: ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, d * 0.86, 44 * k, 26, 0, Math.PI * 2, a), c: i % 2 ? "leaf" : "leafD" };
});

/** `side`: the edge it stands at. */
export function foregroundOf(set: FlatSet, side: 1 | -1, seed: number, words: boolean): Shape[] {
  const edge = side > 0 ? FRAME.w : 0;
  const out = (d: number) => edge + side * d; // pixels past the edge of the frame
  const kind = Math.floor(hash(seed, 5) * 5); // 3 and 4: nothing there, so it stays a surprise
  if (set.id === "stage" || set.id === "spotlight") // heads in the audience
    return [0, 1, 2, 3, 4].flatMap((i) => { const x = 60 + i * 245 + hash(seed, i) * 60; return [oval(x, 1800 + hash(seed, i, 1) * 50, 74, 84, "dark", { line: 0 }), oval(x, 1990, 150, 130, "dark", { line: 0 })]; });
  if (set.id === "idea_wall" || set.id === "scroll_wall" || set.id === "night_grid") return [];
  if (kind > 2 || set.front) return []; // there is a desk there already
  if (set.outdoor) return kind === 0
    ? [bar([[out(10), -300], [out(0), 2300]], 70, "dark"), box(out(0) - 70, 1580, 140, 60, "dark", { line: 0 })]
    : [...leaves(out(30), 2010, 1.5, seed), ...(kind === 1 ? leaves(out(60), -60, 1.2, seed + 3).map((s) => ({ ...s, p: s.p.map(([x, y]) => [x, -y - 120] as const) })) : [])];
  if (kind === 0) return leaves(out(40), 2000, 1.6, seed);
  if (kind === 1 && set.hangs === "lantern") return words ? [] : [bar([[out(-40), -300], [out(-40), 60]], 6, "dark"), blob([[-96, 110], [-70, 40], [70, 40], [96, 110], [96, 210], [70, 280], [-70, 280], [-96, 210]].map(([x, y]) => [out(-40) + x!, y!] as const), "accent", { line: 0 })];
  if (kind === 1) return words ? [] : [bar([[out(-70), -300], [out(-70), 90]], 8, "dark"), poly([[out(-70) - 60, 90], [out(-70) + 60, 90], [out(-70) + 190, 270], [out(-70) - 190, 270]], "accentD"), oval(out(-70), 272, 90, 24, "glow", { lit: true, line: 0 })]; // nothing hangs in front of words
  return [box(out(60) - 120, -300, 240, 2600, "woodD"), box(out(-70) - 14, -300, 28, 2600, "wood")]; // we look in past a door frame
}

/** Where the foreground has slid to: the camera's travel since it stood at `base`, seen from very near. It may leave the
 *  frame by its own side, but never drifts in towards the middle. */
export const foregroundSlide = (c: FlatCam, base: FlatCam, side: 1 | -1): { x: number; y: number; s: number; a: number } => ({
  x: side * Math.max(-70, side * -(c.x - base.x) * c.zoom * 1.9), y: clamp(-(c.y - base.y) * c.zoom * 1.4, -70, 70), s: Math.max(1, Math.pow(c.zoom / base.zoom, 1.3)), a: c.roll * 1.2,
});
