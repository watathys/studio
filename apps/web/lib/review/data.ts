import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { reviewTimeline } from "@lore/renderer/review";
import {
  HOOK_LETTERS,
  RENDER_BUCKET,
  JobProgressSchema,
  pickVersion,
  toJobView,
  type Database,
  type HookLetter,
  type JobView,
  type ReviewNote,
  type ReviewTimeline,
  type ReviseView,
} from "@lore/shared";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadShotList } from "./locate";

type Client = SupabaseClient<Database>;

/** Long enough to review a draft without the links expiring under you. */
const URL_TTL_S = 4 * 3600;
/** Other versions offered for comparing (newest first). */
const MAX_COMPARE = 5;

export type ReviewHook = { hook: HookLetter; renderId: string; url: string; timeline: ReviewTimeline };

export type ReviewState = {
  /** Versions that have a finished video, oldest first. */
  versions: number[];
  version: number;
  /** The newest version of the shot list, finished or not. "Approve" renders this one. */
  latestListVersion: number;
  hooks: ReviewHook[];
  /** Small JPEGs (data URIs) by shot id, from the draft's contact sheet. */
  thumbs: Record<string, string>;
  notes: ReviewNote[];
  /** The same hook videos of the other versions, for side-by-side compare. */
  others: { version: number; urls: Partial<Record<HookLetter, string>> }[];
  jobs: JobView[];
  revise: ReviseView | null;
};

type RenderRow = { id: string; shot_list_version: number; kind: string; hook_letter: HookLetter | null; path: string | null; status: string; created_at: string };

/**
 * Everything the review page shows, for one version. Rows come through the user's client (RLS decides access);
 * only signing the video links uses the service role, because the bucket has no user policies.
 * Returns null when nothing has been rendered yet.
 */
export async function loadReviewState(supabase: Client, projectId: string, wantedVersion: number | null): Promise<ReviewState | null> {
  const [{ data: renderRows }, { data: listRows }, { data: jobRows }, { data: reviseRows }] = await Promise.all([
    supabase
      .from("renders")
      .select("id, shot_list_version, kind, hook_letter, path, status, created_at")
      .eq("project_id", projectId)
      .in("kind", ["draft", "final"])
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("shot_lists").select("version").eq("project_id", projectId).order("version", { ascending: false }).limit(1),
    supabase
      .from("jobs")
      .select("id, type, status, created_at, progress, result, payload")
      .eq("project_id", projectId)
      .in("type", ["plan", "sound", "render", "qa"])
      .order("created_at", { ascending: false })
      .limit(40),
    supabase.from("jobs").select("id, status, created_at, result, progress").eq("project_id", projectId).eq("type", "revise").order("created_at", { ascending: false }).limit(1),
  ]);
  const renders = (renderRows ?? []) as RenderRow[];

  // The video to review for each (version, hook): the newest finished draft, or else the newest finished final.
  const best = new Map<string, RenderRow>();
  for (const r of renders) {
    if (r.status !== "succeeded" || !r.path || !r.hook_letter) continue;
    const key = `${r.shot_list_version}:${r.hook_letter}`;
    const have = best.get(key);
    if (!have || (have.kind === "final" && r.kind === "draft")) best.set(key, r);
  }
  const versions = [...new Set([...best.values()].map((r) => r.shot_list_version))].sort((a, b) => a - b);
  const version = pickVersion(versions, wantedVersion);
  if (version === null) return null;

  const mine = HOOK_LETTERS.flatMap((h) => best.get(`${version}:${h}`) ?? []);
  const others = versions.filter((v) => v !== version).slice(-MAX_COMPARE);
  const toSign = [...mine, ...others.flatMap((v) => HOOK_LETTERS.flatMap((h) => best.get(`${v}:${h}`) ?? []))];
  const { data: signed } = await createAdminClient().storage.from(RENDER_BUCKET).createSignedUrls(toSign.map((r) => r.path!), URL_TTL_S);
  const urlOf = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));

  const list = await loadShotList(supabase, projectId, version);
  const hooks: ReviewHook[] = list
    ? mine.flatMap((r) => {
        const url = urlOf.get(r.path!);
        return url ? [{ hook: r.hook_letter!, renderId: r.id, url, timeline: reviewTimeline(list, r.hook_letter!) }] : [];
      })
    : [];

  // Notes of every render row of this version (a re-run leaves older rows behind; their notes still count).
  const renderIds = renders.filter((r) => r.shot_list_version === version && r.hook_letter).map((r) => r.id);
  const hookOf = new Map(renders.map((r) => [r.id, r.hook_letter]));
  const { data: noteRows } = renderIds.length
    ? await supabase
        .from("revision_notes")
        .select("id, render_id, frame, x, y, w, h, shot_id, object_id, note, kind, status, created_at")
        .in("render_id", renderIds)
        .order("created_at")
    : { data: [] };
  const notes: ReviewNote[] = (noteRows ?? []).flatMap((n) => {
    const hook = hookOf.get(n.render_id);
    return hook ? [{ id: n.id, renderId: n.render_id, hook, frame: n.frame, x: n.x, y: n.y, w: n.w, h: n.h, shotId: n.shot_id, objectId: n.object_id, note: n.note, kind: n.kind, status: n.status, createdAt: n.created_at }] : [];
  });

  // The contact sheet of the newest finished draft job for this version gives the shot thumbnails.
  const { data: draftJobs } = await supabase
    .from("jobs")
    .select("id")
    .eq("project_id", projectId)
    .eq("type", "render")
    .eq("status", "succeeded")
    .filter("payload->>kind", "eq", "draft")
    .filter("payload->>version", "eq", String(version))
    .order("created_at", { ascending: false })
    .limit(1);
  const { data: shotRows } = draftJobs?.[0]
    ? await supabase.from("render_shots").select("shot_id, thumb").eq("job_id", draftJobs[0].id).not("thumb", "is", null)
    : { data: [] };
  const thumbs: Record<string, string> = {};
  for (const s of shotRows ?? []) if (s.thumb) thumbs[s.shot_id] = s.thumb;

  const revise = reviseRows?.[0];
  return {
    versions,
    version,
    latestListVersion: Math.max(listRows?.[0]?.version ?? 0, ...versions),
    hooks,
    thumbs,
    notes,
    others: others.map((v) => ({
      version: v,
      urls: Object.fromEntries(HOOK_LETTERS.flatMap((h) => {
        const r = best.get(`${v}:${h}`);
        const url = r && urlOf.get(r.path!);
        return url ? [[h, url] as const] : [];
      })),
    })),
    jobs: (jobRows ?? []).flatMap((r) => toJobView(r) ?? []),
    revise: revise
      ? { id: revise.id, status: revise.status, createdAt: revise.created_at, error: (revise.result as { error?: string } | null)?.error ?? null, label: JobProgressSchema.safeParse(revise.progress).data?.label ?? null }
      : null,
  };
}
