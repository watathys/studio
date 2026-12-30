import type { TeamWork, VideoResults } from "@lore/shared";
import { randomUUID } from "node:crypto";
import type { Brand, BrandAccount, BrandBrief, BriefSource, ReadingNote, BrandItem, ItemPost, ItemPostStatus, Platform, PostOptions, ContentKind, Hook, HookLetter, ReportNarrative, ReportStats, ScriptLine } from "@lore/shared";
import { isDryRunId, type PublishAccount } from "../publish/adapter";
import type { BriefStore } from "../engine/brief";
import type { JobRecord, JobStore } from "../engine/job";
import type { Find, FindsStore, NewFind } from "../engine/finds";
import type { ScheduleStore } from "../engine/schedule";
import { sumTotals } from "../supabase/item-posts";
import type {
  IdeaStore,
  NewIdea,
  ItemPatch,
  ItemStatus,
  JobState,
  MetricsStore,
  MonthPost,
  MoveStore,
  NewProject,
  PostFacts,
  PostPatch,
  PostStore,
  ProjectDraft,
  ProjectState,
  ReportStore,
  ScriptStore,
  StyleInfo,
  VideoFacts,
  VideoStore,
} from "../engine/store";

type Metrics = { views: number; likes: number; comments: number; shares: number; saves: number };
type Project = NewProject & { id: string; status: ProjectState; voiceRunId: string | null; version: number | null; openNotes: string[]; scripts: { id: string; version: number; lines: ScriptLine[]; approvedAt: string | null }[]; hooks: (Hook & { approved: boolean })[] };
type Render = { id: string; projectId: string; kind: "draft" | "final"; hook: HookLetter; status: "queued" | "running" | "succeeded" | "failed"; error: string | null; createdAt: Date };
type QaJob = { projectId: string; kind: "draft" | "final"; status: JobState; flagged: number; createdAt: Date };
type Post = { id: string; renderId: string; accountId: string; externalId: string; isTrial: boolean; postedAt: Date };

/**
 * All of brand mode's storage in memory, for tests and for trying the flow with no database. It behaves like the
 * Supabase store where it matters: conditional transitions, one claim per post, snapshots per day.
 */
export class MemoryBrandStore implements JobStore, BriefStore, MoveStore, PostStore, ScriptStore, IdeaStore, VideoStore, ScheduleStore, ReportStore, MetricsStore, FindsStore {
  brands = new Map<string, Brand>();
  briefs: { id: string; brandId: string; version: number; body: BrandBrief; approved: boolean }[] = [];
  items = new Map<string, BrandItem>();
  projects = new Map<string, Project>();
  renders: Render[] = [];
  qaJobs: QaJob[] = [];
  posts: Post[] = [];
  itemPosts = new Map<string, ItemPost>();
  brandAccounts: Pick<BrandAccount, "brand_id" | "platform" | "social_account_id">[] = [];
  accounts = new Map<string, PublishAccount & { expired?: boolean }>();
  metrics: { postId: string; date: string; totals: Metrics }[] = [];
  followers: { accountId: string; date: string; followers: number }[] = [];
  reports = new Map<string, { stats: ReportStats; narrative: ReportNarrative | null }>();
  nextIdeas = new Map<string, { kind: ContentKind; pillar: number; idea: string; hook_angle: string }[]>();
  styles = new Map<string, StyleInfo>();
  savedFinds: (NewFind & Find & { brandId: string; createdAt: Date; usedAt: Date | null })[] = [];
  voiceStarts: { projectId: string; scriptId: string; voiceId: string }[] = [];
  adStarts: string[] = [];

  constructor(public clock: () => Date = () => new Date()) {}

