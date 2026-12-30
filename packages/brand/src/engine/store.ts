import type {
  Brand,
  BrandBrief,
  BrandItem,
  ContentKind,
  Hook,
  HookLetter,
  ItemPost,
  ItemPostStatus,
  PostStats,
  ReportNarrative,
  ReportStats,
  ScriptLine,
  VideoIdea,
  VideoResults,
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
    | "revision_rounds"
    | "founder_note"
    | "posted_at"
  >
>;

export type JobState = "queued" | "running" | "succeeded" | "failed" | "canceled";
export type ProjectState = "draft" | "scripting" | "voicing" | "planning" | "rendering" | "qa" | "ready" | "posted" | "failed";

/** What the engine needs to know about one video that is being made. */
export type VideoFacts = {
  item: BrandItem;
  project: { status: ProjectState } | null;
  /** The newest final render of the chosen hook made since the final started. */
  finalRender: { id: string; status: "queued" | "running" | "succeeded" | "failed" } | null;
  /** The quality check of that final: its state, and how many problems it left. */
  finalQa: { status: JobState; flagged: number } | null;
};

type Transition = (itemId: string, from: ItemStatus | readonly ItemStatus[], patch: ItemPatch) => Promise<boolean>;

/** What moving videos along reads and writes. */
export interface MoveStore {
  /** Items in approved or rendering, with what is known about each. */
  listVideosInWork(): Promise<VideoFacts[]>;
  /** Changes an item only if it is still in one of the `from` states. False when it has moved on (another run got there first). */
  transition: Transition;
}

/** One post of a scheduled video, with what posting it needs. */
export type PostFacts = {
  post: ItemPost;
  item: Pick<BrandItem, "id" | "title" | "caption" | "status" | "scheduled_for" | "final_render_id">;
  /** Instagram: post as a trial reel. */
  trial: boolean;
};

export type PostPatch = Partial<Pick<ItemPost, "status" | "note" | "publish_token">>;

/** What posting reads and writes. */
export interface PostStore {
  /** Posts that are scheduled or being posted. */
  listPosts(): Promise<PostFacts[]>;
  /**
   * Takes a post in one step: `scheduled`, or `posting` that has been quiet since `staleBefore` (a run that died).
   * Counts the attempt. Null when someone else has it.
   */
  claimPost(postId: string, staleBefore: Date): Promise<ItemPost | null>;
  /** Changes a post only if it still has this status. */
  /** With `attempt`, only while that attempt still has the post: a slow run cannot change what another took over. */
  changePost(postId: string, from: ItemPostStatus, patch: PostPatch, attempt?: number): Promise<boolean>;
  signedVideoUrl(renderId: string, expiresInS: number): Promise<string>;
  loadAccount(accountId: string): Promise<PublishAccount | null>;
  expireAccount(accountId: string): Promise<void>;
  /** Writes the post down. The video is posted, and its project too, once every platform has it. */
  recordPost(args: { postId: string; renderId: string; externalId: string; isTrial: boolean; postedAt: Date }): Promise<void>;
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

/** What writing scripts reads and writes. */
export interface ScriptStore {
  loadBrand(brandId: string): Promise<Brand>;
  loadApprovedBrief(brandId: string): Promise<{ id: string; body: BrandBrief } | null>;
  /** Approved ideas waiting for a script, first approved first. Not those that went wrong: they wait for the founder. */
  listToWrite(brandId: string): Promise<BrandItem[]>;
  loadItems(brandId: string, ids: readonly string[]): Promise<BrandItem[]>;
  /** The project already made for an item (a half-finished earlier run), if any. */
  loadDraft(projectId: string): Promise<ProjectDraft | null>;
  createProject(project: NewProject): Promise<string>;
  /** Links a new project to its item, only if the item still has none and is still at `scripting`. False if it lost the race. */
  linkProject(itemId: string, projectId: string): Promise<boolean>;
  deleteProject(projectId: string): Promise<void>;
  styleInfo(styleVersionId: string | null): Promise<StyleInfo>;
  /** How the brand's own posts did; before there are any, the results file the founder gave last. Null without either. */
  loadPastResults(brandId: string, now: Date): Promise<VideoResults | null>;
  /** How this brand's newest videos opened, so the next one opens another way. */
  loadEarlierHooks(brandId: string): Promise<string[]>;
  /** Saves a new script version and its hooks (replacing any), and sets the project to `scripting`. */
  saveDraft(projectId: string, lines: ScriptLine[], hooks: Hook[]): Promise<void>;
  loadScriptLines(projectId: string): Promise<ScriptLine[]>;
  loadHooks(projectId: string): Promise<Hook[]>;
  transition: Transition;
}

type LoadItem = (itemId: string) => Promise<{ item: BrandItem; brand: Brand } | null>;

export type NewIdea = Pick<BrandItem, "slot" | "length_s" | "purpose" | "founder_note"> & { idea: VideoIdea };

/** What the ideas step reads and writes. */
export interface IdeaStore {
  loadBrand(brandId: string): Promise<Brand>;
  loadApprovedBrief(brandId: string): Promise<{ id: string; body: BrandBrief } | null>;
  loadItem: LoadItem;
  /** Everything suggested so far, whatever became of it, oldest first. */
  listSuggested(brandId: string): Promise<Pick<BrandItem, "slot" | "kind" | "title" | "purpose">[]>;
  insertIdeas(brandId: string, briefId: string, rows: NewIdea[]): Promise<number>;
  /** What the last report said to make next. */
  latestNextIdeas(brandId: string): Promise<{ kind: ContentKind; pillar: number; idea: string; hook_angle: string }[]>;
  transition: Transition;
}

/** What generating, correcting and finishing one video reads and writes. */
export interface VideoStore {
  loadApprovedBrief(brandId: string): Promise<{ id: string; body: BrandBrief } | null>;
  loadItem: LoadItem;
  itemOfProject(projectId: string): Promise<BrandItem | null>;
  loadScript(projectId: string): Promise<{ scriptId: string; lines: ScriptLine[]; approvedAt: string | null } | null>;
  loadHooks(projectId: string): Promise<Hook[]>;
  saveLines(scriptId: string, lines: ScriptLine[]): Promise<boolean>;
  /** Stamps `approved_at` on a script that has none. False if it was already approved (a double click). */
  approveScript(scriptId: string): Promise<boolean>;
  /** Replaces all hooks of a video: they belong to the version that was picked. */
  saveHooks(projectId: string, hooks: Hook[]): Promise<void>;
  updateHook(projectId: string, letter: HookLetter, patch: { spoken: string; on_screen: string }): Promise<void>;
  markHookApproved(projectId: string, letter: HookLetter): Promise<void>;
  setProjectVoice(projectId: string, voiceId: string): Promise<void>;
  /** The style one video is made in. Null until one is picked. */
  loadProjectStyle(projectId: string): Promise<string | null>;
  /** Only before its script is approved. */
  setProjectStyle(projectId: string, styleVersionId: string): Promise<void>;
  setProjectStatus(projectId: string, status: ProjectState): Promise<void>;
  /** The open notes on the newest version of the video. Null when there is no version. */
  openNotes(projectId: string): Promise<{ version: number; ids: string[] } | null>;
  /** Which steps of making the video are done. Null when the project is gone. */
  stepsDone(projectId: string): Promise<{ script: { id: string; voiceId: string } | null; voiceRunId: string | null; hasPlan: boolean } | null>;
  transition: Transition;
}

/** What the monthly report reads and writes. */
export interface ReportStore {
  loadBrand(brandId: string): Promise<Brand>;
  loadApprovedBrief(brandId: string): Promise<{ id: string; body: BrandBrief } | null>;
  /** Items that were planned in the month, posted or not, with the numbers their posts had. */
  loadMonth(brandId: string, month: string): Promise<{ planned: number; posts: MonthPost[] }>;
  /** Followers over all the brand's accounts, on the first of this month and on the last day (or the nearest we have). */
  followerRange(brandId: string, month: string): Promise<{ start: number | null; end: number | null }>;
  saveReport(brandId: string, month: string, stats: ReportStats, narrative: ReportNarrative | null): Promise<void>;
}

/** A video posted in the month: its lifetime numbers over every platform at the end of the month and just before it started. */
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
