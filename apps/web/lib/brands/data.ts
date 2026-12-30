import "server-only";
import { cache } from "react";
import { staleJobError } from "@lore/brand";
import {
  BrandBriefSchema,
  BrandItemSchema,
  BrandSchema,
  ReportNarrativeSchema,
  ReportStatsSchema,
  ScriptJobPayloadSchema,
  type Brand,
  type BrandBrief,
  type BrandItem,
  type BrandJob,
  type ItemStatus,
  type ReportNarrative,
  type ReportStats,
  filmStyles,
} from "@lore/shared";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

const MAX_ITEMS = 500;

const fail = (what: string, e: { message: string }): never => {
  throw new Error(`${what}: ${e.message}`);
};

export type BriefVersion = { id: string; version: number; status: "draft" | "approved"; body: BrandBrief; approvedAt: string | null };

export type JobView = Pick<BrandJob, "id" | "kind" | "status" | "error" | "payload" | "created_at" | "started_at" | "finished_at">;

/** How many videos wait for the founder in each tab. */
export type Waiting = { scripts: number; review: number; calendar: number };

const WAITS_IN: Partial<Record<ItemStatus, keyof Waiting>> = { in_review: "scripts", scripting: "scripts", draft_ready: "review", failed: "review", finished: "calendar", scheduled: "calendar" };

/** Every brand the user can see, with what waits in it and when it posts next. */
export async function listBrands(supabase: Client): Promise<{ brand: Brand; waiting: Waiting; nextPost: string | null }[]> {
  const { data, error } = await supabase.from("brands").select("*").order("created_at", { ascending: false });
  if (error) fail("brands query failed", error);
  const brands = (data ?? []).map((b) => BrandSchema.parse(b));
  if (!brands.length) return [];
  const ids = brands.map((b) => b.id);

  const [items, stuck] = await Promise.all([
    supabase.from("brand_items").select("id, brand_id, status, scheduled_for, note, project_id").in("brand_id", ids).in("status", ["in_review", "scripting", "draft_ready", "failed", "finished", "scheduled"]),
    supabase.from("brand_item_posts").select("item_id").in("brand_id", ids).in("status", ["failed", "needs_attention"]),
  ]);
  if (items.error) fail("items query failed", items.error);
  if (stuck.error) fail("posts query failed", stuck.error);
  const stuckItems = new Set((stuck.data ?? []).map((p) => p.item_id));
  // A script being written and a video with a day need nothing, unless something went wrong with them. Review can only
  // show a video that has its project.
  const waits = (i: { id: string; status: ItemStatus; note: string | null; project_id: string | null }): boolean => {
    if (i.status === "scripting") return i.note !== null;
    if (i.status === "scheduled") return stuckItems.has(i.id);
    return WAITS_IN[i.status] !== "review" || i.project_id !== null;
  };

  return brands.map((brand) => {
    const mine = (items.data ?? []).filter((i) => i.brand_id === brand.id);
    const count = (tab: keyof Waiting) => mine.filter((i) => WAITS_IN[i.status] === tab && waits(i)).length;
    const days = mine.flatMap((i) => (i.status === "scheduled" && i.scheduled_for ? [i.scheduled_for] : []));
    return { brand, waiting: { scripts: count("scripts"), review: count("review"), calendar: count("calendar") }, nextPost: [...days].sort()[0] ?? null };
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
export const loadJobs = cache(async (supabase: Client, brandId: string): Promise<{ active: JobView[]; lastFailed: JobView[] }> => {
  const now = new Date();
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
    // A script job that names no video is from when the team had its own page: there is nothing left to retry.
    lastFailed: [...newestOfKind.values()].filter((j) => j.status === "failed" && (j.kind !== "script" || ScriptJobPayloadSchema.safeParse(j.payload).success)),
  };
});

/** The brand's videos that are at one of these stages, the ones that moved last first. */
export async function loadItems(supabase: Client, brandId: string, statuses?: readonly ItemStatus[]): Promise<BrandItem[]> {
  const all = supabase.from("brand_items").select("*").eq("brand_id", brandId);
  const { data, error } = await (statuses ? all.in("status", [...statuses]) : all).order("updated_at", { ascending: false }).limit(MAX_ITEMS);
  if (error) fail("videos query failed", error);
  return (data ?? []).map((i) => BrandItemSchema.parse(i));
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

/** The styles a brand can pick: only the looks a film can be built in (see filmStyles). */
export async function loadStyleChoices(supabase: Client) {
  const { data, error } = await supabase.from("style_gallery").select("id, slug, name, creator, preview_url").order("name");
  if (error) fail("styles query failed", error);
  return filmStyles((data ?? []).flatMap((r) => (r.slug ? [{ ...r, slug: r.slug }] : [])));
}
