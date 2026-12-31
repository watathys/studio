import { z } from "zod";
import { HookLetterSchema, Id, JsonValue, Timestamp } from "./db/common";
import { ProjectFormatSchema, ScriptBodySchema } from "./db/project";
import { PlatformSchema } from "./db/social";
import { PurposeSchema, type Purpose } from "./purpose";
import { VoicePickSchema } from "./voice";

// ---------------------------------------------------------------- constants --

/** Ideas written each time the founder asks for more. */
export const IDEAS_PER_BATCH = 4;
/** Times a founder can send one video back with corrections. After the last one, only the final is left to make. */
export const MAX_REVISION_ROUNDS = 2;
/** A post that fails to publish is tried this many times (ten minutes apart) before it is marked failed. */
export const MAX_PUBLISH_ATTEMPTS = 3;
/** The sources the brief is written from: most characters sent to the model, in total. */
export const MAX_SOURCE_CHARS = 80_000;

// -------------------------------------------------------------- brand brief --

const shortList = (max: number, item: z.ZodString) => z.array(item).max(max);

const MAX_EXAMPLE_CHARS = 240;

/** An angle we could try. Every video belongs to one of them. */
export const BriefPillarSchema = z.object({
  name: z.string().trim().min(2).max(40),
  description: z.string().trim().min(10).max(300),
  /** One possible video, so the founder can picture it. Older briefs have none. */
  example: z.string().trim().max(MAX_EXAMPLE_CHARS).default(""),
});

/** Most reasons to use the product a brief lists. */
export const MAX_SHOW_OFF = 4;
/** What a founder may say is wrong with a brief. */
export const MAX_CORRECTION_CHARS = 1500;
export const BriefCorrectionSchema = z.string().trim().min(3, "Tell us what is wrong first.").max(MAX_CORRECTION_CHARS, `Keep it under ${MAX_CORRECTION_CHARS} characters.`);

/** Corrections a brief remembers. The oldest fall away. */
export const MAX_CORRECTIONS = 20;

/** Something true about the product the scripts may say, and where it came from. */
export const BriefFactSchema = z.object({
  fact: z.string().trim().min(5).max(240),
  /** A page or file in the sources the fact was read from. Null when the founder wrote it in. */
  source: z.url().nullable(),
});

/** Most moments a brief lists. Every calendar idea is built on one of them. */
export const MAX_BRIEF_JOBS = 6;

/**
 * Where a job came from: a source describes it, real people describe it online (research), the model inferred it from
 * what the product does, or the founder wrote it.
 */
export const JobEvidenceSchema = z.enum(["source", "research", "inferred", "founder"]);

/** Most quotes the audience research keeps. */
export const MAX_AUDIENCE_QUOTES = 12;

/** Where a quote was found. */
export const QuotePlaceSchema = z.enum(["reddit", "app_review", "tiktok", "youtube", "forum", "article", "other"]);

/**
 * Something a real person wrote online about the problem the product solves, found by searching before the brief is
 * written. The moments and audience words are built on these, so they come from the audience and not only the maker.
 */
export const AudienceQuoteSchema = z.object({
  /** Their words, copied as written. */
  quote: z.string().trim().min(5).max(300),
  /** The situation they were in when they wrote it ("the night before an organic chemistry final"). */
  situation: z.string().trim().min(5).max(200),
  where: QuotePlaceSchema,
  /** The page it was found on: always a page the search returned. */
  url: z.url(),
});
export type AudienceQuote = z.infer<typeof AudienceQuoteSchema>;

/** What the audience research hands the brief writer. Empty when nothing real was found. */
export const AudienceResearchSchema = z.object({
  quotes: z.array(AudienceQuoteSchema).max(MAX_AUDIENCE_QUOTES),
});
export type AudienceResearch = z.infer<typeof AudienceResearchSchema>;

/**
 * A moment in the audience's life when they reach for the product (its job to be done): where they are, what they are
 * trying to get done, what goes wrong without it, what they do instead, and how the product changes that moment.
 */