  // ---- setup helpers used by tests ----
  addBrand(brand: Brand) {
    this.brands.set(brand.id, brand);
  }
  addBrief(brandId: string, body: BrandBrief, approved = true) {
    const id = randomUUID();
    this.briefs.push({ id, brandId, version: this.briefs.filter((b) => b.brandId === brandId).length + 1, body, approved });
    return id;
  }
  addAccount(a: PublishAccount, link?: { brandId: string; platform: Platform }) {
    this.accounts.set(a.id, a);
    if (link) this.brandAccounts.push({ brand_id: link.brandId, platform: link.platform, social_account_id: a.id });
  }

  // ---- jobs ----
  jobs = new Map<string, JobRecord & { status: "queued" | "running" | "succeeded" | "failed"; result?: unknown; error?: string }>();
  addJob(job: Omit<JobRecord, "id">) {
    const id = randomUUID();
    this.jobs.set(id, { ...job, id, status: "queued" });
    return id;
  }
  async claim(jobId: string) {
    const j = this.jobs.get(jobId);
    if (!j || j.status !== "queued") return null;
    j.status = "running";
    return j;
  }
  async finish(jobId: string, outcome: { status: "succeeded"; result: unknown } | { status: "failed"; error: string }) {
    const j = this.jobs.get(jobId)!;
    Object.assign(j, outcome);
  }

  // ---- the script team ----
  pastResults = new Map<string, VideoResults>();
  async loadEarlierHooks(brandId: string) {
    return [...this.items.values()].filter((i) => i.brand_id === brandId && i.hook_spoken).sort((x, y) => y.updated_at.localeCompare(x.updated_at)).map((i) => i.hook_spoken!);
  }
  /** Every save, in order. */
  progress = new Map<string, TeamWork[]>();
  async loadPastResults(brandId: string) {
    return this.pastResults.get(brandId) ?? null;
  }
  async saveProgress(jobId: string, work: TeamWork) {
    this.progress.set(jobId, [...(this.progress.get(jobId) ?? []), work]);
  }

  // ---- the brief ----
  installations = new Map<string, number>();
  async githubInstallationNumber(installationId: string) {
    return this.installations.get(installationId) ?? null;
  }
  readingNotes = new Map<string, ReadingNote>();
  async latestCorrections(brandId: string) {
    return this.briefs.filter((b) => b.brandId === brandId).at(-1)?.body.corrections ?? [];
  }
  async saveDraftBrief(brandId: string, body: BrandBrief, _sources: BriefSource[], note: ReadingNote) {
    const id = this.addBrief(brandId, body, false);
    this.readingNotes.set(id, note);
    return { id, version: this.briefs.filter((b) => b.brandId === brandId).length };
  }

  // ---- shared reads ----
  async loadBrand(brandId: string): Promise<Brand> {
    const b = this.brands.get(brandId);
    if (!b) throw new Error("no such brand");
    return b;
  }
  async loadApprovedBrief(brandId: string) {
    const b = [...this.briefs].reverse().find((x) => x.brandId === brandId && x.approved);
    return b ? { id: b.id, body: b.body } : null;
  }

  // ---- items ----
  private touch(item: BrandItem, patch: ItemPatch): BrandItem {
    const next = { ...item, ...patch, updated_at: this.clock().toISOString() } as BrandItem;
    this.items.set(item.id, next);
    return next;
  }
  async transition(itemId: string, from: ItemStatus | readonly ItemStatus[], patch: ItemPatch): Promise<boolean> {
    const item = this.items.get(itemId);
    const allowed = Array.isArray(from) ? from : [from];
    if (!item || !(allowed as readonly string[]).includes(item.status)) return false;
    this.touch(item, patch);
    return true;
  }
  async loadItems(brandId: string, ids: readonly string[]) {
    return ids.flatMap((id) => (this.items.get(id)?.brand_id === brandId ? [this.items.get(id)!] : []));
  }
  async listToWrite(brandId: string) {
    return [...this.items.values()].filter((i) => i.brand_id === brandId && i.status === "scripting" && i.note === null).sort((a, b) => a.updated_at.localeCompare(b.updated_at));
  }
  async listSuggested(brandId: string) {
    return [...this.items.values()].filter((i) => i.brand_id === brandId).sort((a, b) => a.slot - b.slot);
  }
  async insertIdeas(brandId: string, briefId: string, rows: NewIdea[]) {
    const now = this.clock().toISOString();
    for (const r of rows) {
      const id = randomUUID();
      this.items.set(id, {
        id, brand_id: brandId, brief_id: briefId, slot: r.slot, scheduled_for: null, kind: r.idea.kind, pillar: r.idea.pillar,
        title: r.idea.title, idea: r.idea.idea, hook_draft: r.idea.notes, length_s: r.length_s, founder_note: r.founder_note, purpose: r.purpose, status: "idea", revision_rounds: 0,
        project_id: null, chosen_hook: null, hook_spoken: null, hook_formula: null, caption: "", final_render_id: null, final_started_at: null,
        post_id: null, note: null, posted_at: null, created_at: now, updated_at: now,
      });
    }
    return rows.length;
  }
  async latestNextIdeas(brandId: string) {
    return this.nextIdeas.get(brandId) ?? [];
  }

