import "server-only";
import { staleJobError } from "@lore/brand";
import {
  BrandBriefSchema,
  BrandItemSchema,
  BrandSchema,
  HookLetterSchema,
  ReportNarrativeSchema,
  ReportStatsSchema,
  ScriptBodySchema,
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

type Client = Awaited<ReturnType<typeof createClient>>;

const fail = (what: string, e: { message: string }): never => {
  throw new Error(`${what}: ${e.message}`);
};

export type BriefVersion = { id: string; version: number; status: "draft" | "approved"; body: BrandBrief; approvedAt: string | null };

export type JobView = Pick<BrandJob, "id" | "kind" | "status" | "error" | "created_at" | "started_at" | "finished_at">;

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
    .select("id, kind, status, error, created_at, started_at, finished_at")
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

  const [scripts, hooks] = projectIds.length
    ? await Promise.all([
        supabase.from("scripts").select("project_id, version, body").in("project_id", projectIds).order("version", { ascending: false }),
        supabase.from("hooks").select("project_id, letter, formula, spoken, on_screen, score").in("project_id", projectIds).order("letter"),
      ])
    : [{ data: [], error: null }, { data: [], error: null }];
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

export async function loadStyleChoices(supabase: Client) {
  const { data, error } = await supabase.from("style_gallery").select("id, name, creator").order("name");
  if (error) fail("styles query failed", error);
  return data ?? [];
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
