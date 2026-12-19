import type {
  Brand,
  BrandBrief,
  BrandItem,
  CalendarIdea,
  ContentKind,
  Hook,
  HookLetter,
  PostStats,
  ReportNarrative,
  ReportStats,
  ScriptLine,
} from "@lore/shared";
import type { PublishAccount } from "../publish/adapter";

export type ItemStatus = BrandItem["status"];

/** The fields the engine may change on an item. */
export type ItemPatch = Partial<
  Pick<
    BrandItem,
    | "status"
    | "note"
    | "project_id"
    | "chosen_hook"
    | "hook_spoken"
    | "hook_formula"
    | "caption"
    | "final_render_id"
    | "final_started_at"
    | "publish_token"
    | "attempts"
    | "founder_note"
    | "posted_at"
  >
>;

export type JobState = "queued" | "running" | "succeeded" | "failed" | "canceled";
export type ProjectState = "draft" | "scripting" | "voicing" | "planning" | "rendering" | "qa" | "ready" | "posted" | "failed";

/** What the engine needs to know about one item to decide its next step. */
export type WorkFacts = {
  item: BrandItem;
  brand: Pick<Brand, "id" | "workspace_id" | "auto_post" | "post_trial" | "hold_flagged" | "social_account_id">;
  project: { status: ProjectState } | null;
  /** The newest final render of the chosen hook made since the final started. */
  finalRender: { id: string; status: "queued" | "running" | "succeeded" | "failed"; error: string | null } | null;
  /** The quality check of that final: its state, and how many problems it left. */
  finalQa: { status: JobState; flagged: number } | null;
};

/** What the scheduler reads and writes. */
export interface TickStore {
  /** Items in approved, rendering, scheduled or posting, with what is known about each. */
  listWork(): Promise<WorkFacts[]>;
  /** Changes an item only if it is still in one of the `from` states. False when it has moved on (another run got there first). */
  transition(itemId: string, from: ItemStatus | readonly ItemStatus[], patch: ItemPatch): Promise<boolean>;
  /**
   * Takes an item for posting in one step: `scheduled`, or `posting` that has been quiet since `staleBefore`
   * (a run that died). Counts the attempt. Null when someone else has it.
   */
  claimPosting(itemId: string, staleBefore: Date): Promise<BrandItem | null>;
  signedVideoUrl(renderId: string, expiresInS: number): Promise<string>;
  loadAccount(accountId: string): Promise<PublishAccount | null>;
  expireAccount(accountId: string): Promise<void>;
  /** Writes the post, marks the item posted and the project posted. */
  recordPost(args: { item: BrandItem; renderId: string; accountId: string; externalId: string; isTrial: boolean; postedAt: Date }): Promise<void>;
}

export type ProjectDraft = {
  projectId: string;
  scriptId: string | null;
  hasHooks: boolean;
};

export type NewProject = {
  workspaceId: string;
  createdBy: string;
  title: string;
  format: "story" | "explainer" | "howto" | "brand";
  idea: string;
  styleVersionId: string | null;
  lengthS: number;
  voiceId: string | null;
};

export type StyleInfo = { slug: string; guide: string | undefined };

/** What "Make this week" reads and writes. */
export interface WeekStore {
  loadBrand(brandId: string): Promise<Brand>;
  loadApprovedBrief(brandId: string): Promise<{ id: string; body: BrandBrief } | null>;
  /** Items still at `idea` that fall due before `until`, soonest first. */
  listIdeasDueBefore(brandId: string, until: Date): Promise<BrandItem[]>;
  loadItems(brandId: string, ids: readonly string[]): Promise<BrandItem[]>;
  /** The project already made for an item (a half-finished earlier run), if any. */
  loadDraft(projectId: string): Promise<ProjectDraft | null>;
  createProject(project: NewProject): Promise<string>;
  /** Links a new project to its item, only if the item still has none and is still at `idea`. False if it lost the race. */
  linkProject(itemId: string, projectId: string): Promise<boolean>;
  deleteProject(projectId: string): Promise<void>;
  styleInfo(styleVersionId: string | null): Promise<StyleInfo>;
  /** Saves a new script version and the five hooks (replacing any), and sets the project to `scripting`. */
  saveDraft(projectId: string, lines: ScriptLine[], hooks: Hook[]): Promise<void>;
  loadScriptLines(projectId: string): Promise<ScriptLine[]>;
  loadHooks(projectId: string): Promise<Hook[]>;
  transition(itemId: string, from: ItemStatus | readonly ItemStatus[], patch: ItemPatch): Promise<boolean>;
}