  // ---- finds ----
  async newestFind(brandId: string) {
    return this.savedFinds.filter((f) => f.brandId === brandId).at(-1)?.createdAt ?? null;
  }
  async listFinds(brandId: string, now: Date): Promise<Find[]> {
    return this.savedFinds.filter((f) => f.brandId === brandId && !f.usedAt && f.keepUntil > now).map(({ id, about, quote }) => ({ id, about, quote }));
  }
  async saveFinds(brandId: string, finds: readonly NewFind[]) {
    this.savedFinds.push(...finds.map((f) => ({ ...f, id: randomUUID(), brandId, createdAt: this.clock(), usedAt: null })));
    return finds.length;
  }
  async markFindsUsed(ids: readonly string[], now: Date) {
    this.savedFinds = this.savedFinds.map((f) => (ids.includes(f.id) ? { ...f, usedAt: now } : f));
  }

  // ---- projects (week) ----
  async createProject(p: NewProject) {
    const id = randomUUID();
    this.projects.set(id, { ...p, id, status: "draft", voiceRunId: null, version: null, openNotes: [], scripts: [], hooks: [] });
    return id;
  }
  async linkProject(itemId: string, projectId: string) {
    const item = this.items.get(itemId);
    if (!item || item.project_id || item.status !== "scripting") return false;
    this.touch(item, { project_id: projectId });
    return true;
  }
  async deleteProject(projectId: string) {
    this.projects.delete(projectId);
  }
  async styleInfo(styleVersionId: string | null) {
    return (styleVersionId && this.styles.get(styleVersionId)) || { slug: "default", guide: undefined };
  }
  async loadDraft(projectId: string): Promise<ProjectDraft | null> {
    const p = this.projects.get(projectId);
    if (!p) return null;
    return { projectId, scriptId: p.scripts.at(-1)?.id ?? null, hasHooks: p.hooks.length > 0 };
  }
  async saveDraft(projectId: string, lines: ScriptLine[], hooks: Hook[]) {
    const p = this.projects.get(projectId)!;
    p.scripts.push({ id: randomUUID(), version: p.scripts.length + 1, lines, approvedAt: null });
    p.hooks = hooks.map((h) => ({ ...h, approved: false }));
    p.status = "scripting";
  }
  async loadScriptLines(projectId: string) {
    return this.projects.get(projectId)?.scripts.at(-1)?.lines ?? [];
  }
  async loadHooks(projectId: string) {
    return (this.projects.get(projectId)?.hooks ?? []).map(({ approved: _a, ...h }) => h);
  }

