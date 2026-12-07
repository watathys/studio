import type { ComponentType, CSSProperties, ReactNode } from "react";
import type { CatalogEntry, Shot, StyleKind } from "@lore/shared";

/**
 * What you build a style from. Each thing has an id (what the planner writes in a ShotList), a one-line description
 * (what the planner reads to choose it) and a React component that draws it.
 *
 * The frame is 1080 x 1920 (9:16, 30 fps). Components read `useCurrentFrame()` from remotion for animation: inside a
 * shot, frame 0 is the shot's first frame (the SDK wraps every shot in a <Sequence>).
 */

/** How the light of a shot looks. `id` is a catalog id; the grade is laid over the whole frame after everything is drawn. */
export interface LightGrade {
  id: string;
  /** A CSS `filter` for the whole picture, e.g. "saturate(1.1) contrast(1.05)". */
  filter?: string;
  /** A colour wash over the picture. */
  tint?: { color: string; opacity: number; blend?: CSSProperties["mixBlendMode"] };
  /** 0..1: how dark the corners get. */
  vignette?: number;
}

/** What every component is told about the shot it is drawn in. */
export interface ShotContext {
  shot: Shot;
  light: LightGrade;
  /** Frame inside the shot (0 = its first frame). Same as useCurrentFrame() inside a shot. */
  frame: number;
  /** Length of the shot in frames. */
  durationInFrames: number;
}

/** A set fills the whole frame, edge to edge: the camera pushes and pans over it, so keep detail past the edges. */
export interface SetProps extends ShotContext {
  width: number;
  height: number;
}

/** A character is drawn in a box standing on the ground: feet on the bottom edge, centred horizontally. */
export interface CharacterProps extends ShotContext {
  pose: string;
  face: string;
  /** The prop this character holds, already drawn by its component. Put it where the hand is. Undefined when they hold nothing. */
  held?: ReactNode;
  /** What the planner said they are doing. Free text; most styles ignore it. */
  action?: string;
  /** Position in the shot's cast: 0 is the main character. */
  slot: number;
  width: number;
  height: number;
}

/** A prop is drawn in a box standing on the ground (world props) or at a character's hand (held props). */
export interface PropProps extends ShotContext {
  width: number;
  height: number;
}

/** Background people. Fills the whole frame behind the cast; keep them small, neutral and walking at a normal pace. */
export interface CrowdProps extends ShotContext {
  width: number;
  height: number;
}

export interface SetDef {
  id: string;
  description: string;
  Component: ComponentType<SetProps>;
  /** Drawn in FRONT of the cast and props: a counter, a plant, a doorframe. Gives the frame depth. */
  Foreground?: ComponentType<SetProps>;
}

export interface CharacterDef {
  id: string;
  description: string;
  Component: ComponentType<CharacterProps>;
  /** Box size in pixels at the middle of the stage. Default 460 x 760. */
  size?: [width: number, height: number];
}

export interface PropDef {
  id: string;
  description: string;
  /** `world` stands on the ground, `held` goes in a hand, `both` can do either. Default `world`. */
  kind?: "world" | "held" | "both";
  Component: ComponentType<PropProps>;
  /** Box size in pixels at the middle of the stage. Default 240 x 240 (held props: 140 x 140). */
  size?: [width: number, height: number];
}

export interface CrowdDef {
  id: string;
  description: string;
  Component: ComponentType<CrowdProps>;
}

/** A light: the description and the grade laid over the frame. Leave `grade` out for a plain light. */
export interface LightDef {
  id: string;
  description: string;
  grade?: Omit<LightGrade, "id">;
}

/** How a camera move changes over a shot. `t` runs 0 to 1. All offsets are small fractions. */
export interface CameraOffset {
  /** Extra zoom: 0.1 = 10% bigger than the framing's own size. */
  zoom: number;
  /** Sideways shift as a fraction of the frame width (positive = picture slides right). */
  panX: number;
  /** Vertical shift as a fraction of the frame height. */
  panY: number;
  /** Roll in degrees. */
  roll: number;
}

export interface CameraMoveDef {
  id: string;
  description: string;
  /** `side` is 1 or -1 and alternates from shot to shot, so cuts change angle. `intensity` is 0..1 from the ShotList. */
  move: (input: { t: number; intensity: number; side: 1 | -1 }) => CameraOffset;
}

export interface StyleDefinition {
  /** lowercase letters, digits and dashes. Must match `slug` in lore-style.json. */
  slug: string;
  kind: StyleKind;
  /** Rules for the planner, in Markdown: how this style is cast, staged and lit. Short and specific. */
  guideMd: string;
  /** Paths (relative to your repo) of 3-6 finished frames from this style. The planner and QA compare against them. */
  referenceFrames?: string[];
  sets: SetDef[];
  characters: CharacterDef[];
  props?: PropDef[];
  crowds?: CrowdDef[];
  /** Leave out to use the SDK's defaults (see DEFAULT_POSES). Your characters must be able to draw every id listed. */
  poses?: CatalogEntry[];
  faces?: CatalogEntry[];
  lights?: LightDef[];
  cameraMoves?: CameraMoveDef[];
}
