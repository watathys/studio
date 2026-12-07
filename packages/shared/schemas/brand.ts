import { z } from "zod";
import { HookLetterSchema, Id, JsonValue, Timestamp } from "./db/common";
import { ProjectFormatSchema, ScriptBodySchema } from "./db/project";

// ---------------------------------------------------------------- constants --

/** Longest calendar the planner makes, and the default. */
export const CALENDAR_DAYS = 30;
export const MAX_POSTS_PER_WEEK = 7;
/** A post that fails to publish is tried this many times (ten minutes apart) before it is marked failed. */
export const MAX_PUBLISH_ATTEMPTS = 3;
/** The sources the brief is written from: most characters sent to the model, in total. */
export const MAX_SOURCE_CHARS = 60_000;

// -------------------------------------------------------------- brand brief --

const shortList = (max: number, item: z.ZodString) => z.array(item).max(max);

export const BriefPillarSchema = z.object({
  name: z.string().trim().min(2).max(40),
  description: z.string().trim().min(10).max(300),
});

/** Something true about the product the scripts may say, and where it came from. */
export const BriefFactSchema = z.object({
  fact: z.string().trim().min(5).max(240),
  /** A page or file in the sources the fact was read from. Null when the founder wrote it in. */
  source: z.url().nullable(),
});

/**
 * What the model knows about a brand when it writes. The founder edits and approves this; nothing is written from an
 * unapproved brief.
 */
export const BrandBriefSchema = z.object({
  name: z.string().trim().min(1).max(80),
  what_it_is: z.string().trim().min(20).max(600),
  who_its_for: z.string().trim().min(10).max(400),
  /** The one angle nobody else takes: what makes people stop and think. */
  surprising_angle: z.string().trim().min(10).max(400),
  pillars: z.array(BriefPillarSchema).length(3),
  tone: z.string().trim().min(10).max(400),
  words_to_avoid: shortList(30, z.string().trim().min(1).max(40)),
  /** Claims the brand must never make (legal, medical, comparative, anything unproven). */
  claims_to_avoid: shortList(20, z.string().trim().min(5).max(200)),
  /** What the scripts may state as fact. Scripts about the product use these and nothing else. */
  facts: z.array(BriefFactSchema).max(15),
});
export type BrandBrief = z.infer<typeof BrandBriefSchema>;

export const BriefStatusSchema = z.enum(["draft", "approved"]);

export const BriefSourceSchema = z.object({
  kind: z.enum(["readme", "doc", "page", "pricing", "meta", "manifest"]),
  url: z.url(),
  title: z.string().max(200),
  chars: z.number().int().nonnegative(),
});
export type BriefSource = z.infer<typeof BriefSourceSchema>;

export const BrandBriefRowSchema = z.object({
  id: Id,
  brand_id: Id,
  version: z.number().int().min(1),
  body: JsonValue,
  sources: JsonValue,
  status: BriefStatusSchema,
  approved_by: Id.nullable(),
  approved_at: Timestamp.nullable(),
  created_at: Timestamp,
  updated_at: Timestamp,
});

// -------------------------------------------------------------------- brand --

/** `owner/name`. An owner has no dots on GitHub, and a repository is never called `.` or `..`. */
export const GithubRepoSchema = z.string().regex(/^[A-Za-z0-9-]{1,39}\/(?!\.{1,2}$)[A-Za-z0-9._-]{1,100}$/, "use owner/name");

export const BrandSourceKindSchema = z.enum(["github", "website"]);

/** `HH:MM`, 24 hours. */
export const PostTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "use HH:MM, like 18:30");

/** An IANA time zone name (`Europe/Berlin`). The runtime knows the list; this only checks it can be used. */
export const TimeZoneSchema = z.string().max(64).refine((tz) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}, "not a time zone name like Europe/Berlin");

export const BrandSchema = z.object({
  id: Id,
  workspace_id: Id,
  created_by: Id,
  name: z.string().min(1).max(80),
  source_kind: BrandSourceKindSchema,
  /** The website, or the repository's page on GitHub. */
  source_url: z.string().max(500),
  github_installation_id: Id.nullable(),
  /** `owner/name`. */
  github_repo: z.string().max(200).nullable(),
  style_version_id: Id.nullable(),
  voice_id: z.string().nullable(),
  posts_per_week: z.number().int().min(1).max(MAX_POSTS_PER_WEEK),
  post_time: PostTimeSchema,
  timezone: TimeZoneSchema,
  /** Approved videos are posted on schedule. Off: they wait in `scheduled` until the founder turns it on. */
  auto_post: z.boolean(),
  /** Post as Instagram trial reels (shown to non-followers first). */
  post_trial: z.boolean(),
  /** A video the quality check flagged waits for a person instead of posting itself. */
  hold_flagged: z.boolean(),
  social_account_id: Id.nullable(),
  created_at: Timestamp,
  updated_at: Timestamp,
});
export type Brand = z.infer<typeof BrandSchema>;

