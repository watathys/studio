import { randomUUID } from "node:crypto";
import type { Brand, BrandBrief, BriefSource, ReadingNote, BrandItem, CalendarIdea, ContentKind, Hook, HookLetter, ReportNarrative, ReportStats, ScriptLine } from "@lore/shared";
import { isDryRunId, type PublishAccount } from "../publish/adapter";
import type { BriefStore } from "../engine/brief";
import type { JobRecord, JobStore } from "../engine/job";
import type {
  ApproveStore,
  CalendarStore,
  ItemPatch,
  ItemStatus,
  JobState,
  MetricsStore,
  MonthPost,
  NewProject,
  ProjectDraft,
  ProjectState,
  ReportStore,
  StyleInfo,
  TickStore,
  WeekStore,
  WorkFacts,
} from "../engine/store";

type Metrics = { views: number; likes: number; comments: number; shares: number; saves: number };
type Project = NewProject & { id: string; status: ProjectState; scripts: { id: string; version: number; lines: ScriptLine[]; approvedAt: string | null }[]; hooks: (Hook & { approved: boolean })[] };
type Render = { id: string; projectId: string; kind: "draft" | "final"; hook: HookLetter; status: "queued" | "running" | "succeeded" | "failed"; error: string | null; createdAt: Date };
type QaJob = { projectId: string; kind: "draft" | "final"; status: JobState; flagged: number; createdAt: Date };
type Post = { id: string; renderId: string; accountId: string; externalId: string; isTrial: boolean; postedAt: Date };

/**
 * All of brand mode's storage in memory, for tests and for trying the flow with no database. It behaves like the
 * Supabase store where it matters: conditional transitions, one claim per post, snapshots per day.
 */
