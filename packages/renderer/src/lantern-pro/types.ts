import type * as THREE from "three";
import type { Shot } from "@lore/shared";
import type { Frame } from "../engine/moves";

export type V3 = [number, number, number];
export type V2 = [number, number];
export type LightId = "day" | "golden" | "dusk" | "night";
export const LIGHT_IDS: LightId[] = ["day", "golden", "dusk", "night"];

/** What a built set exposes to the world: a root group, its key light, and an optional per-frame animation. */
export interface SetInstance {
  root: THREE.Group;
  sun?: THREE.DirectionalLight;
  update?: (t: number) => void;
  /** Panes the pack may write sign/label text onto (self-lit boards). */
  [k: string]: unknown;
}

/** A rectangle on the floor, in set coordinates (metres): x from..to, z from..to. */
export interface Rect {
  x: [number, number];
  z: [number, number];
}

/** A wall board (calendar, plaque, screen, menu) people must not stand in front of. Faces +z. */
export interface WallBoard {
  x: [number, number];
  /** z of the wall plane the board hangs on */
  z: number;
}

/** A flat surface props can rest on (counter top, desk, kotatsu). */
export interface Surface extends Rect {
  y: number;
}

/**
 * One place the engine can draw: the data half of the adapter between a kit's imperative set class
 * (new Washitsu(), new Street("ginza") ...) and the ShotList vocabulary. It imports nothing from three.js, so
 * the planner, the validator, the timeline and the hit map can use it in Node. The builder half lives in
 * `set-builders.ts` and is only loaded where something is actually drawn.
 */
export interface SetSpec {
  id: string;
  /** The one line Claude reads. Mention the native light, what is in it and where people can stand. */
  description: string;
  /** Interior sets get short fog and tighter cameras. */
  indoor: boolean;
  /** The time of day the kit built the set for. */
  native: LightId;
  /** Lights this set was authored to be relit to (a dedicated relight function exists). Others use the generic relight. */
  relights: LightId[];
  /** Where people can stand. Cast outside it are pulled back inside. */
  stage: Rect;
  /** Default look-at point (set coordinates) when a shot has no cast and no props. */
  home: V3;
  /** Camera limits: z of the camera can't exceed this (the room's front wall), x is limited to +-xMax. */
  camZMax: number;
  camXMax: number;
  /** Farthest the camera may sit from its target. */
  maxDist: number;
  /** Largest camera yaw (deg) before the shot would look at the back of the set. */
  yawMax: number;
  /** Camera never goes below this height. */
  minHeight?: number;
  boards?: WallBoard[];
  surfaces?: Surface[];
  /** Where a `sign` text card is hung (set coordinates; faces +z). */
  signAt: V3;
  /** Backdrop colour behind the world (visible through gaps and sky). */
  background?: string;
}

export interface CharacterDef {
  id: string;
  description: string;
  look: import("../engine/puppet").Look;
}

/** A pose id: a held gesture plus an optional stance tweak. */
export interface PoseDef {
  id: string;
  description: string;
  gesture: import("../engine/perform").GestName;
  /** which arm gestures use when the gesture is one-sided (-1 screen left, 1 screen right) */
  side?: -1 | 1;
  /** gesture amplitude 0..1.2 */
  amp?: number;
  /** head turn bias (-1..1) toward screen left/right: whom they look at */
  energy?: number;
}

export interface FaceDef {
  id: string;
  description: string;
  expr: import("../engine/puppet").ExprName;
}

/** The data half of a prop; `prop-builders.ts` holds the 3D object / hand drawing. */
export interface PropSpec {
  id: string;
  description: string;
  /** `world` props are 3D objects placed by `props: [{id, at}]`; `held` props are 2D cards in a puppet's hand (`holds`). */
  kind: "world" | "held" | "both";
  /** Approximate size (m) for hit boxes: width, height, depth. */
  size: V3;
}

/** Builders for the 3D object and the hand drawing (loaded only where something is drawn). */
export interface PropBuilder {
  /** Build the 3D object (origin on the ground / surface, front facing +z). */
  make?: () => THREE.Object3D;
  /** Draw the 2D version into the puppet's hand: Arm.prop signature. */
  hold?: {
    sh: number;
    el: number;
    hand: "ball" | "open" | "point" | "fist";
    draw: (g: CanvasRenderingContext2D, x: number, y: number, ang: number) => void;
  };
}

/** A set of background people (toon cards) with stable ids. */
export interface CrowdSpot {
  /** offset in the crowd's anchor frame (metres) */
  x: number;
  z: number;
  seed: number;
  /** stroll = walks slowly along the set's z; stand = stands still (no walking through each other) */
  mode: "stand" | "stroll";
}
export interface CrowdDef {
  id: string;
  description: string;
  /** which set ids the crowd fits (empty = any); only used for documentation, the layout adapts to the set stage */
  kind: "street" | "shop" | "office" | "ward" | "home" | "factory";
  /** how many people at density 1 */
  count: number;
  outfits: "shoppers" | "commuters" | "office" | "ward" | "family" | "tourists" | "workers";
  mode: "stand" | "stroll";
}

/** One resolved cast member (after clamping into the stage and clearing boards). */
export interface ResolvedCast {
  /** catalog character id, used as the hit-map name */
  char: string;
  /** index in the shot's cast (stable key) */
  slot: number;
  pose: PoseDef;
  face: FaceDef;
  holds?: PropSpec;
  at: V3;
  look: import("../engine/puppet").Look;
  action?: string;
}

export interface ResolvedProp {
  id: string;
  def: PropSpec;
  at: V3;
}

export interface CrowdPerson {
  key: string;
  x: number;
  z: number;
  seed: number;
  mode: "stand" | "stroll";
  mirror: boolean;
  phase: number;
}

/** What a camera is doing in a shot: frames in SET coordinates plus the focus point for the lens. */
export interface CameraRig {
  a: Frame;
  b: Frame;
  /** point (set coordinates) the lens focuses on */
  focus: V3;
  /** depth of field strength (engine "dof") */
  dof: number;
  /** progress ease keep (0 = full smoothstep, 1 = linear) */
  keep: number;
}

/** Everything a set component needs to draw one frame of one shot. */
export interface SetComponentProps {
  light: LightId;
  cast: ResolvedCast[];
  crowd: CrowdPerson[];
  props: ResolvedProp[];
  camera: CameraRig;
  /** seconds since the shot started, plus the shot's own start (acting clock) */
  t: number;
  /** progress through the shot, 0..1, on real time */
  u: number;
  /** the shot being drawn (text cards, ids for the hit map) */
  shot: Shot;
}