  // ---- one video ----
  async loadItem(itemId: string) {
    const item = this.items.get(itemId);
    if (!item) return null;
    return { item, brand: this.brands.get(item.brand_id)! };
  }
  async itemOfProject(projectId: string) {
    return [...this.items.values()].find((i) => i.project_id === projectId) ?? null;
  }
  async setProjectStatus(projectId: string, status: ProjectState) {
    this.projects.get(projectId)!.status = status;
  }
  async openNotes(projectId: string) {
    const p = this.projects.get(projectId)!;
    return p.version === null ? null : { version: p.version, ids: p.openNotes };
  }
  async stepsDone(projectId: string) {
    const p = this.projects.get(projectId);
    if (!p) return null;
    const script = [...p.scripts].reverse().find((s) => s.approvedAt);
    return { script: script && p.voiceId ? { id: script.id, voiceId: p.voiceId } : null, voiceRunId: p.voiceRunId, hasPlan: p.version !== null };
  }
  async loadScript(projectId: string) {
    const s = this.projects.get(projectId)?.scripts.at(-1);
    return s ? { scriptId: s.id, lines: s.lines, approvedAt: s.approvedAt } : null;
  }
  async saveLines(scriptId: string, lines: ScriptLine[]) {
    for (const p of this.projects.values()) {
      const s = p.scripts.find((x) => x.id === scriptId);
      if (s && !s.approvedAt) {
        s.lines = lines;
        return true;
      }
    }
    return false;
  }
  async approveScript(scriptId: string) {
    for (const p of this.projects.values()) {
      const s = p.scripts.find((x) => x.id === scriptId);
      if (s && !s.approvedAt) {
        s.approvedAt = this.clock().toISOString();
        return true;
      }
    }
    return false;
  }
  async saveHooks(projectId: string, hooks: Hook[]) {
    this.projects.get(projectId)!.hooks = hooks.map((h) => ({ ...h, approved: false }));
  }
  async updateHook(projectId: string, letter: HookLetter, patch: { spoken: string; on_screen: string }) {
    const h = this.projects.get(projectId)?.hooks.find((x) => x.letter === letter);
    if (h) Object.assign(h, patch);
  }
  async markHookApproved(projectId: string, letter: HookLetter) {
    const h = this.projects.get(projectId)?.hooks.find((x) => x.letter === letter);
    if (h) h.approved = true;
  }
  async setProjectVoice(projectId: string, voiceId: string) {
    const p = this.projects.get(projectId)!;
    p.voiceId = voiceId;
    p.status = "voicing";
  }
  async loadProjectStyle(projectId: string) {
    return this.projects.get(projectId)?.styleVersionId ?? null;
  }
  async setProjectStyle(projectId: string, styleVersionId: string) {
    this.projects.get(projectId)!.styleVersionId = styleVersionId;
  }
  startSpecAd = async (projectId: string) => void this.adStarts.push(projectId);
  startVoice = async (projectId: string, scriptId: string, voiceId: string) => {
    this.voiceStarts.push({ projectId, scriptId, voiceId });
  };

  // ---- videos being made ----
  async listVideosInWork(): Promise<VideoFacts[]> {
    return [...this.items.values()].filter((i) => i.status === "approved" || i.status === "rendering").map((item) => {
      const project = item.project_id ? this.projects.get(item.project_id) : undefined;
      const since = item.final_started_at ? Date.parse(item.final_started_at) : Infinity;
      const newest = <T extends { createdAt: Date }>(rows: T[]) => rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
      const render = newest(this.renders.filter((r) => r.projectId === item.project_id && r.kind === "final" && r.hook === item.chosen_hook && r.createdAt.getTime() >= since));
      const qa = newest(this.qaJobs.filter((q) => q.projectId === item.project_id && q.kind === "final" && q.createdAt.getTime() >= since));
      return {
        item,
        project: project ? { status: project.status } : null,
        finalRender: render ? { id: render.id, status: render.status } : null,
        finalQa: qa ? { status: qa.status, flagged: qa.flagged } : null,
      };
    });
  }