/** What the "new brand" form sends. */
export const NewBrandSchema = z.discriminatedUnion("source_kind", [
  z.object({
    source_kind: z.literal("website"),
    name: z.string().trim().min(1).max(80),
    source_url: z.url().max(500),
  }),
  z.object({
    source_kind: z.literal("github"),
    name: z.string().trim().min(1).max(80),
    github_installation_id: Id,
    /** `owner/name`. */
    github_repo: GithubRepoSchema,
  }),
]);
export type NewBrand = z.infer<typeof NewBrandSchema>;

/** What the settings form sends. */
export const BrandSettingsSchema = z.object({
  name: z.string().trim().min(1).max(80),
  style_version_id: Id.nullable(),
  voice_id: z.string().max(80).nullable(),
  posts_per_week: z.coerce.number().int().min(1).max(MAX_POSTS_PER_WEEK),
  post_time: PostTimeSchema,
  timezone: TimeZoneSchema,
  auto_post: z.boolean(),
  post_trial: z.boolean(),
  hold_flagged: z.boolean(),
});
export type BrandSettings = z.infer<typeof BrandSettingsSchema>;

export const GithubInstallationSchema = z.object({
  id: Id,
  workspace_id: Id,
  installation_id: z.number().int().positive(),
  account_login: z.string(),
  account_type: z.enum(["User", "Organization"]),
  created_by: Id,
  created_at: Timestamp,
});
export type GithubInstallation = z.infer<typeof GithubInstallationSchema>;

// ----------------------------------------------------------------- calendar --

/** The four kinds of video the calendar mixes. */
export const ContentKindSchema = z.enum(["history_story", "howto", "explainer", "build_in_public"]);
export type ContentKind = z.infer<typeof ContentKindSchema>;

export const CONTENT_KIND_LABELS: Record<ContentKind, string> = {
  history_story: "Story: the problem's history",
  howto: "How-to",
  explainer: "Product explainer",
  build_in_public: "Founder build-in-public",
};

/** Each kind is one of the project formats the pipeline already knows. */
export const FORMAT_OF_KIND: Record<ContentKind, z.infer<typeof ProjectFormatSchema>> = {
  history_story: "story",
  howto: "howto",
  explainer: "explainer",
  build_in_public: "brand",
};

/** The first words of a video, drafted with its idea. The real five hooks are written with the script. */
export const HookDraftSchema = z.object({
  spoken: z.string().trim().min(1).max(120),
  on_screen: z.string().trim().max(60),
});

export const ItemStatusSchema = z.enum([
  "idea", // on the calendar, nothing made
  "skipped",
  "in_review", // script and hooks written, waiting in the approval queue
  "approved", // script approved: voice, plan, sound and the draft render are running
  "rendering", // the final is rendering
  "needs_attention", // a person has to look (flagged by the quality check, or stuck)
  "scheduled", // final ready, waiting for its time
  "posting",
  "posted",
  "failed",
]);
export type ItemStatus = z.infer<typeof ItemStatusSchema>;

export const BrandItemSchema = z.object({
  id: Id,
  brand_id: Id,
  brief_id: Id,
  /** Position in the calendar, from 0. */
  slot: z.number().int().min(0),
  scheduled_for: Timestamp,
  kind: ContentKindSchema,
  /** 0..2: which of the brief's three pillars. */
  pillar: z.number().int().min(0).max(2),
  title: z.string().min(1).max(200),
  idea: z.string().min(1).max(1500),
  hook_draft: JsonValue,
  length_s: z.number().int().min(30).max(60),
  /** Build-in-public: what really happened this week, in the founder's words. Scripts use this and nothing invented. */
  founder_note: z.string().max(2000),
  status: ItemStatusSchema,
  project_id: Id.nullable(),
  chosen_hook: HookLetterSchema.nullable(),
  /** The hook as posted, kept here so the report can rank hooks even if the project is deleted. */
  hook_spoken: z.string().nullable(),
  hook_formula: z.string().nullable(),
  caption: z.string().max(2200),
  final_render_id: Id.nullable(),
  final_started_at: Timestamp.nullable(),
  post_id: Id.nullable(),
  /** Where a half-finished publish can pick up again. */
  publish_token: z.string().nullable(),
  attempts: z.number().int().nonnegative(),
  note: z.string().max(1000).nullable(),
  posted_at: Timestamp.nullable(),
  created_at: Timestamp,
  updated_at: Timestamp,
});
export type BrandItem = z.infer<typeof BrandItemSchema>;

/** What the model writes for one slot of the calendar. */
export const CalendarIdeaSchema = z.object({
  slot: z.number().int().min(0),
  title: z.string().trim().min(3).max(120),
  idea: z.string().trim().min(20).max(800),
  hook: HookDraftSchema,
});
export type CalendarIdea = z.infer<typeof CalendarIdeaSchema>;

