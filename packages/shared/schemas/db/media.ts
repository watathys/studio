import { z } from "zod";
import { WhatChangedSchema } from "../changes";
import { HookLetterSchema, Id, JsonValue, Timestamp } from "./common";

export const VoicePartSchema = z.enum(["body", "hook_A", "hook_B", "hook_C", "hook_D", "hook_E"]);

/** One spoken word with start/end in seconds. Captions use these exact words. */
export const WordTimingSchema = z.object({ w: z.string(), s: z.number(), e: z.number() });

export const VoiceTakeRowSchema = z.object({
  id: Id,
  project_id: Id,
  part: VoicePartSchema,
  voice_id: z.string(),
  audio_path: z.string(),
  words: z.array(WordTimingSchema),
  duration_s: z.number().positive(),
  created_at: Timestamp,
});

/** `json` is a ShotList: parse it with `ShotListSchema` when you read it. */
export const ShotListRowSchema = z.object({
  id: Id,
  project_id: Id,
  version: z.number().int().min(1),
  json: JsonValue,
  /** What the planner or its self-review did for this version (the UI shows it with the draft). */
  note: z.string().max(1000).nullable(),
  /** For a version made by "Apply notes": what changed from the version the notes were written on. */
  changes: WhatChangedSchema.nullable(),
  created_at: Timestamp,
});

export const RenderKindSchema = z.enum(["still", "shot", "draft", "final"]);
export const RenderStatusSchema = z.enum(["queued", "running", "succeeded", "failed"]);

export const RenderRowSchema = z.object({
  id: Id,
  project_id: Id,
  shot_list_version: z.number().int().min(1),
  kind: RenderKindSchema,
  hook_letter: HookLetterSchema.nullable(),
  path: z.string().nullable(),
  status: RenderStatusSchema,
  progress: z.number().int().min(0).max(100),
  error: z.string().nullable(),
  created_at: Timestamp,
  updated_at: Timestamp,
});

export const RevisionStatusSchema = z.enum(["open", "applied", "dismissed"]);

/** A pin on a frame, or a note on a whole shot ("Remake this shot"; x and y are then 0.5). */
export const RevisionKindSchema = z.enum(["pin", "shot"]);

export const RevisionNoteRowSchema = z.object({
  id: Id,
  render_id: Id,
  frame: z.number().int().nonnegative(),
  /** 0..1 inside the frame */
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  /** Size of the circle drawn around x, y, as parts of the frame. Null for a plain pin and a whole-shot note. */
  w: z.number().gt(0).max(1).nullable(),
  h: z.number().gt(0).max(1).nullable(),
  shot_id: z.string(),
  object_id: z.string().nullable(),
  note: z.string().min(1).max(2000),
  kind: RevisionKindSchema,
  status: RevisionStatusSchema,
  created_by: Id.nullable(),
  created_at: Timestamp,
});

export type VoiceTakeRow = z.infer<typeof VoiceTakeRowSchema>;
export type WordTiming = z.infer<typeof WordTimingSchema>;
/** One drawing of the library. `drawing` is a Drawing: parse it with `DrawingSchema` when you read it. */
export const DrawingRowSchema = z.object({
  id: Id,
  workspace_id: Id,
  brand_id: Id.nullable(),
  project_id: Id.nullable(),
  kind: z.enum(["place", "object", "person"]),
  slug: z.string(),
  description: z.string(),
  drawing: JsonValue,
  /** a general drawing, which any company's video may use */
  shared: z.boolean(),
  uses: z.number().int().nonnegative(),
  fingerprint: z.string(),
  created_at: Timestamp,
});

export type ShotListRow = z.infer<typeof ShotListRowSchema>;
export type RenderRow = z.infer<typeof RenderRowSchema>;
export type RevisionNoteRow = z.infer<typeof RevisionNoteRowSchema>;
