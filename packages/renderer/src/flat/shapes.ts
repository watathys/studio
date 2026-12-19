// What the flat styles are drawn from: a picture is a list of flat shapes, each with a colour ROLE (wall, wood, lamp)
// that a style turns into its own paint. The same desk is a lit silhouette in existential, a misregistered cel in
// mid-century and a slab of oil in impasto.
import { ellipse, limb, rect, rrect, spline, type Pt } from "./geom";

export type Role =
  | "wall" | "wall2" | "trim" | "floor" | "floor2" | "rug" | "wood" | "woodD" | "metal" | "metalD" | "dark" | "white" | "paper"
  | "accent" | "accentD" | "accent2" | "accent2D" | "accent3" | "accent3D" | "glass" | "glow" | "leaf" | "leafD" | "pot"
  | "sky" | "cloud" | "sun" | "hill" | "hill2" | "grass" | "road" | "build" | "build2" | "build3" | "board" | "boardEdge" | "cash" | "gold";

export type Color = Role | `#${string}`;

export interface Shape {
  p: readonly Pt[];
  c: Color;
  /** outline weight, times the style's normal line; 0 = no outline (default 1) */
  line?: number;
  /** the way the paint runs, degrees (impasto); default follows the edge */
  dir?: number;
  /** lit from inside: never darkened by the light of the scene */
  lit?: boolean;
}

type Opt = Omit<Shape, "p" | "c">;
export const poly = (p: readonly Pt[], c: Color, o: Opt = {}): Shape => ({ p, c, ...o });
export const box = (x: number, y: number, w: number, h: number, c: Color, o: Opt = {}): Shape => ({ p: rect(x, y, w, h), c, ...o });
export const round = (x: number, y: number, w: number, h: number, r: number, c: Color, o: Opt = {}): Shape => ({ p: rrect(x, y, w, h, r), c, ...o });
export const oval = (cx: number, cy: number, rx: number, ry: number, c: Color, o: Opt = {}): Shape => ({ p: ellipse(cx, cy, rx, ry), c, ...o });
export const blob = (p: readonly Pt[], c: Color, o: Opt = {}): Shape => ({ p: spline(p, true, 6), c, ...o });
/** a stroke of constant width, as a filled shape */
export const bar = (p: readonly Pt[], w: number, c: Color, o: Opt = {}): Shape => ({ p: limb(p, w), c, line: 0, ...o });

export const shiftShapes = (shapes: readonly Shape[], dx: number, dy: number, k = 1): Shape[] =>
  shapes.map((s) => ({ ...s, p: s.p.map(([x, y]) => [x * k + dx, y * k + dy] as const) }));
