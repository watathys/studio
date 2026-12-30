import { z } from "zod";
import { Id } from "./db/common";

/** The four kinds of note. The classifier sorts every note into exactly one. */
export const NoteClassSchema = z.enum(["shot", "script", "timing", "global"]);
export type NoteClass = z.infer<typeof NoteClassSchema>;

/** One thing that changed in a new version, in words the user can read. */
export const ChangeItemSchema = z.object({
  kind: NoteClassSchema,
  text: z.string().min(1).max(400),
  /** The shots it touched (empty for global changes). */
  shot_ids: z.array(z.string()),
  /** The notes it answers. */
  note_ids: z.array(Id),
});

/** A note that could not be done, and why. It stays open on the review page. */
export const SkippedNoteSchema = z.object({
  note_id: Id,
  /** The note's own text, so the summary reads without the notes list. */
  note: z.string().max(2000),
  reason: z.string().min(1).max(400),
});

/**
 * "What changed" for a shot list version, stored with it (`shot_lists.changes`) and shown next to it on the
 * review page. `render` says how much of the new draft has to be drawn again: the shots whose cache key
 * changed. Everything else comes from the clip cache.
 */
export const WhatChangedSchema = z.object({
  /** The version the notes were written on. */
  from_version: z.number().int().min(1),
  /** One plain sentence. */
  summary: z.string().min(1).max(400),
  items: z.array(ChangeItemSchema),
  skipped: z.array(SkippedNoteSchema),
  /** What the music and effects should be instead. The sound step chooses them again when this is set. */
  sound_request: z.string().min(1).max(300).optional(),
  render: z.object({
    /** Different shots in the five hooks and the body. */
    shots: z.number().int().nonnegative(),
    /** Shots whose cache key changed: drawn again. */
    redrawn: z.number().int().nonnegative(),
    /** Shots that come from the cache as they were. */
    reused: z.number().int().nonnegative(),
    /** Ids of the redrawn shots. */
    shot_ids: z.array(z.string()),
  }),
});

export type ChangeItem = z.infer<typeof ChangeItemSchema>;
export type SkippedNote = z.infer<typeof SkippedNoteSchema>;
export type WhatChanged = z.infer<typeof WhatChangedSchema>;
