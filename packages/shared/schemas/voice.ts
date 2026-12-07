import { z } from "zod";
import { HookLetterSchema, Id, JsonValue, Timestamp } from "./db/common";
import { isHookRun } from "./shotlist/parts";

export const VoiceIdSchema = z.string().trim().min(10).max(64);

/** The voice picked in the voice step. `publicOwnerId` is set for Voice Library voices (ElevenLabs needs it to add one). */
export const VoicePickSchema = z.object({
  id: VoiceIdSchema,
  publicOwnerId: z.string().trim().max(128).nullish(),
  name: z.string().trim().max(100).optional(),
});
export type VoicePick = z.infer<typeof VoicePickSchema>;

/** `jobs.payload` of a `voice` job. */
export const VoiceJobPayloadSchema = z.object({
  script_id: Id,
  voice_id: VoiceIdSchema,
});

/**
 * `jobs.result` of a finished `voice` job. Audio is 48 kHz mono WAV in the
 * `voice` bucket at `<project_id>/<run_id>/<part>.wav`.
 */
export const VoiceJobResultSchema = z.object({
  run_id: Id,
  fps: z.number().int().positive(),
  /** Frames of the body audio. */
  body_frames: z.number().int().positive(),
  /** Each hook's real voice end + 0.4 s, in frames. This is the planner's `hookLength`. */
  hook_length: z
    .partialRecord(HookLetterSchema, z.number().int().positive())
    .refine((h) => isHookRun(HookLetterSchema.options.filter((l) => h[l] !== undefined)), { message: "hook_length must list hooks A, B, C... in order, starting with A" }),
});

/** `jobs.payload` of the `plan` job the voice step enqueues. */
export const PlanJobPayloadSchema = z.object({ voice_run_id: Id });

export type VoiceJobPayload = z.infer<typeof VoiceJobPayloadSchema>;
export type VoiceJobResult = z.infer<typeof VoiceJobResultSchema>;
export type PlanJobPayload = z.infer<typeof PlanJobPayloadSchema>;

/** Bucket the voice audio lives in. */
export const VOICE_BUCKET = "voice";

const Tag = z.string().trim().max(80).nullable();

/**
 * One voice as the picker shows it, as saved to "Your voices". What the browser sends is checked here before it is
 * stored, and the sample clip must be an https link (it is played in the page).
 */
export const SavedVoiceSchema = z.object({
  id: VoiceIdSchema,
  publicOwnerId: z.string().trim().max(128).nullable(),
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(600),
  previewUrl: z
    .string()
    .max(600)
    .refine((u) => u.startsWith("https://"), "sample must be an https link")
    .nullable(),
  gender: Tag,
  age: Tag,
  accent: Tag,
  useCase: Tag,
  descriptive: Tag,
  language: Tag,
  category: Tag,
});
export type SavedVoice = z.infer<typeof SavedVoiceSchema>;

/** The most voices one person can save. */
export const MAX_SAVED_VOICES = 200;

/** A row of `saved_voices`. */
export const SavedVoiceRowSchema = z.object({
  user_id: Id,
  voice_id: z.string(),
  public_owner_id: z.string().nullable(),
  name: z.string(),
  listing: JsonValue,
  created_at: Timestamp,
});
