import "server-only";
import { mapNoteFrame, WhatChangedSchema, type BrandItem, type JobEventRow, type ReviewNote, type ReviewTimeline, type WhatChanged } from "@lore/shared";
import { loadReviewState } from "@/lib/review/data";
import type { createClient } from "@/lib/supabase/server";
import { loadItems } from "./data";

type Client = Awaited<ReturnType<typeof createClient>>;

const VIDEO_JOBS = ["voice", "plan", "revise", "sound", "render", "qa"] as const;
/** Enough rows for the newest run of every video on the page. */
const MAX_JOBS = 1000;

/** A video being made, or one that could not be made, with the jobs that say how far it is. */
export type MakingEntry = { item: BrandItem; projectId: string; jobs: JobEventRow[] };

export type ReviewLists = { toReview: BrandItem[]; making: MakingEntry[] };

/** Both sides of Review: the videos to watch (the one that has waited longest first) and the ones being made. */
export async function loadReviewLists(supabase: Client, brandId: string): Promise<ReviewLists> {
  const items = [...(await loadItems(supabase, brandId, ["draft_ready", "approved", "rendering", "failed"]))].reverse();
  const toReview = items.filter((i) => i.status === "draft_ready");
  const inTheWorks = items.flatMap((item) => (item.status !== "draft_ready" && item.project_id ? [{ item, projectId: item.project_id }] : []));
  if (!inTheWorks.length) return { toReview, making: [] };

  const { data, error } = await supabase
    .from("jobs")
    .select("id, project_id, type, status, created_at, progress, result, payload")
    .in("project_id", inTheWorks.map((v) => v.projectId))
    .in("type", [...VIDEO_JOBS])
    .order("created_at", { ascending: false })
    .limit(MAX_JOBS);
  if (error) throw new Error(`video jobs query failed: ${error.message}`);
  return { toReview, making: inTheWorks.map((v) => ({ ...v, jobs: data.filter((j) => j.project_id === v.projectId) })) };
}

/** The version of one video that waits in Review, ready to watch. */
export type ReviewVideo = {
  item: BrandItem;
  projectId: string;
  renderId: string;
  version: number;
  url: string;
  timeline: ReviewTimeline;
  /** The notes still to be worked in, on this version. */
  notes: ReviewNote[];
  /** The version before this one. */
  beforeUrl: string | null;
  /** What was done with the last round of notes. */
  changes: WhatChanged | null;
};

export async function loadReviewVideo(supabase: Client, item: BrandItem): Promise<ReviewVideo | null> {
  if (!item.project_id) return null;
  const state = await loadReviewState(supabase, item.project_id, null);
  const shown = state?.hooks.find((h) => h.hook === item.chosen_hook) ?? state?.hooks[0];
  if (!state || !shown) return null;

  const { data, error } = await supabase.from("shot_lists").select("changes").eq("project_id", item.project_id).eq("version", state.version).maybeSingle();
  if (error) throw new Error(`changes query failed: ${error.message}`);
  const before = [...state.others].filter((o) => o.version < state.version).sort((a, b) => b.version - a.version)[0];

  return {
    item,
    projectId: item.project_id,
    renderId: shown.renderId,
    version: state.version,
    url: shown.url,
    timeline: shown.timeline,
    notes: state.notes.flatMap((n) => {
      const from = state.hooks.find((h) => h.hook === n.hook)?.timeline;
      const frame = n.status === "open" && from ? mapNoteFrame(n, from, shown.timeline) : null;
      return frame === null ? [] : [{ ...n, frame }];
    }),
    beforeUrl: before?.urls[shown.hook] ?? null,
    changes: WhatChangedSchema.safeParse(data?.changes).data ?? null,
  };
}
