import "server-only";
import { needsFounderNote, staleJobError } from "@lore/brand";
import {
  BrandBriefSchema,
  BrandItemSchema,
  BrandSchema,
  HookLetterSchema,
  ReportNarrativeSchema,
  ReportStatsSchema,
  ScriptBodySchema,
  WeekJobPayloadSchema,
  type BrandBrief,
  type BrandItem,
  type BrandJob,
  type Hook,
  type ReportNarrative,
  type ReportStats,
  type ScriptLine,
} from "@lore/shared";
import { RENDER_BUCKET } from "@lore/shared";
import { createAdminClient } from "@/lib/supabase/admin";
import type { createClient } from "@/lib/supabase/server";
import { offeredStyles } from "@lore/renderer/style-data";

type Client = Awaited<ReturnType<typeof createClient>>;

const fail = (what: string, e: { message: string }): never => {
  throw new Error(`${what}: ${e.message}`);
};

export type BriefVersion = { id: string; version: number; status: "draft" | "approved"; body: BrandBrief; approvedAt: string | null };

export type JobView = Pick<BrandJob, "id" | "kind" | "status" | "error" | "payload" | "created_at" | "started_at" | "finished_at">;

export async function listBrands(supabase: Client) {
  const { data, error } = await supabase.from("brands").select("*").order("created_at", { ascending: false });
  if (error) fail("brands query failed", error);
  const brands = (data ?? []).map((b) => BrandSchema.parse(b));
  if (!brands.length) return [];

  const { data: items, error: itemsError } = await supabase
    .from("brand_items")
    .select("brand_id, status, scheduled_for")
    .in("brand_id", brands.map((b) => b.id))
    .in("status", ["in_review", "needs_attention", "failed", "scheduled"]);
  if (itemsError) fail("items query failed", itemsError);

  return brands.map((brand) => {
    const mine = (items ?? []).filter((i) => i.brand_id === brand.id);
    return {
      brand,
      inReview: mine.filter((i) => i.status === "in_review").length,
      needsYou: mine.filter((i) => i.status === "needs_attention" || i.status === "failed").length,
      nextPost: mine.filter((i) => i.status === "scheduled").map((i) => i.scheduled_for).sort()[0] ?? null,
    };
  });
}

export async function loadBriefs(supabase: Client, brandId: string): Promise<BriefVersion[]> {
  const { data, error } = await supabase
    .from("brand_briefs")
    .select("id, version, status, body, approved_at")
    .eq("brand_id", brandId)
    .order("version", { ascending: false })
    .limit(20);
  if (error) fail("briefs query failed", error);
  return (data ?? []).flatMap((r) => {
    const body = BrandBriefSchema.safeParse(r.body);
    return body.success ? [{ id: r.id, version: r.version, status: r.status, body: body.data, approvedAt: r.approved_at }] : [];
  });
}

/**
 * Jobs that are running now, plus the newest finished one of each kind (so a failure stays visible until it is retried).
 * A job that will never finish (its task was never picked up, or died) counts as failed here, so the page offers a
 * retry instead of saying "working" forever. The retry clears it in the database (see enqueueBrandJob).
 */
export async function loadJobs(supabase: Client, brandId: string, now = new Date()): Promise<{ active: JobView[]; lastFailed: JobView[] }> {
  const { data, error } = await supabase
    .from("brand_jobs")
    .select("id, kind, status, error, payload, created_at, started_at, finished_at")
    .eq("brand_id", brandId)
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) fail("jobs query failed", error);
  const rows = ((data ?? []) as JobView[]).map((j): JobView => {
    const stale = staleJobError(j, now);
    return stale ? { ...j, status: "failed", error: stale } : j;
  });
  const newestOfKind = new Map<string, JobView>();
  for (const j of rows) if (!newestOfKind.has(j.kind)) newestOfKind.set(j.kind, j);
  return {
    active: rows.filter((j) => j.status === "queued" || j.status === "running"),
    lastFailed: [...newestOfKind.values()].filter((j) => j.status === "failed"),
  };
}

