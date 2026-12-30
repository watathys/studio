import { z } from "zod";
import { HookLetterSchema, Id, JsonValue, Timestamp } from "./db/common";
import { FilmWorkSchema } from "../film";
import { HEIGHT, WIDTH } from "./shotlist/shotlist";

// ------------------------------------------------------------ resolutions --
/** Drafts are half size, finals full size, and Pro can ask for 1440 x 2560. All are 9:16. */
export const ResolutionSchema = z.enum(["540x960", "1080x1920", "1440x2560"]);
export type Resolution = z.infer<typeof ResolutionSchema>;

export const DRAFT_RESOLUTION: Resolution = "540x960";
export const FINAL_RESOLUTION: Resolution = "1080x1920";
export const PRO_RESOLUTION: Resolution = "1440x2560";

/** The size in pixels, and the factor to render the 1080 x 1920 composition at. */
export function resolutionSize(r: Resolution): { width: number; height: number; scale: number } {
  const [width, height] = r.split("x").map(Number) as [number, number];
  return { width, height, scale: width / WIDTH };
}

// -------------------------------------------------------------- job payloads --
export const RenderJobKindSchema = z.enum(["stills", "shot", "draft", "final"]);
export type RenderJobKind = z.infer<typeof RenderJobKindSchema>;

/** `renders.kind` for a job kind (the table says 'still'). */
export const renderRowKind = (k: RenderJobKind) => (k === "stills" ? "still" : k);

const Common = {
  /** The shot list version to render. */
  version: z.number().int().min(1),
  /** Workers only take jobs for the style kinds they can draw (a GPU worker takes '3d'). */
  style_kind: z.enum(["2d", "3d"]).default("3d"),
  /** Part of every shot clip's cache key: a new style version re-renders everything. */
  style_version_id: Id.nullable().default(null),
};

const Stills = z.object({ kind: z.literal("stills"), ...Common, render_id: Id });
const Shot = z.object({
  kind: z.literal("shot"),
  ...Common,
  render_id: Id,
  shot_id: z.string().min(1),
  hook: HookLetterSchema,
  resolution: ResolutionSchema.default(DRAFT_RESOLUTION),
});
const Video = <K extends "draft" | "final">(kind: K, resolution: Resolution) =>
  z.object({
    kind: z.literal(kind),
    ...Common,
    resolution: ResolutionSchema.default(resolution),
    /** One `renders` row per hook variant. Empty for a film that is still to be built: its row is made with its version. */
    renders: z.partialRecord(HookLetterSchema, Id),
    /** Set for a film: the builder does the work, not the shot renderer. */
    film: FilmWorkSchema.optional(),
  });

/** `jobs.payload` of a `render` job. */
export const RenderJobPayloadSchema = z.discriminatedUnion("kind", [
  Stills,
  Shot,
  Video("draft", DRAFT_RESOLUTION),
  Video("final", FINAL_RESOLUTION),
]);
export type RenderJobPayload = z.infer<typeof RenderJobPayloadSchema>;

/** `jobs.payload` of a `qa` job (it checks what a draft or final job made). */
export const QaJobPayloadSchema = z.object({
  kind: z.enum(["draft", "final"]),
  ...Common,
  resolution: ResolutionSchema,
  render_job_id: Id,
  renders: z.partialRecord(HookLetterSchema, Id),
});
export type QaJobPayload = z.infer<typeof QaJobPayloadSchema>;

// ------------------------------------------------------------------ progress --
/** `jobs.progress`: what the page shows while a job runs, e.g. "Rendering draft: shot 12 of 28". */
export const JobProgressSchema = z.object({
  label: z.string(),
  done: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
});
export type JobProgress = z.infer<typeof JobProgressSchema>;

/** `jobs.result` of a finished draft/final render job. */
export const RenderJobResultSchema = z.object({
  /** Storage paths in the `renders` bucket, one per hook. */
  videos: z.partialRecord(HookLetterSchema, z.string()),
  clips: z.number().int().nonnegative(),
  /** How many clips came from the cache. */
  cached: z.number().int().nonnegative(),
  /** True when the mix (voice + music + sound effects) was missing and the video is silent. */
  silent: z.boolean().default(false),
  /** What the film builder's own check still found, in place of a `qa` job. */
  flags: z.array(z.object({ check: z.string(), message: z.string() })).optional(),
});
export type RenderJobResult = z.infer<typeof RenderJobResultSchema>;

export const QaFlagSchema = z.object({
  /** 'black' | 'white' | 'frozen' | 'tiled' | 'first-frames' | 'loudness' | 'audio' */
  check: z.string(),
  message: z.string(),
});
export type QaFlag = z.infer<typeof QaFlagSchema>;

/** `jobs.result` of a finished `qa` job. */
export const QaJobResultSchema = z.object({
  /** Shots that were flagged and still were after the re-renders. */
  remaining: z.array(z.object({ shot_id: z.string(), flags: z.array(QaFlagSchema) })),
  /** Shots that were flagged, re-rendered and came out clean. */
  fixed: z.array(z.string()),
  /** Problems with a whole video (loudness, no audio, ...), by hook. */
  videos: z.partialRecord(HookLetterSchema, z.array(QaFlagSchema)),
});
export type QaJobResult = z.infer<typeof QaJobResultSchema>;

// -------------------------------------------------------------------- rows --
export const RenderShotStatusSchema = z.enum(["queued", "rendering", "done", "cached", "failed"]);

export const RenderShotRowSchema = z.object({
  id: Id,
  job_id: Id,
  project_id: Id,
  shot_id: z.string(),
  position: z.number().int().nonnegative(),
  status: RenderShotStatusSchema,
  clip_key: z.string(),
  thumb: z.string().nullable(),
  attempts: z.number().int().nonnegative(),
  qa: JsonValue.nullable(),
  error: z.string().nullable(),
  updated_at: Timestamp,
});

export const ShotClipRowSchema = z.object({
  key: z.string().regex(/^[0-9a-f]{64}$/),
  path: z.string(),
  frames: z.number().int().positive(),
  thumb: z.string().nullable(),
  bytes: z.number().int().positive(),
  created_at: Timestamp,
  last_used_at: Timestamp,
});

export const PushSubscriptionRowSchema = z.object({
  id: Id,
  profile_id: Id,
  endpoint: z.string(),
  p256dh: z.string(),
  auth: z.string(),
  user_agent: z.string().nullable(),
  created_at: Timestamp,
});

/** What a browser sends after `pushManager.subscribe(...)` (the subscription's JSON form). */
export const PushSubscriptionInputSchema = z.object({
  endpoint: z.url().max(2000),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

export type RenderShotRow = z.infer<typeof RenderShotRowSchema>;
export type ShotClipRow = z.infer<typeof ShotClipRowSchema>;
export type PushSubscriptionRow = z.infer<typeof PushSubscriptionRowSchema>;

// ----------------------------------------------------------------- storage --
/** Where a finished video lives inside the `renders` bucket. */
export const videoPath = (projectId: string, kind: "draft" | "final", version: number, letter: string) =>
  `${projectId}/${kind}/v${version}/${kind}_${letter}.mp4`;
/** Where a cached shot clip lives inside the `renders` bucket. Shared by key, never by project. */
export const clipPath = (key: string) => `shot-cache/${key.slice(0, 2)}/${key}.mp4`;

export const COMPOSITION_SIZE = { width: WIDTH, height: HEIGHT } as const;