export const BriefJobSchema = z.object({
  moment: z.string().trim().min(10).max(200),
  job: z.string().trim().min(5).max(200),
  struggle: z.string().trim().min(10).max(300),
  instead: z.string().trim().min(3).max(200),
  fix: z.string().trim().min(10).max(300),
  evidence: JobEvidenceSchema,
});
export type BriefJob = z.infer<typeof BriefJobSchema>;

/**
 * What the model knows about a brand when it writes. The founder edits and approves this; nothing is written from an
 * unapproved brief.
 */
export const BrandBriefSchema = z.object({
  name: z.string().trim().min(1).max(80),
  what_it_is: z.string().trim().min(20).max(600),
  who_its_for: z.string().trim().min(10).max(400),
  /** Why people use it, the strongest reason first. Small features are not reasons. Older briefs have none. */
  show_off: shortList(MAX_SHOW_OFF, z.string().trim().min(3).max(120)).default([]),
  /** The moments people reach for it. Briefs written before these existed have none. */
  jobs: z.array(BriefJobSchema).max(MAX_BRIEF_JOBS).default([]),
  /** Words and phrases the audience itself uses about the problem ("cramming", "finals week"). */
  audience_words: shortList(20, z.string().trim().min(2).max(60)).default([]),
  /** What real people wrote online about the problem, found before the brief was written. Older briefs have none. */
  heard: z.array(AudienceQuoteSchema).max(MAX_AUDIENCE_QUOTES).default([]),
  /** The one angle nobody else takes: what makes people stop and think. */
  surprising_angle: z.string().trim().min(10).max(400),
  pillars: z.array(BriefPillarSchema).length(3),
  tone: z.string().trim().min(10).max(400),
  /** Claims the brand must never make (legal, medical, comparative, anything unproven). */
  claims_to_avoid: shortList(20, z.string().trim().min(5).max(200)),
  /** What the scripts may state as fact. Scripts about the product use these and nothing else. */
  facts: z.array(BriefFactSchema).max(15),
  /** What the founder said is wrong or changed by hand. It beats whatever the sources say, also when they are read again. */
  corrections: shortList(MAX_CORRECTIONS, z.string().trim().min(3).max(MAX_CORRECTION_CHARS)).default([]),
});
export type BrandBrief = z.infer<typeof BrandBriefSchema>;

/**
 * What the model must write: the brief with its moments and audience words filled in, never left empty. The quotes
 * come from the research step, not from the writer.
 */
export const BriefDraftSchema = BrandBriefSchema.omit({ heard: true, corrections: true }).extend({
  jobs: z.array(BriefJobSchema).min(3).max(MAX_BRIEF_JOBS),
  audience_words: shortList(20, z.string().trim().min(2).max(60)).min(3),
  pillars: z.array(BriefPillarSchema.extend({ example: z.string().trim().min(10).max(MAX_EXAMPLE_CHARS) })).length(3),
  show_off: shortList(MAX_SHOW_OFF, z.string().trim().min(3).max(120)).min(2),
});

/** The parts of a brief we can write again when the founder does not like them. Facts and quotes are not ours to vary. */
export const BriefPartSchema = z.enum(["what_it_is", "who_its_for", "show_off", "pillars", "jobs", "audience_words", "surprising_angle", "tone"]);
export type BriefPart = z.infer<typeof BriefPartSchema>;
/** Earlier versions of one part, as text, so writing it again does not come up with them a second time. */
export const MAX_SEEN_PARTS = 5;
export const MAX_SEEN_CHARS = 4000;
export const SeenPartsSchema = z.array(z.string().max(MAX_SEEN_CHARS)).max(MAX_SEEN_PARTS);

export const BriefStatusSchema = z.enum(["draft", "approved"]);

export const BriefSourceSchema = z.object({
  /** `app`: a page behind the client's own sign-in, seen with their demo login. The public cannot open it. */
  kind: z.enum(["readme", "doc", "page", "pricing", "meta", "manifest", "app"]),
  url: z.url(),
  title: z.string().max(200),
  chars: z.number().int().nonnegative(),
});
export type BriefSource = z.infer<typeof BriefSourceSchema>;

