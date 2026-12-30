import type { ChangeItem, HookLetter, Hook, NoteClass, Part, ReviseJobPayload, ReviseJobResult, ScriptLine, ShotList, StyleCatalog, WhatChanged } from "@lore/shared";
import type { ModelClient } from "../clients/anthropic";
import type { ImageInput, TimedWord } from "../planner/types";
import type { AdEditTools } from "../spec-ad/edit-ad";

/** One open note the user wrote on the review page. */
export type ReviseNote = {
  id: string;
  /** The draft video it was written on (its frame is a frame of that video). */
  renderId: string;
  /** The shot it is about (the server found it from the frame the pin is on). */
  shotId: string;
  /** The hook video it was written on. */
  hook: HookLetter;
  /** `pin`: a point on a frame. `shot`: the whole shot ("Remake this shot"). */
  kind: "pin" | "shot";
  text: string;
  /** Frame of that hook's video, and the point in the frame, 0..1 from the top left. */
  frame: number;
  x: number;
  y: number;
  /** Size of the circle the user drew around that point, as parts of the frame. Null for a plain pin. */
  w: number | null;
  h: number | null;
  /** The character or prop under the pin (a catalog id), if any. */
  object: string | null;
};

/** What a revision needs to know: the version the notes were written on, its style, and the words as approved. */
export type ReviseProject = {
  styleSlug: string;
  pack: { catalog: StyleCatalog; guideMd: string };
  /** The shot list the notes were written on. */
  list: ShotList;
  version: number;
  /** The approved script, one entry per spoken body line. Empty when unknown: script notes are then skipped. */
  script: Pick<ScriptLine, "line">[];
  /** The five hooks as approved. */
  hooks: Pick<Hook, "letter" | "spoken" | "formula" | "on_screen">[];
};

/** How a line is said. These are the voice tags the voice step already uses. */
export const DELIVERIES = ["matter-of-fact", "playful", "excited", "curious", "mischievously", "serious", "softly"] as const;
export type Delivery = (typeof DELIVERIES)[number];

/** One spoken line to say again: a body line, or a whole hook (a hook is one line). */
export type LineEdit =
  | { part: "body"; line: number; text: string; delivery?: Delivery; noteIds: string[] }
  | { part: Exclude<Part, "body">; text: string; delivery?: Delivery; noteIds: string[] };

/** One part of the voice after lines were said again: its words, its length, and which stretches changed. */
export type RespokenPart = {
  part: Part;
  /** The whole part's words (the captions), first word on frame 0. */
  words: TimedWord[];
  /** The part's new length in frames. */
  frames: number;
  /** Old stretch [from, to) became [newFrom, newTo): whole frames from the start of the part. */
  regions: { from: number; to: number; newFrom: number; newTo: number }[];
};

/**
 * Says lines again, in the project's voice, and puts them into the existing audio. Implemented by the render
 * worker package (ElevenLabs and ffmpeg live there); this package only knows the contract.
 */
export interface ReviseVoice {
  /** Says each line and splices it in. Nothing is stored. A line that cannot be done comes back in `failed`. */
  respeak(edits: LineEdit[]): Promise<{ parts: RespokenPart[]; failed: { edit: LineEdit; reason: string }[] }>;
  /** Stores the audio of the parts to keep (and the new script and hook text) as the newest voice run. */
  commit(keep: Part[]): Promise<void>;
}

/** What the revision can ask the outside world for. */
export type ReviseDeps = {
  client?: ModelClient;
  /**
   * The frame of the draft the note was written on, as an image, with a red box around what the user circled.
   * Null when it cannot be made (the model then works from the text alone).
   */
  stillAt?: (note: ReviseNote) => Promise<ImageInput | null>;
  voice?: ReviseVoice;
  /** Checks a spec ad and lays it on its music again. Needed for a spec ad; the renderer knows how. */
  adTools?: AdEditTools;
  /** What it is doing now, for the page ("Speaking line 4"). */
  onProgress?: (label: string) => void | Promise<void>;
};

export type ReviseResult = {
  /** The revised shot list, or null when no note could be turned into a change. */
  list: ShotList | null;
  applied: string[];
  skipped: { note_id: string; reason: string }[];
  items: ChangeItem[];
  /** One plain sentence for the user. */
  summary: string;
  /** Parts whose voice was said again (hand these to `voice.commit`). */
  respoken: Part[];
  /** What the music or the effects should be instead, for the sound step. */
  soundRequest: string | null;
};

/** The outcome of one stage (script, timing, shots, global): a new list, or nothing. */
export type StageResult = {
  list: ShotList;
  items: ChangeItem[];
  applied: string[];
  skipped: { note_id: string; reason: string }[];
  respoken: Part[];
  soundRequest?: string;
};

/** Which shots of a new version have to be drawn again. Worked out by the renderer, which owns the clip cache. */
export type RedrawCount = (before: ShotList, after: ShotList) => WhatChanged["render"];

export type Classified = Map<string, NoteClass>;

/** Everything the revise job needs from the outside world. The Supabase version lives in apps/web/trigger. */
export interface ReviseStore {
  /** Marks a queued `revise` job running and returns what it is for; null when it is not queued (taken or done). */
  claimJob(jobId: string): Promise<{ projectId: string; payload: ReviseJobPayload } | null>;
  /** The style, the shot list version the notes are on, the approved script and hooks. */
  loadProject(projectId: string, version: number): Promise<ReviseProject>;
  /** The notes of the payload that are still open. */
  loadNotes(noteIds: string[]): Promise<ReviseNote[]>;
  /** Inserts the next `shot_lists` version (with what changed) and returns its number. */
  saveVersion(projectId: string, list: ShotList, note: string, changes: WhatChanged): Promise<number>;
  markApplied(noteIds: string[]): Promise<void>;
  /** Shown on the review page while the job runs. */
  setProgress(jobId: string, label: string): Promise<void>;
  finishJob(jobId: string, outcome: { status: "succeeded"; result: ReviseJobResult } | { status: "failed"; error: string }): Promise<void>;
}

export type ReviseJobOutcome = { status: "done"; projectId: string; result: ReviseJobResult } | { status: "skipped" };