export async function loadAccount(supabase: Client, accountId: string | null) {
  if (!accountId) return null;
  const { data, error } = await supabase.from("social_accounts").select("id, handle, status").eq("id", accountId).maybeSingle();
  if (error) fail("account query failed", error);
  return data;
}

export async function loadItems(supabase: Client, brandId: string): Promise<BrandItem[]> {
  const { data, error } = await supabase.from("brand_items").select("*").eq("brand_id", brandId).order("scheduled_for").limit(400);
  if (error) fail("calendar query failed", error);
  return (data ?? []).map((i) => BrandItemSchema.parse(i));
}

export type QueueEntry = {
  item: BrandItem;
  projectId: string | null;
  lines: ScriptLine[];
  hooks: Hook[];
  videoUrl: string | null;
  /** The gallery style this video is made in now (the brand's, unless the founder picked another). */
  styleId: string | null;
};

/** Videos waiting for the founder: scripts to approve, and the ones that stopped. */
export async function loadQueue(supabase: Client, brandId: string): Promise<{ review: QueueEntry[]; stopped: QueueEntry[] }> {
  const { data, error } = await supabase
    .from("brand_items")
    .select("*")
    .eq("brand_id", brandId)
    .in("status", ["in_review", "needs_attention", "failed"])
    .order("scheduled_for");
  if (error) fail("queue query failed", error);
  const items = (data ?? []).map((i) => BrandItemSchema.parse(i));
  const projectIds = items.flatMap((i) => (i.project_id ? [i.project_id] : []));

  const [scripts, hooks, styleOf] = projectIds.length
    ? await Promise.all([
        supabase.from("scripts").select("project_id, version, body").in("project_id", projectIds).order("version", { ascending: false }),
        supabase.from("hooks").select("project_id, letter, formula, spoken, on_screen, score").in("project_id", projectIds).order("letter"),
        projectStyles(supabase, projectIds),
      ])
    : [{ data: [], error: null }, { data: [], error: null }, new Map<string, string>()];
  if (scripts.error) fail("scripts query failed", scripts.error);
  if (hooks.error) fail("hooks query failed", hooks.error);

  const entries = items.map((item): QueueEntry => {
    const script = (scripts.data ?? []).find((s) => s.project_id === item.project_id); // newest first
    const body = ScriptBodySchema.safeParse(script?.body);
    return {
      item,
      projectId: item.project_id,
      lines: body.success ? body.data : [],
      hooks: (hooks.data ?? []).flatMap((h) => {
        const letter = HookLetterSchema.safeParse(h.letter);
        return h.project_id === item.project_id && letter.success
          ? [{ letter: letter.data, formula: h.formula, spoken: h.spoken, on_screen: h.on_screen, score: h.score ?? 1 }]
          : [];
      }),
      videoUrl: null,
      styleId: (item.project_id && styleOf.get(item.project_id)) || null,
    };
  });
  const stopped = entries.filter((e) => e.item.status !== "in_review");
  await attachVideos(supabase, stopped);
  return { review: entries.filter((e) => e.item.status === "in_review"), stopped };
}

export type ReportView = { period: string; stats: ReportStats; narrative: ReportNarrative | null; createdAt: string };

export async function loadReports(supabase: Client, brandId: string): Promise<ReportView[]> {
  const { data, error } = await supabase.from("brand_reports").select("period, stats, narrative, created_at").eq("brand_id", brandId).order("period", { ascending: false }).limit(12);
  if (error) fail("reports query failed", error);
  return (data ?? []).flatMap((r) => {
    const stats = ReportStatsSchema.safeParse(r.stats);
    if (!stats.success) return [];
    const narrative = ReportNarrativeSchema.safeParse(r.narrative);
    return [{ period: r.period, stats: stats.data, narrative: narrative.success ? narrative.data : null, createdAt: r.created_at }];
  });
}

