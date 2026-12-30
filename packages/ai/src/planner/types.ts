import type { HookLetter, Pace, Part, ShotList, StyleCatalog, World } from "@lore/shared";
import type { ModelClient } from "../clients/anthropic";
import type { DrawingLibrary } from "./cast-world";

/** One spoken word, in seconds from the start of its part. These are the plain approved words. */
export type TimedWord = { w: string; s: number; e: number };

export type ImageInput = { mediaType: "image/jpeg" | "image/png" | "image/webp"; data: Uint8Array };

/** Everything the planner needs. The caller loads it; this package has no database. */
export type PlanProject = {
  title: string;
  format: "story" | "explainer" | "howto" | "brand";
  idea: string;
  styleSlug: string;
  /** The approved script, one entry per spoken line. */
  script: { line: string }[];
  /** The hooks as approved (1 to 5, A first): what is said, and the formula that tells the twist. */
  hooks: { letter: HookLetter; formula: string; spoken: string; on_screen: string }[];
  words: { body: TimedWord[]; hooks: Partial<Record<HookLetter, TimedWord[]>> };
  /** Frames each hook runs, measured from the voice (real end + 0.4 s). */
  hookLength: Partial<Record<HookLetter, number>>;
  /** Seconds of body audio. The last body shot ends here. */
  bodySeconds: number;
  pack: { catalog: StyleCatalog; guideMd: string };
  /** How fast this topic wants to be told; the casting step fills it in. Without it: the style's own pace. */
  pace?: Pace;
  /** How the camera behaves for this topic, one sentence; from the casting step too. */
  camera?: string;
  /** The places, objects and people drawn for this video alone; the design step fills it in. */
  world?: World;
  /** The style's reference frames, loaded by the caller. 4-6 of them go to the self-review. */
  referenceImages?: ImageInput[];
};

/** One contact sheet: a grid of half-size stills. Tiles run left to right, then top to bottom. */
export type StillSheet = {
  image: ImageInput;
  columns: number;
  tiles: { shot_id: string; part: Part }[];
};

export type PlanOptions = {
  client?: ModelClient;
  /**
   * Called with each version as it exists (the first plan, then each self-review round). Must save it and
   * return its version number. Without it, versions are numbered 1, 2, 3 in memory.
   */
  saveVersion?: (list: ShotList, note: string) => Promise<number>;
  /** Called when a self-review round leaves the latest version as it is, to add what it found to that version's note. */
  annotate?: (version: number, note: string) => Promise<void>;
  /**
   * Renders one half-size still per shot of a saved version and returns the contact sheets, or null when
   * that is not possible (no render worker). Without it there is no self-review.
   */
  renderStills?: (version: number, list: ShotList) => Promise<StillSheet[] | null>;
  /** Drawings of earlier videos to use again. Without it everything is drawn new. */
  library?: DrawingLibrary;
  /** Self-review rounds at most. Default 2. */
  maxRounds?: number;
};

export type PlanVersion = { version: number; list: ShotList; note: string };

export type PlanResult = {
  /** The last version: draft 1 for the user. */
  list: ShotList;
  version: number;
  note: string;
  versions: PlanVersion[];
  /** False when the stills were not available and the self-review was skipped. */
  critiqued: boolean;
};
