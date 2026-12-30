import { z } from "zod";
import { HookLetterSchema, Id } from "./db/common";
import { ScriptBodySchema } from "./db/project";

/** What the team reads of earlier videos. A longer file is cut to this, not refused. */
export const RESULT_LIMITS = { videos: 200, title: 300, topic: 200, note: 2000 } as const;
/** The biggest results file, in bytes. Under the 1 MB a form may send. */
export const MAX_RESULTS_FILE_BYTES = 500_000;

const count = z.number().nonnegative();
/** How one earlier video did. The numbers come from the platform or the owner's own sheet. */
export const VideoResultSchema = z.object({
  title: z.string().trim().min(1).max(RESULT_LIMITS.title),
  topic: z.string().max(RESULT_LIMITS.topic).optional(),
  daysLive: count.optional(),
  lengthS: count.optional(),
  views: count,
  likes: count.optional(),
  comments: count.optional(),
  shares: count.optional(),
  saves: count.optional(),
  avgWatchS: count.optional(),
  /** Share of viewers gone in the first 3 seconds, 0 to 1. */
  skipRate: z.number().min(0).max(1).optional(),
  /** The caption, what the comments were about, anything else worth knowing. */
  note: z.string().max(RESULT_LIMITS.note).optional(),
});
export const VideoResultsSchema = z.object({
  /** Whose videos these are and what kind: results from another channel only carry over in part. */
  channel: z.string().trim().min(1).max(400),
  videos: z.array(VideoResultSchema).min(1).max(RESULT_LIMITS.videos),
});
export type VideoResult = z.infer<typeof VideoResultSchema>;
export type VideoResults = z.infer<typeof VideoResultsSchema>;

/** "Write it again" for one video in the queue. (Jobs from when the team had its own page name no video.) */
export const ScriptJobPayloadSchema = z.object({ itemId: Id });
export type ScriptJobPayload = z.infer<typeof ScriptJobPayloadSchema>;

/** Where the team is with one video. Saved while it works, because it takes minutes. */
export const ScriptStageSchema = z.enum(["research", "sources", "write", "check"]);
export type ScriptStage = z.infer<typeof ScriptStageSchema>;

/** One row of the findings sheet: what the research team found, and what the head writer did with it. */
export const FindingRowSchema = z.object({
  kind: z.enum(["fact", "quote", "angle", "opening", "lesson"]),
  /** Empty for words from YouTube or X, which neither lets us keep. */
  text: z.string(),
  /** Empty when there is no page to open. */
  url: z.string(),
  used: z.boolean(),
  /** Why it was kept or thrown out. Empty when the head writer did not say. */
  why: z.string(),
});
export type FindingRow = z.infer<typeof FindingRowSchema>;

/** What the head writer made of the idea. */
export const HeadWriterDecisionSchema = z.object({
  verdict: z.enum(["accept", "change", "reject"]),
  why: z.string(),
  /** What the video is about in the end. */
  angle: z.string(),
});
export type HeadWriterDecision = z.infer<typeof HeadWriterDecisionSchema>;

const ProofSchema = z.array(z.object({ item: z.string(), url: z.string(), quote: z.string() }));

/** One way of telling the video. The first one is also saved as the script itself; the owner picks which is used. */
export const ScriptVersionSchema = z.object({
  /** How it is told: "Straight story", "Surprise first". */
  name: z.string(),
  lines: ScriptBodySchema,
  hooks: z.array(z.object({ letter: HookLetterSchema, formula: z.string(), spoken: z.string(), on_screen: z.string(), score: z.number() })),
  decision: HeadWriterDecisionSchema.nullable(),
  proof: ProofSchema,
  sheet: z.array(FindingRowSchema),
  /** Hooks and lines told as fact that their source calls a legend. */
  legends: z.array(z.string()),
  /** Why this is the one to post. Empty for the others, and for all of them when nobody recommended one. */
  recommended: z.string().default(""),
});
export type ScriptVersion = z.infer<typeof ScriptVersionSchema>;

/** What a script rests on, kept so every claim can be checked. Of other people's pages only the link, title and quoted proof. */
export const ScriptBasisSchema = z.object({
  question: z.string(),
  why: z.string(),
  proof: ProofSchema,
  sources: z.array(z.object({ url: z.string(), title: z.string(), problem: z.string().nullable() })),
  /** `quote` is empty for words from YouTube or X: neither lets us keep them, so only the link stays. */
  quotes: z.array(z.object({ quote: z.string(), url: z.string() })),
  lessons: z.array(z.object({ do: z.string(), because: z.string() })),
  /** Ways of opening the team learned from much-watched short videos. Empty in scripts from before it looked at any. */
  patterns: z.array(z.object({ pattern: z.string(), why: z.string(), url: z.string() })).default([]),
  tries: z.number().int().nonnegative(),
  /** Both are missing in scripts from before there was a head writer. */
  decision: HeadWriterDecisionSchema.nullable().default(null),
  sheet: z.array(FindingRowSchema).default([]),
  /** The ways this video was told, the recommended one first: that one is saved as the script. Empty in scripts from before there was a choice. */
  versions: z.array(ScriptVersionSchema).default([]),
});
export type ScriptBasis = z.infer<typeof ScriptBasisSchema>;

/** The part of a writing job's `result` that is there while it runs and after: per video, the stage and the basis. */
export const TeamWorkSchema = z.object({
  stages: z.record(z.string(), ScriptStageSchema).default({}),
  basis: z.record(z.string(), ScriptBasisSchema).default({}),
});
export type TeamWork = z.infer<typeof TeamWorkSchema>;

/** The results file a founder adds on the calendar. */
export const ResultsFileSchema = z.object({
  csv: z.string().max(MAX_RESULTS_FILE_BYTES, "That file is too big. Keep the newest 200 videos."),
  channel: z.string().trim().min(1, "Say whose videos these are, so the team knows how far to trust them.").max(400),
});
export type ResultsFile = z.input<typeof ResultsFileSchema>;