  // ---- scheduling and posting (what the SQL functions do) ----
  private readonly halfSent = new Map<string, string>();
  private dropPost(p: ItemPost): void {
    if (p.publish_token) this.halfSent.set(`${p.item_id}:${p.social_account_id}`, p.publish_token);
    this.itemPosts.delete(p.id);
  }
  private postsOf(itemId: string) {
    return [...this.itemPosts.values()].filter((p) => p.item_id === itemId);
  }
  private touchPost(post: ItemPost, patch: Partial<ItemPost>): ItemPost {
    const next = { ...post, ...patch, updated_at: this.clock().toISOString() };
    this.itemPosts.set(post.id, next);
    return next;
  }
  async connectedPlatforms(brandId: string) {
    return this.brandAccounts.filter((a) => a.brand_id === brandId && !this.accounts.get(a.social_account_id)?.expired).map((a) => a.platform);
  }
  async schedule(itemId: string, when: Date, posts: { platform: Platform; options: PostOptions }[]) {
    const item = this.items.get(itemId);
    if (!item || (item.status !== "finished" && item.status !== "scheduled") || this.postsOf(itemId).some((p) => p.status === "posting")) return false;
    for (const p of this.postsOf(itemId)) if (p.status !== "posted") this.dropPost(p);
    const now = this.clock().toISOString();
    for (const { platform, options } of posts) {
      const account = this.brandAccounts.find((a) => a.brand_id === item.brand_id && a.platform === platform);
      if (!account || this.postsOf(itemId).some((p) => p.platform === platform)) continue;
      const id = randomUUID();
      const half = `${itemId}:${account.social_account_id}`;
      const token = this.halfSent.get(half) ?? null;
      this.halfSent.delete(half);
      this.itemPosts.set(id, {
        id, item_id: itemId, brand_id: item.brand_id, platform, social_account_id: account.social_account_id, status: "scheduled", options,
        publish_token: token, attempts: 0, note: null, post_id: null, posted_at: null, created_at: now, updated_at: now,
      });
    }
    this.items.set(itemId, { ...item, status: "scheduled", scheduled_for: when.toISOString(), note: null });
    return true;
  }
  async unschedule(itemId: string) {
    const item = this.items.get(itemId);
    if (item?.status !== "scheduled" || this.postsOf(itemId).some((p) => p.status === "posting" || p.status === "posted")) return false;
    for (const p of this.postsOf(itemId)) this.dropPost(p);
    this.items.set(itemId, { ...item, status: "finished", scheduled_for: null });
    return true;
  }
  async markPosted(itemId: string, at: Date) {
    if (this.postsOf(itemId).length > 0) return false;
    return this.transition(itemId, "scheduled", { status: "posted", posted_at: at.toISOString() });
  }
  async listPosts(): Promise<PostFacts[]> {
    return [...this.itemPosts.values()]
      .filter((p) => p.status === "scheduled" || p.status === "posting")
      .map((post) => ({ post, item: this.items.get(post.item_id)!, trial: this.brands.get(post.brand_id)!.post_trial }));
  }
  async claimPost(postId: string, staleBefore: Date) {
    const post = this.itemPosts.get(postId);
    if (!post) return null;
    const stale = post.status === "posting" && Date.parse(post.updated_at) < staleBefore.getTime();
    if (post.status !== "scheduled" && !stale) return null;
    return this.touchPost(post, { status: "posting", attempts: post.attempts + 1 });
  }
  async changePost(postId: string, from: ItemPostStatus, patch: PostPatch, attempt?: number) {
    const post = this.itemPosts.get(postId);
    if (!post || post.status !== from || (attempt !== undefined && post.attempts !== attempt)) return false;
    this.touchPost(post, patch);
    return true;
  }
  async signedVideoUrl(renderId: string, _expiresInS: number) {
    return `https://files.test/${renderId}.mp4?sig=test`;
  }
  async loadAccount(accountId: string) {
    const a = this.accounts.get(accountId);
    return a && !a.expired ? a : null;
  }
  async expireAccount(accountId: string) {
    const a = this.accounts.get(accountId);
    if (a) a.expired = true;
  }
  async recordPost(args: { postId: string; renderId: string; externalId: string; isTrial: boolean; postedAt: Date }) {
    const post = this.itemPosts.get(args.postId)!;
    if (post.post_id) return;
    const id = randomUUID();
    this.posts.push({ id, renderId: args.renderId, accountId: post.social_account_id!, externalId: args.externalId, isTrial: args.isTrial, postedAt: args.postedAt });
    const posted_at = args.postedAt.toISOString();
    this.touchPost(post, { status: "posted", post_id: id, posted_at, publish_token: null, note: null });
    const item = this.items.get(post.item_id)!;
    const done = this.postsOf(item.id).every((p) => p.status === "posted");
    this.items.set(item.id, { ...item, post_id: item.post_id ?? id, posted_at: item.posted_at ?? posted_at, status: done ? "posted" : item.status });
    if (done && item.project_id) this.projects.get(item.project_id)!.status = "posted";
  }

