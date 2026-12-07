import { RENDER_BUCKET } from "@lore/shared";
import type { ItemStatus, JobState, ProjectState, TickStore, WorkFacts } from "../engine/store";
import { asBrand, asItem, expireAccount, loadAccount, must, transition, type Db } from "./db";

const WORKING: ItemStatus[] = ["approved", "rendering", "scheduled", "posting"];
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

export function tickStore(db: Db): TickStore {
  return {
    async listWork(): Promise<WorkFacts[]> {
      const items = must("list work", await db.from("brand_items").select("*").in("status", WORKING).order("scheduled_for").limit(MAX_WORK)).map(asItem);
      if (!items.length) return [];

      const brandIds = [...new Set(items.map((i) => i.brand_id))];
      const projectIds = [...new Set(items.flatMap((i) => (i.project_id ? [i.project_id] : [])))];
      const since = items.flatMap((i) => (i.final_started_at ? [i.final_started_at] : [])).sort()[0];

      const [brands, projects, renders, jobs] = await Promise.all([
        db.from("brands").select("*").in("id", brandIds),
        projectIds.length ? db.from("projects").select("id, status").in("id", projectIds) : Promise.resolve({ data: [], error: null }),
        projectIds.length && since
          ? db.from("renders").select("id, project_id, hook_letter, status, error, created_at").eq("kind", "final").in("project_id", projectIds).gte("created_at", since).order("created_at", { ascending: false })
          : Promise.resolve({ data: [], error: null }),
        projectIds.length && since
          ? db.from("jobs").select("project_id, status, result, payload, created_at").eq("type", "qa").in("project_id", projectIds).gte("created_at", since).order("created_at", { ascending: false })
          : Promise.resolve({ data: [], error: null }),
      ]);
      const brandById = new Map(must("load brands", brands).map((b) => [b.id, asBrand(b)]));
      const statusOf = new Map(must("load projects", projects).map((p) => [p.id, p.status as ProjectState]));
      const renderRows = must("load renders", renders);
      const jobRows = must("load qa jobs", jobs);

      return items.flatMap((item): WorkFacts[] => {
        const brand = brandById.get(item.brand_id);
        if (!brand) return [];
        const from = item.final_started_at ? Date.parse(item.final_started_at) : Infinity;
        // Newest first, so the first match is the newest.
        const render = renderRows.find((r) => r.project_id === item.project_id && r.hook_letter === item.chosen_hook && Date.parse(r.created_at) >= from);
        const qa = jobRows.find(
          (j) => j.project_id === item.project_id && Date.parse(j.created_at) >= from && (j.payload as { kind?: string } | null)?.kind === "final",
        );
        const status = item.project_id ? statusOf.get(item.project_id) : undefined;
        return [
          {
            item,
            brand,
            project: status ? { status } : null,
            finalRender: render ? { id: render.id, status: render.status, error: render.error } : null,
            finalQa: qa ? { status: qa.status as JobState, flagged: flaggedCount(qa.result) } : null,
          },
        ];
      });
    },

    transition: (itemId, from, patch) => transition(db, itemId, from, patch),

    async claimPosting(itemId, staleBefore) {
      const rows = must("claim post", await db.rpc("claim_brand_post", { p_item: itemId, p_stale_before: staleBefore.toISOString() }));
      return rows[0] ? asItem(rows[0]) : null;
    },

    async signedVideoUrl(renderId, expiresInS) {
      const render = must("load render", await db.from("renders").select("path").eq("id", renderId).maybeSingle());
      if (!render?.path) throw new Error("The video file is not there.");
      const signed = await db.storage.from(RENDER_BUCKET).createSignedUrl(render.path, expiresInS);
      if (signed.error || !signed.data) throw new Error(`could not sign the video link: ${signed.error?.message ?? "no link"}`);
      return signed.data.signedUrl;
    },

    loadAccount: (accountId) => loadAccount(db, accountId),
    expireAccount: (accountId) => expireAccount(db, accountId),

    async recordPost({ item, renderId, accountId, externalId, isTrial, postedAt }) {
      must(
        "record post",
        await db.rpc("record_brand_post", {
          p_item: item.id,
          p_render: renderId,
          p_account: accountId,
          p_external_id: externalId,
          p_is_trial: isTrial,
          p_posted_at: postedAt.toISOString(),
        }),
      );
    },
  };
}