export class MemoryBrandStore implements JobStore, BriefStore, TickStore, WeekStore, CalendarStore, ApproveStore, ReportStore, MetricsStore {
  brands = new Map<string, Brand>();
  briefs: { id: string; brandId: string; version: number; body: BrandBrief; approved: boolean }[] = [];
  items = new Map<string, BrandItem>();
  projects = new Map<string, Project>();
  renders: Render[] = [];
  qaJobs: QaJob[] = [];
  posts: Post[] = [];
  accounts = new Map<string, PublishAccount & { expired?: boolean }>();
  metrics: { postId: string; date: string; totals: Metrics }[] = [];
  followers: { accountId: string; date: string; followers: number }[] = [];
  reports = new Map<string, { stats: ReportStats; narrative: ReportNarrative | null }>();
  nextIdeas = new Map<string, { kind: ContentKind; pillar: number; idea: string; hook_angle: string }[]>();
  styles = new Map<string, StyleInfo>();
  voiceStarts: { projectId: string; scriptId: string; voiceId: string }[] = [];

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
  addAccount(a: PublishAccount) {
    this.accounts.set(a.id, a);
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

  // ---- the brief ----
  installations = new Map<string, number>();
  async githubInstallationNumber(installationId: string) {
    return this.installations.get(installationId) ?? null;
  }
  readingNotes = new Map<string, ReadingNote>();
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
  async listIdeasDueBefore(brandId: string, until: Date) {
    return [...this.items.values()]
      .filter((i) => i.brand_id === brandId && i.status === "idea" && Date.parse(i.scheduled_for) < until.getTime())
      .sort((a, b) => a.scheduled_for.localeCompare(b.scheduled_for));
  }
  async listItemsFrom(brandId: string, from: Date) {
    return [...this.items.values()].filter((i) => i.brand_id === brandId && Date.parse(i.scheduled_for) >= from.getTime());
  }
  async deleteIdeas(ids: readonly string[]) {
    let n = 0;
    for (const id of ids) {
      const i = this.items.get(id);
      if (i && i.status === "idea" && !i.project_id) {
        this.items.delete(id);
        n++;
      }
    }
    return n;
  }
  async nextSlotNumber(brandId: string) {
    return Math.max(-1, ...[...this.items.values()].filter((i) => i.brand_id === brandId).map((i) => i.slot)) + 1;
  }
  async insertIdeas(
    brandId: string,
    briefId: string,
    rows: { slot: number; scheduled_for: Date; kind: ContentKind; pillar: number; idea: CalendarIdea; length_s: number }[],
  ) {
    const now = this.clock().toISOString();
    for (const r of rows) {
      const id = randomUUID();
      this.items.set(id, {
        id, brand_id: brandId, brief_id: briefId, slot: r.slot, scheduled_for: r.scheduled_for.toISOString(), kind: r.kind, pillar: r.pillar,
        title: r.idea.title, idea: r.idea.idea, hook_draft: r.idea.hook, length_s: r.length_s, founder_note: "", status: "idea",
        project_id: null, chosen_hook: null, hook_spoken: null, hook_formula: null, caption: "", final_render_id: null, final_started_at: null,
        post_id: null, publish_token: null, attempts: 0, note: null, posted_at: null, created_at: now, updated_at: now,
      });
    }
    return rows.length;
  }
  async latestNextIdeas(brandId: string) {
    return this.nextIdeas.get(brandId) ?? [];
  }

  // ---- projects (week) ----
  async createProject(p: NewProject) {
    const id = randomUUID();
    this.projects.set(id, { ...p, id, status: "draft", scripts: [], hooks: [] });
    return id;
  }
  async linkProject(itemId: string, projectId: string) {
    const item = this.items.get(itemId);
    if (!item || item.project_id || item.status !== "idea") return false;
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
    return { projectId, scriptId: p.scripts.at(-1)?.id ?? null, hasHooks: p.hooks.length === 5 };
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

  // ---- approval ----
  async loadItem(itemId: string) {
    const item = this.items.get(itemId);
    if (!item) return null;
    return { item, brand: this.brands.get(item.brand_id)!, projectStatus: item.project_id ? (this.projects.get(item.project_id)?.status ?? null) : null };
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
  async setProjectStyle(projectId: string, styleVersionId: string) {
    this.projects.get(projectId)!.styleVersionId = styleVersionId;
  }
  startVoice = async (projectId: string, scriptId: string, voiceId: string) => {
    this.voiceStarts.push({ projectId, scriptId, voiceId });
  };

  // ---- the scheduler ----
  async listWork(): Promise<WorkFacts[]> {
    const out: WorkFacts[] = [];
    for (const item of this.items.values()) {
      if (!["approved", "rendering", "scheduled", "posting"].includes(item.status)) continue;
      const brand = this.brands.get(item.brand_id)!;
      const project = item.project_id ? this.projects.get(item.project_id) : undefined;
      const since = item.final_started_at ? Date.parse(item.final_started_at) : Infinity;
      const render = this.renders
        .filter((r) => r.projectId === item.project_id && r.kind === "final" && r.hook === item.chosen_hook && r.createdAt.getTime() >= since)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
      const qa = this.qaJobs
        .filter((q) => q.projectId === item.project_id && q.kind === "final" && q.createdAt.getTime() >= since)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
      out.push({
        item,
        brand,
        project: project ? { status: project.status } : null,
        finalRender: render ? { id: render.id, status: render.status, error: render.error } : null,
        finalQa: qa ? { status: qa.status, flagged: qa.flagged } : null,
      });
    }
    return out;
  }
  async claimPosting(itemId: string, staleBefore: Date) {
    const item = this.items.get(itemId);
    if (!item) return null;
    const stale = item.status === "posting" && Date.parse(item.updated_at) < staleBefore.getTime();
    if (item.status !== "scheduled" && !stale) return null;
    return this.touch(item, { status: "posting", attempts: item.attempts + 1 });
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
  async recordPost(args: { item: BrandItem; renderId: string; accountId: string; externalId: string; isTrial: boolean; postedAt: Date }) {
    const id = randomUUID();
    this.posts.push({ id, renderId: args.renderId, accountId: args.accountId, externalId: args.externalId, isTrial: args.isTrial, postedAt: args.postedAt });
    this.touch(args.item, { status: "posted", posted_at: args.postedAt.toISOString() });
    this.items.set(args.item.id, { ...this.items.get(args.item.id)!, post_id: id });
    if (args.item.project_id) this.projects.get(args.item.project_id)!.status = "posted";
  }

  // ---- metrics ----
  async listPostsToSync(since: Date) {
    return this.posts.filter((p) => p.postedAt >= since).map((p) => ({ postId: p.id, externalId: p.externalId, accountId: p.accountId }));
  }
  async listAccounts() {
    return [...new Set([...this.brands.values()].flatMap((b) => (b.social_account_id ? [b.social_account_id] : [])))];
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
    const planned = items.filter((i) => Date.parse(i.scheduled_for) >= start && Date.parse(i.scheduled_for) < end && i.status !== "skipped").length;
    const posts: MonthPost[] = [];
    for (const i of items) {
      const post = this.posts.find((p) => p.id === i.post_id);
      if (!post || post.postedAt.getTime() < start || post.postedAt.getTime() >= end) continue;
      const snaps = this.metrics.filter((m) => m.postId === post.id).sort((a, b) => a.date.localeCompare(b.date));
      const endDay = new Date(end - 86_400_000).toISOString().slice(0, 10);
      posts.push({
        item_id: i.id, title: i.title, kind: i.kind, pillar: i.pillar, hook_spoken: i.hook_spoken, hook_formula: i.hook_formula,
        posted_at: post.postedAt.toISOString(),
        end: [...snaps].reverse().find((s) => s.date <= endDay)?.totals ?? null,
        before: [...snaps].reverse().find((s) => s.date < month)?.totals ?? null,
        isDryRun: isDryRunId(post.externalId),
      });
    }
    return { planned, posts };
  }
  async followerRange(accountId: string | null, month: string) {
    if (!accountId) return { start: null, end: null };
    const rows = this.followers.filter((f) => f.accountId === accountId).sort((a, b) => a.date.localeCompare(b.date));
    const d = new Date(`${month}T00:00:00Z`);
    const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
    const start = rows.find((r) => r.date >= month && r.date <= last);
    const end = [...rows].reverse().find((r) => r.date >= month && r.date <= last);
    return { start: start?.followers ?? null, end: end?.followers ?? null };
  }
  async saveReport(brandId: string, month: string, stats: ReportStats, narrative: ReportNarrative | null) {
    this.reports.set(`${brandId}:${month}`, { stats, narrative });
  }
}