  // ---- metrics ----
  async listPostsToSync(since: Date) {
    return this.posts.filter((p) => p.postedAt >= since).map((p) => ({ postId: p.id, externalId: p.externalId, accountId: p.accountId }));
  }
  async listAccounts() {
    return [...new Set(this.brandAccounts.map((a) => a.social_account_id))];
  }
  async saveMetrics(postId: string, date: string, totals: Metrics) {
    this.metrics = this.metrics.filter((m) => !(m.postId === postId && m.date === date));
    this.metrics.push({ postId, date, totals });
  }
  async saveFollowers(accountId: string, date: string, followers: number) {
    this.followers = this.followers.filter((f) => !(f.accountId === accountId && f.date === date));
    this.followers.push({ accountId, date, followers });
  }

  // ---- report ----
  async loadMonth(brandId: string, month: string) {
    const start = Date.parse(`${month}T00:00:00Z`);
    const d = new Date(start);
    const end = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
    const items = [...this.items.values()].filter((i) => i.brand_id === brandId);
    const planned = items.filter((i) => i.scheduled_for && Date.parse(i.scheduled_for) >= start && Date.parse(i.scheduled_for) < end).length;
    const endDay = new Date(end - 86_400_000).toISOString().slice(0, 10);
    const posts = items.flatMap((i): MonthPost[] => {
      const mine = this.postsOf(i.id).flatMap((ip) => this.posts.find((p) => p.id === ip.post_id) ?? []).filter((p) => p.postedAt.getTime() >= start && p.postedAt.getTime() < end);
      if (mine.length === 0) return [];
      const newest = (postId: string, until: (date: string) => boolean) =>
        this.metrics.filter((m) => m.postId === postId && until(m.date)).sort((a, b) => b.date.localeCompare(a.date))[0]?.totals ?? [];
      return [{
        item_id: i.id, title: i.title, kind: i.kind, pillar: i.pillar, hook_spoken: i.hook_spoken, hook_formula: i.hook_formula,
        posted_at: mine[0]!.postedAt.toISOString(),
        end: sumTotals(mine.flatMap((p) => newest(p.id, (d) => d <= endDay))),
        before: sumTotals(mine.flatMap((p) => newest(p.id, (d) => d < month))),
        isDryRun: mine.every((p) => isDryRunId(p.externalId)),
      }];
    });
    return { planned, posts };
  }
  async followerRange(brandId: string, month: string) {
    const accountId = this.brandAccounts.find((a) => a.brand_id === brandId)?.social_account_id;
    if (!accountId) return { start: null, end: null };
    const inMonth = this.followers.filter((f) => f.accountId === accountId && f.date.slice(0, 7) === month.slice(0, 7)).sort((a, b) => a.date.localeCompare(b.date));
    return { start: inMonth[0]?.followers ?? null, end: inMonth.at(-1)?.followers ?? null };
  }
  async saveReport(brandId: string, month: string, stats: ReportStats, narrative: ReportNarrative | null) {
    this.reports.set(`${brandId}:${month}`, { stats, narrative });
  }
}
