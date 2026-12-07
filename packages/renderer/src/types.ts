import type { ComponentType } from "react";
import type { CompositionProps, HookLetter, ShotList, StylePack } from "@lore/shared";

/** A camera in world coordinates: where it is, what it looks at, vertical fov in degrees, roll in radians. */
export interface CameraState {
  pos: [number, number, number];
  look: [number, number, number];
  fov: number;
  roll: number;
}

/**
 * A named thing the revision flow can point at (a character, a hero prop), as the world-space corners of a proxy box.
 * hitmap.ts projects these with the frame's camera; packs only have to say where things are.
 */
export interface ProxyObject {
  /** unique within the frame, e.g. "narrator_guy#0" */
  id: string;
  /** the catalog id (character id or prop id) */
  name: string;
  kind: "character" | "prop";
  /** index in the shot's cast for characters */
  slot?: number;
  points: [number, number, number][];
}

/** Everything hitmap.ts needs to know about one rendered frame. */
export interface FrameView {
  frame: number;
  shotId: string;
  shotIndex: number;
  camera: CameraState;
  objects: ProxyObject[];
  /** on-screen text of the shot (titles and labels are drawn by StoryShort; signs live in the scene) */
  text: { kind: "title" | "label" | "sign"; words: string }[];
}

/** A pack's plan for one (ShotList, hook): total length, and a pure per-frame view of the scene. */
export interface ScenePlan {
  fps: number;
  totalFrames: number;
  viewAt(frame: number): FrameView;
  /** Draws this plan inside a ThreeCanvas: the current Remotion frame decides what is on screen. */
  Scene: ComponentType;
}

export interface RenderableCompositionProps extends CompositionProps {
  /** Voice-over audio for this hook variant (already hook + body joined), if any. */
  audioUrl?: string;
}

/** A StylePack that can also be drawn (Remotion) and queried (hit map). */
export interface RenderablePack extends StylePack {
  plan(list: ShotList, hook: HookLetter): ScenePlan;
}