/** What the calendar step reads and writes. */
export interface CalendarStore {
  loadBrand(brandId: string): Promise<Brand>;
  loadApprovedBrief(brandId: string): Promise<{ id: string; body: BrandBrief } | null>;
  /** Everything on the calendar from `from` on. */
  listItemsFrom(brandId: string, from: Date): Promise<BrandItem[]>;
  /** Removes these items, but only those still at `idea` with no project. Returns how many went. */
  deleteIdeas(itemIds: readonly string[]): Promise<number>;
  nextSlotNumber(brandId: string): Promise<number>;
  insertIdeas(
    brandId: string,
    briefId: string,
    rows: { slot: number; scheduled_for: Date; kind: ContentKind; pillar: number; idea: CalendarIdea; length_s: number }[],
  ): Promise<number>;
  /** What the last report said to make next. */
  latestNextIdeas(brandId: string): Promise<{ kind: ContentKind; pillar: number; idea: string; hook_angle: string }[]>;
}

/** What the approval queue writes. */
export interface ApproveStore {
  loadApprovedBrief(brandId: string): Promise<{ id: string; body: BrandBrief } | null>;
  loadItem(itemId: string): Promise<{ item: BrandItem; brand: Brand; projectStatus: ProjectState | null } | null>;
  loadScript(projectId: string): Promise<{ scriptId: string; lines: ScriptLine[]; approvedAt: string | null } | null>;
  loadHooks(projectId: string): Promise<Hook[]>;
  saveLines(scriptId: string, lines: ScriptLine[]): Promise<boolean>;
  /** Stamps `approved_at` on a script that has none. False if it was already approved (a double click). */
  approveScript(scriptId: string): Promise<boolean>;
  updateHook(projectId: string, letter: HookLetter, patch: { spoken: string; on_screen: string }): Promise<void>;
  markHookApproved(projectId: string, letter: HookLetter): Promise<void>;
  setProjectVoice(projectId: string, voiceId: string): Promise<void>;
  /** The style one video is made in, when the founder picked another than the brand's. Only before its script is approved. */
  setProjectStyle(projectId: string, styleVersionId: string): Promise<void>;
  transition(itemId: string, from: ItemStatus | readonly ItemStatus[], patch: ItemPatch): Promise<boolean>;
}

/** What the monthly report reads and writes. */
export interface ReportStore {
  loadBrand(brandId: string): Promise<Brand>;
  loadApprovedBrief(brandId: string): Promise<{ id: string; body: BrandBrief } | null>;
  /** Items that were planned in the month, posted or not, with the numbers their posts had. */
  loadMonth(brandId: string, month: string): Promise<{ planned: number; posts: MonthPost[] }>;
  /** Followers on the first of this month and on the last day (or the nearest we have). */
  followerRange(accountId: string | null, month: string): Promise<{ start: number | null; end: number | null }>;
  saveReport(brandId: string, month: string, stats: ReportStats, narrative: ReportNarrative | null): Promise<void>;
}

/** A post made in the month, with its lifetime numbers at the end of the month and just before it started. */
export type MonthPost = Pick<PostStats, "item_id" | "title" | "kind" | "pillar" | "hook_spoken" | "hook_formula" | "posted_at"> & {
  end: { views: number; likes: number; shares: number; saves: number; comments: number } | null;
  before: { views: number; likes: number; shares: number; saves: number; comments: number } | null;
  isDryRun: boolean;
};

/** What the daily numbers sync reads and writes. */
export interface MetricsStore {
  /** Posts made since `since` on accounts that are connected, with the account to ask about each. */
  listPostsToSync(since: Date): Promise<{ postId: string; externalId: string; accountId: string }[]>;
  /** Accounts brands post to, once each. */
  listAccounts(): Promise<string[]>;
  loadAccount(accountId: string): Promise<PublishAccount | null>;
  expireAccount(accountId: string): Promise<void>;
  /** Lifetime totals as of `date` (`YYYY-MM-DD`). One row per post per day: a second sync that day replaces the first. */
  saveMetrics(postId: string, date: string, totals: { views: number; likes: number; comments: number; shares: number; saves: number }): Promise<void>;
  saveFollowers(accountId: string, date: string, followers: number): Promise<void>;
}
