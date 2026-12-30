// What a canvas style brings to the shared film (film.ts): its people, its paint, and its own moves. Everything else -
// plates, layers, camera, acting, transitions, signs, marks - is the same for all of them.
import type { WorldPerson } from "@lore/shared";
import type { FlatCam } from "./camera";
import type { FigureParts, FigureState } from "./figure";
import type { Ctx } from "./ink";
import type { FlatShot, Light } from "./plan";
import type { Shape } from "./shapes";
import type { Transition } from "./transitions";

/** What is being painted: styles treat a wall, a chair and a face differently. */
export type Kind = "wall" | "cloud" | "set" | "person" | "extra" | "prop" | "mark" | "deco" | "near";
export interface Job {
  kind: Kind;
  light: Light;
  seed: number;
  /** counts drawings, not frames: a new one every second frame, for lines that live */
  two: number;
  /** where a person stands, so two people never wobble alike */
  x: number;
}
export type Groups = Pick<FigureParts, "behind" | "body" | "head" | "front">;
export type Painter = (shapes: readonly Shape[], seed: number) => void;

export interface Look<S> {
  cast: Readonly<Record<string, { spec: S }>>;
  extras: readonly S[];
  /** a person as shapes */
  parts(spec: S, st: FigureState, light: Light): Groups;
  /** the clothes a video asks for, for people who are not built from a FigureSpec */
  dress?(spec: S, w: WorldPerson): S;
  color(s: Shape, kind: Kind, light: Light): string;
  shapes(ctx: Ctx, shapes: readonly Shape[], color: (s: Shape) => string, job: Job): void;
  /** the middle of the face above the feet and its radius, of 560, when not the shared figure's: marks fly round it */
  face?: { y: number; r: number };
  /** frames each drawing of a person is held: 1 is smooth, 3 is stop motion */
  hold: number;
  /** the shadow at people's feet */
  shadow: string;
  sign: { font: (px: number) => string; ink: (light: Light) => string; /** a second print under the words */ under?: (light: Light) => string };
  /** light round lamps after dark */
  glow: string | null;
  /** how ragged cut edges are in transitions, pixels */
  torn?: number;
  /** ornaments on the wall or in the sky, painted once */
  backdrop?(ctx: Ctx, shot: FlatShot, wall: string): void;
  /** things in the air behind the people, drawn every frame */
  live?(ctx: Ctx, shot: FlatShot, wall: string, t: number): void;
  /** moves a painted layer as a whole: it unfolds, sways, dances. `s` = seconds into the shot. */
  stir?(ctx: Ctx, layer: "back" | "mid", shot: FlatShot, s: number): void;
  /** one person's groups, when they cannot simply be painted one after the other */
  figure?(ctx: Ctx, g: Groups, paint: Painter, job: Job): void;
  /** over one whole picture, in screen pixels */
  over?(ctx: Ctx, shot: FlatShot, f: number, s: number, cam: FlatCam): void;
  /** the style's own transition. `n` = frames since the cut. */
  signature(ctx: CanvasRenderingContext2D, from: OffscreenCanvas, to: OffscreenCanvas, u: number, n: number, tr: Transition): void;
  /** over the finished frame */
  finish(ctx: CanvasRenderingContext2D, f: number): void;
}