// --------------------------------------------------------------------- jobs --

export const BrandJobKindSchema = z.enum(["brief", "calendar", "week", "report"]);
export type BrandJobKind = z.infer<typeof BrandJobKindSchema>;

/** What the founder changed in the approval queue before approving. */
export const QueueEditsSchema = z.object({
  lines: ScriptBodySchema.min(1).max(80).optional(),
  hook: z.object({ letter: HookLetterSchema, spoken: z.string().max(400), on_screen: z.string().max(200) }).optional(),
  caption: z.string().max(2200).optional(),
});
export type QueueEdits = z.infer<typeof QueueEditsSchema>;

/** What "Make this week" asks for: named items, or everything due in the next `days` days (default 7). */
export const WeekJobPayloadSchema = z.object({
  itemIds: z.array(Id).max(60).optional(),
  days: z.number().int().min(1).max(30).optional(),
});
export type WeekJobPayload = z.infer<typeof WeekJobPayloadSchema>;

/** The month a report covers: its first day. */
export const ReportJobPayloadSchema = z.object({ month: z.string().regex(/^\d{4}-\d{2}-01$/) });
export type ReportJobPayload = z.infer<typeof ReportJobPayloadSchema>;

export const BrandJobSchema = z.object({
  id: Id,
  brand_id: Id,
  kind: BrandJobKindSchema,
  status: z.enum(["queued", "running", "succeeded", "failed"]),
  payload: JsonValue,
  result: JsonValue.nullable(),
  error: z.string().max(2000).nullable(),
  created_by: Id.nullable(),
  created_at: Timestamp,
  started_at: Timestamp.nullable(),
  finished_at: Timestamp.nullable(),
});
export type BrandJob = z.infer<typeof BrandJobSchema>;

// ------------------------------------------------------------------- report --

const Count = z.number().int().nonnegative();

export const PostStatsSchema = z.object({
  item_id: Id,
  title: z.string(),
  kind: ContentKindSchema,
  pillar: z.number().int().min(0).max(2),
  hook_spoken: z.string().nullable(),
  hook_formula: z.string().nullable(),
  posted_at: Timestamp,
  views: Count,
  likes: Count,
  shares: Count,
  saves: Count,
  comments: Count,
});
export type PostStats = z.infer<typeof PostStatsSchema>;

export const GroupStatsSchema = z.object({
  key: z.string(),
  posts: Count,
  views: Count,
  avg_views: Count,
});
export type GroupStats = z.infer<typeof GroupStatsSchema>;

/** Everything the monthly report says that is a number. Computed, never written by a model. */
export const ReportStatsSchema = z.object({
  period: z.string().regex(/^\d{4}-\d{2}-01$/),
  planned: Count,
  posted: Count,
  /** Posts the dry run "made". Nothing was published, so they are not in any number here. */
  dry_run_posts: Count.default(0),
  views: Count,
  likes: Count,
  shares: Count,
  saves: Count,
  comments: Count,
  followers_start: Count.nullable(),
  followers_end: Count.nullable(),
  /** Posts in the month, best first. */
  top_posts: z.array(PostStatsSchema).max(5),
  worst_posts: z.array(PostStatsSchema).max(3),
  by_kind: z.array(GroupStatsSchema),
  by_pillar: z.array(GroupStatsSchema),
  by_hook_formula: z.array(GroupStatsSchema),
});
export type ReportStats = z.infer<typeof ReportStatsSchema>;

/** The model's reading of the numbers. */
export const ReportNarrativeSchema = z.object({
  headline: z.string().trim().min(10).max(200),
  what_worked: z.array(z.string().trim().min(10).max(300)).min(1).max(5),
  what_didnt: z.array(z.string().trim().min(10).max(300)).max(5),
  /** Why the best hooks worked, in one or two sentences each. */
  hook_lessons: z.array(z.string().trim().min(10).max(300)).max(4),
  /** What to make next month. These seed the next calendar. */
  next: z
    .array(
      z.object({
        kind: ContentKindSchema,
        pillar: z.number().int().min(0).max(2),
        idea: z.string().trim().min(20).max(400),
        hook_angle: z.string().trim().min(5).max(200),
      }),
    )
    .min(1)
    .max(6),
});
export type ReportNarrative = z.infer<typeof ReportNarrativeSchema>;

export const BrandReportSchema = z.object({
  id: Id,
  brand_id: Id,
  period: z.string(),
  stats: JsonValue,
  narrative: JsonValue.nullable(),
  created_at: Timestamp,
});
export type BrandReport = z.infer<typeof BrandReportSchema>;

export const SocialAccountDailySchema = z.object({
  social_account_id: Id,
  date: z.string(),
  followers: Count,
});

/** A page or file read from the brand's repo or website, with its text. The model writes the brief from these. */
export type SourceDoc = BriefSource & { text: string };