/** How the walk through the client's live site went. */
export const TourNoteSchema = z.object({
  public_pages: z.number().int().nonnegative(),
  signed_in_pages: z.number().int().nonnegative(),
  /** What went wrong, in words for the founder. Null when nothing did. */
  problem: z.string().max(300).nullable(),
});
export type TourNote = z.infer<typeof TourNoteSchema>;

/** What reading the source kept out, shown to the founder next to the brief. Paths only, never contents. */
export const ReadingNoteSchema = z.object({
  skipped_sensitive: z.array(z.string().max(300)).max(200).default([]),
  redactions: z.number().int().nonnegative().default(0),
  skipped_template_readme: z.boolean().default(false),
  /** Null when no walk was made: briefs from before it existed, and sites we do not know the address of. */
  tour: TourNoteSchema.nullable().default(null),
});
export type ReadingNote = z.infer<typeof ReadingNoteSchema>;
export const EMPTY_READING_NOTE: ReadingNote = { skipped_sensitive: [], redactions: 0, skipped_template_readme: false, tour: null };

export const BrandBriefRowSchema = z.object({
  id: Id,
  brand_id: Id,
  version: z.number().int().min(1),
  body: JsonValue,
  sources: JsonValue,
  reading_note: JsonValue,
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
  /** The style of the last video they generated: the next one starts with it. Null before the first. */
  style_version_id: Id.nullable(),
  voice_id: z.string().nullable(),
  /** The time the calendar suggests. */
  post_time: PostTimeSchema,
  timezone: TimeZoneSchema,
  /** Post as Instagram trial reels (shown to non-followers first). */
  post_trial: z.boolean(),
  /** The results file the founder gave (`VideoResults`), for the script team to learn from. */
  past_results: JsonValue.nullable(),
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
  voice_id: z.string().max(80).nullable(),
  post_time: PostTimeSchema,
  timezone: TimeZoneSchema,
  post_trial: z.boolean(),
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

// ------------------------------------------------------------------- videos --

/**
 * The four kinds of video the ideas mix. Two are for strangers who do not know the product yet: a story and a
 * set of tips about a moment in their life, each ending on the product. One shows how to use it, and one is the
 * founder's own week. (The stored names are older than these meanings: `howto` is the tips video.)
 */
export const ContentKindSchema = z.enum(["history_story", "howto", "explainer", "build_in_public"]);
export type ContentKind = z.infer<typeof ContentKindSchema>;

export const CONTENT_KIND_LABELS: Record<ContentKind, string> = {
  history_story: "Story, ending on the product",
  howto: "Tips, ending on the product",
  explainer: "How to use the product",
  build_in_public: "Founder build-in-public",
};

/** Kinds that are about the viewer's life first and bring the product in at the end. */
export const PLUGGED_KINDS: ReadonlySet<ContentKind> = new Set(["history_story", "howto"]);

/** Each kind is one of the project formats the pipeline already knows. */
export const FORMAT_OF_KIND: Record<ContentKind, z.infer<typeof ProjectFormatSchema>> = {
  history_story: "story",
  howto: "howto",
  explainer: "explainer",
  build_in_public: "brand",
};

export const ItemStatusSchema = z.enum([
  "idea", // Video ideas: waiting for a yes or a no
  "saved", // Video ideas > Saved for later: not now, but not a no either
  "skipped", // the founder said no
  "scripting", // Video generation: the script is being written. With a `note`, writing it went wrong
  "in_review", // Video generation: the script is ready to read and edit
  "approved", // Review > Generating: the video is being made, the first time or with corrections
  "draft_ready", // Review: ready to watch, correct or finish
  "rendering", // Review > Generating: the final is being made
  "finished", // Calendar: finished, no day picked
  "scheduled", // Calendar: has a day, and maybe platforms to post to (`brand_item_posts`)
  "posted",
  "failed", // Review > Generating: the video could not be made
]);
export type ItemStatus = z.infer<typeof ItemStatusSchema>;

export const BrandItemSchema = z.object({
  id: Id,
  brand_id: Id,
  brief_id: Id,
  /** Order the ideas were written in, from 0. */
  slot: z.number().int().min(0),
  /** The day and time the founder picked. Null until the video is finished and they have. */
  scheduled_for: Timestamp.nullable(),
  kind: ContentKindSchema,
  /** What the founder said it is for. Null for ideas from before that was asked. */
  purpose: PurposeSchema.nullable(),
  /** 0..2: which of the brief's three pillars. */
  pillar: z.number().int().min(0).max(2),
  title: z.string().min(1).max(200),
  idea: z.string().min(1).max(1500),
  hook_draft: JsonValue,
  length_s: z.number().int().min(30).max(60),
  /** Build-in-public: what really happened this week, in the founder's words. Scripts use this and nothing invented. */
  founder_note: z.string().max(2000),
  status: ItemStatusSchema,
  /** How many times the founder has sent the video back with corrections. */
  revision_rounds: z.number().int().min(0).max(MAX_REVISION_ROUNDS),
  project_id: Id.nullable(),
  chosen_hook: HookLetterSchema.nullable(),
  /** The hook as posted, kept here so the report can rank hooks even if the project is deleted. */
  hook_spoken: z.string().nullable(),
  hook_formula: z.string().nullable(),
  /** No longer written. Videos from before that still have theirs. */
  caption: z.string().max(2200),
  final_render_id: Id.nullable(),
  final_started_at: Timestamp.nullable(),
  /** The first post made of it. */
  post_id: Id.nullable(),
  note: z.string().max(1000).nullable(),
  posted_at: Timestamp.nullable(),
  created_at: Timestamp,
  updated_at: Timestamp,
});
export type BrandItem = z.infer<typeof BrandItemSchema>;

/** Where one post of a finished video is. */
export const ItemPostStatusSchema = z.enum(["scheduled", "posting", "posted", "needs_attention", "failed"]);
export type ItemPostStatus = z.infer<typeof ItemPostStatusSchema>;

/** Who can see a TikTok post, as TikTok names it. */
export const TiktokPrivacySchema = z.enum(["PUBLIC_TO_EVERYONE", "MUTUAL_FOLLOW_FRIENDS", "FOLLOWER_OF_CREATOR", "SELF_ONLY"]);
export type TiktokPrivacy = z.infer<typeof TiktokPrivacySchema>;

/** What a person decides for one post. TikTok requires these to be asked every time, with nothing picked for them. */
export const PostOptionsSchema = z.object({
  privacy: TiktokPrivacySchema.optional(),
  allow_comments: z.boolean().optional(),
  allow_duet: z.boolean().optional(),
  allow_stitch: z.boolean().optional(),
  /** The video promotes the poster's own business. */
  own_brand: z.boolean().optional(),
  /** The video is a paid partnership with another brand. */
  paid_partnership: z.boolean().optional(),
});
export type PostOptions = z.infer<typeof PostOptionsSchema>;

/** One platform one video goes to. */
export const ItemPostSchema = z.object({
  id: Id,
  item_id: Id,
  brand_id: Id,
  platform: PlatformSchema,
  social_account_id: Id.nullable(),
  status: ItemPostStatusSchema,
  options: JsonValue,
  /** Where a half-finished publish can pick up again. Browsers cannot read it. */
  publish_token: z.string().nullable(),
  attempts: z.number().int().nonnegative(),
  note: z.string().max(1000).nullable(),
  post_id: Id.nullable(),
  posted_at: Timestamp.nullable(),
  created_at: Timestamp,
  updated_at: Timestamp,
});
export type ItemPost = z.infer<typeof ItemPostSchema>;

/** The account a brand posts to on one platform. */
export const BrandAccountSchema = z.object({
  brand_id: Id,
  platform: PlatformSchema,
  social_account_id: Id,
  created_at: Timestamp,
});
export type BrandAccount = z.infer<typeof BrandAccountSchema>;

/** What the calendar sends when the founder picks a day. */
export const ScheduleSchema = z.object({
  /** The day in the brand's time zone. */
  date: z.iso.date(),
  time: PostTimeSchema,
  posts: z.array(z.object({ platform: PlatformSchema, options: PostOptionsSchema.default({}) })).max(PlatformSchema.options.length),
});
export type Schedule = z.infer<typeof ScheduleSchema>;

/** What is kept with an idea for whoever writes its script. In `brand_items.hook_draft`, together with the draft hook older ideas had. */
export const IdeaNotesSchema = z.object({
  /** What the script has to get across. The founder never sees it. */
  plan: z.string().default(""),
  /** The real thing to look up before writing. Null when there is nothing to look up. Missing in ideas from before 2026-12-28. */
  look_up: z.string().nullable().optional(),
  /** Pages that back a true story, checked before the founder saw the idea. */
  sources: z.array(z.object({ title: z.string(), url: z.string() })).default([]),
  /** A first hook and scene. Only in ideas from before 2026-12-28. */
  spoken: z.string().optional(),
  opening: z.string().optional(),
});
export type IdeaNotes = z.infer<typeof IdeaNotesSchema>;

/** The notes that came with an idea, whenever it was made. */
export const notesOf = (item: Pick<BrandItem, "hook_draft">): IdeaNotes => IdeaNotesSchema.safeParse(item.hook_draft).data ?? IdeaNotesSchema.parse({});

/** One new video idea, ready for the founder to say yes or no to. */
export type VideoIdea = { kind: ContentKind; /** 0..2 */ pillar: number; title: string; idea: string; notes: IdeaNotes };

// --------------------------------------------------------------------- jobs --

/**
 * The stored names are older than the screens: `calendar` writes more ideas, `week` writes the scripts of every
 * approved idea that is waiting for one.
 */
export const BrandJobKindSchema = z.enum(["brief", "calendar", "week", "report", "script"]);
export type BrandJobKind = z.infer<typeof BrandJobKindSchema>;

export const MAX_OWN_WORDS_CHARS = 1500;
/** What the founder says about their company, in their words: what it is, who it is for and what it sells. The brief starts from it. */
export const OwnWordsSchema = z
  .string()
  .trim()
  .min(10, "Tell us a little about your company. A sentence or two is enough.")
  .max(MAX_OWN_WORDS_CHARS, `Keep what you tell us under ${MAX_OWN_WORDS_CHARS} characters.`);

/** The payload of a `brief` job. Jobs from before we asked have no words. */
export const BriefJobPayloadSchema = z.object({ own_words: OwnWordsSchema.nullable().default(null) });

/** What the founder changed in a script before generating its video. */
export const ScriptEditsSchema = z.object({
  lines: ScriptBodySchema.min(1).max(80).optional(),
  hook: z.object({ letter: HookLetterSchema, spoken: z.string().max(400), on_screen: z.string().max(200) }).optional(),
  /** All hooks of the version they picked, when that is not the one that was saved. */
  hooks: z.array(z.object({ letter: HookLetterSchema, formula: z.string().max(200), spoken: z.string().trim().min(1).max(400), on_screen: z.string().max(200), score: z.number().int().min(1).max(5) })).min(1).max(5).optional(),
  /** A style from the gallery for this one video, instead of the brand's. */
  style_id: Id.optional(),
  /** A voice from the library for this one video, instead of the recommended one. */
  voice: VoicePickSchema.optional(),
  /** Every text they have already looked at after a fact check, so it is not checked or changed again. */
  seen: z.array(z.string().max(2200)).max(300).optional(),
});
export type ScriptEdits = z.infer<typeof ScriptEditsSchema>;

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
  /** What to make next month. These seed the next ideas. */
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

/** Something the research team found that a video idea may grow out of. Only our own jobs see these. */
export const BrandFindSchema = z.object({
  id: Id,
  brand_id: Id,
  about: z.string().min(1).max(500),
  quote: z.string().min(1).max(1000),
  url: z.url().max(2000),
  keep_until: Timestamp,
  used_at: Timestamp.nullable(),
  created_at: Timestamp,
});
export type BrandFind = z.infer<typeof BrandFindSchema>;

/** What a video is, in a word or two for a list. */
export const videoLabel = (item: { kind: ContentKind; purpose: Purpose | null }): string => (item.purpose === "spec_ad" ? "Spec ad" : CONTENT_KIND_LABELS[item.kind]);
