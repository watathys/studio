import type { ItemStatus, JobState, MoveStore, ProjectState, VideoFacts } from "../engine/store";
import { asItem, must, transition, type Db } from "./db";

const WORKING: ItemStatus[] = ["approved", "rendering"];
/** More than a founder will ever have in flight; a cap so one bad brand cannot make the scheduler load everything. */
const MAX_WORK = 500;

type QaResult = { remaining?: unknown[]; videos?: Record<string, unknown[]> } | null;

/** Problems the quality check left: shots still flagged after the re-renders, and whole-video problems. */
export function flaggedCount(result: unknown): number {
  const r = (result ?? null) as QaResult;
  if (!r) return 0;
  const shots = Array.isArray(r.remaining) ? r.remaining.length : 0;
  const videos = r.videos ? Object.values(r.videos).reduce((n, flags) => n + (Array.isArray(flags) ? flags.length : 0), 0) : 0;
  return shots + videos;
}

export function moveStore(db: Db): MoveStore {
  return {
    async listVideosInWork(): Promise<VideoFacts[]> {
      const items = must("list work", await db.from("brand_items").select("*").in("status", WORKING).order("updated_at").limit(MAX_WORK)).map(asItem);
      if (!items.length) return [];

      const projectIds = [...new Set(items.flatMap((i) => (i.project_id ? [i.project_id] : [])))];
      const since = items.flatMap((i) => (i.final_started_at ? [i.final_started_at] : [])).sort()[0];

      const [projects, renders, jobs] = await Promise.all([
        projectIds.length ? db.from("projects").select("id, status").in("id", projectIds) : Promise.resolve({ data: [], error: null }),
        projectIds.length && since
          ? db.from("renders").select("id, project_id, hook_letter, status, created_at").eq("kind", "final").in("project_id", projectIds).gte("created_at", since).order("created_at", { ascending: false })
          : Promise.resolve({ data: [], error: null }),
        projectIds.length && since
          ? db.from("jobs").select("project_id, status, result, payload, created_at").eq("type", "qa").in("project_id", projectIds).gte("created_at", since).order("created_at", { ascending: false })
          : Promise.resolve({ data: [], error: null }),
      ]);
      const statusOf = new Map(must("load projects", projects).map((p) => [p.id, p.status as ProjectState]));
      const renderRows = must("load renders", renders);
      const jobRows = must("load qa jobs", jobs);

      return items.map((item): VideoFacts => {
        const from = item.final_started_at ? Date.parse(item.final_started_at) : Infinity;
        // Newest first, so the first match is the newest.
        const render = renderRows.find((r) => r.project_id === item.project_id && r.hook_letter === item.chosen_hook && Date.parse(r.created_at) >= from);
        const qa = jobRows.find(
          (j) => j.project_id === item.project_id && Date.parse(j.created_at) >= from && (j.payload as { kind?: string } | null)?.kind === "final",
        );
        const status = item.project_id ? statusOf.get(item.project_id) : undefined;
        return {
          item,
          project: status ? { status } : null,
          finalRender: render ? { id: render.id, status: render.status } : null,
          finalQa: qa ? { status: qa.status as JobState, flagged: flaggedCount(qa.result) } : null,
        };
      });
    },

    transition: (itemId, from, patch) => transition(db, itemId, from, patch),
  };
}