/** The styles a brand can pick: only ones the renderer can draw (see offeredStyles). */
export async function loadStyleChoices(supabase: Client) {
  const { data, error } = await supabase.from("style_gallery").select("id, slug, name, creator, preview_url").order("name");
  if (error) fail("styles query failed", error);
  return offeredStyles((data ?? []).flatMap((r) => (r.slug ? [{ ...r, slug: r.slug }] : [])));
}

/** Which gallery style each project is made in. */
async function projectStyles(supabase: Client, projectIds: string[]): Promise<Map<string, string>> {
  const { data: projects, error } = await supabase.from("projects").select("id, style_version_id").in("id", projectIds);
  if (error) fail("projects query failed", error);
  const versionIds = [...new Set((projects ?? []).flatMap((p) => (p.style_version_id ? [p.style_version_id] : [])))];
  if (!versionIds.length) return new Map();
  const { data: versions, error: vError } = await createAdminClient().from("style_versions").select("id, style_id").in("id", versionIds);
  if (vError) fail("style versions query failed", vError);
  const styleOfVersion = new Map((versions ?? []).map((v) => [v.id, v.style_id]));
  return new Map((projects ?? []).flatMap((p) => (p.style_version_id && styleOfVersion.has(p.style_version_id) ? [[p.id, styleOfVersion.get(p.style_version_id)!]] : [])));
}

/** A video "Make this week" is still writing: it shows in the queue as a tab that is loading. */
export type WritingItem = Pick<BrandItem, "id" | "title" | "kind" | "scheduled_for">;

/**
 * The ideas the running "Make this week" jobs will write and have not written yet. The same choice the job makes:
 * the named ideas, or every idea due within its days of when it was asked for, less build-in-public clips without a
 * founder's note (those are skipped).
 */
export async function loadWriting(supabase: Client, brandId: string, active: readonly JobView[]): Promise<WritingItem[]> {
  const weeks = active.filter((j) => j.kind === "week").map((j) => ({ job: j, payload: WeekJobPayloadSchema.safeParse(j.payload ?? {}) }));
  if (!weeks.length) return [];
  const { data, error } = await supabase.from("brand_items").select("*").eq("brand_id", brandId).eq("status", "idea").order("scheduled_for");
  if (error) fail("ideas query failed", error);
  const ideas = (data ?? []).map((i) => BrandItemSchema.parse(i)).filter((i) => !needsFounderNote(i));
  const DAY = 86_400_000;
  return ideas
    .filter((i) =>
      weeks.some(({ job, payload }) => {
        const p = payload.success ? payload.data : {};
        if (p.itemIds) return p.itemIds.includes(i.id);
        return Date.parse(i.scheduled_for) < Date.parse(job.created_at) + (p.days ?? 7) * DAY;
      }),
    )
    .map(({ id, title, kind, scheduled_for }) => ({ id, title, kind, scheduled_for }));
}

/** A short-lived link to the finished video, so the founder can look before deciding. */
async function attachVideos(supabase: Client, entries: QueueEntry[]) {
  const ids = entries.flatMap((e) => (e.item.final_render_id ? [e.item.final_render_id] : []));
  if (!ids.length) return;
  const { data } = await supabase.from("renders").select("id, path").in("id", ids);
  const paths = (data ?? []).flatMap((r) => (r.path ? [{ id: r.id, path: r.path }] : []));
  if (!paths.length) return;
  const { data: signed } = await createAdminClient().storage.from(RENDER_BUCKET).createSignedUrls(paths.map((p) => p.path), 3600);
  const urlOf = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
  for (const e of entries) {
    const path = paths.find((p) => p.id === e.item.final_render_id)?.path;
    e.videoUrl = (path && urlOf.get(path)) || null;
  }
}
