import type { Part } from "../schemas/shotlist/parts";
import type { Shot } from "../schemas/shotlist/shotlist";

export type ShotListRule =
  | "unknown-id"
  | "duplicate-shot-id"
  | "part-empty"
  | "timing-gap"
  | "timing-overlap"
  | "shot-too-long"
  | "hook-length"
  | "same-set"
  | "same-camera-move"
  | "same-framing"
  | "close-framing-share"
  | "first-caption"
  | "body-pace"
  | "body-shot-too-short"
  | "hook-shot-count"
  | "hook-one-world"
  | "cut-on-word"
  | "body-coverage"
  | "flat-light"
  | "empty-frame"
  | "cast-size"
  | "camera-intensity"
  | "close-run"
  | "transition-mismatch";

export type ShotListError = {
  rule: ShotListRule;
  /** Plain English, written so it can be fed straight back to the planner. */
  message: string;
  /** Ids of the shots involved (empty when the problem is not about one shot). */
  shots: string[];
};

/** Shots of one part, sorted by start time. */
export type PartShots = Map<Part, Shot[]>;
