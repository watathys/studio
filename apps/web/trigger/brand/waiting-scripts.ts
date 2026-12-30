import { tasks } from "@trigger.dev/sdk";
import { brandsToWrite } from "@lore/brand";
import type { serviceDb } from "./deps";

/** The database allows one queued or running job of a kind per brand. */
const UNIQUE_VIOLATION = "23505";

/** Starts a script run for every brand with approved ideas that nobody is writing. Returns how many it started. */
export async function startWaitingScripts(db: ReturnType<typeof serviceDb>): Promise<number> {
  let started = 0;
  for (const { brandId, actor } of await brandsToWrite(db)) {
    const { data: job, error } = await db.from("brand_jobs").insert({ brand_id: brandId, kind: "week", payload: {}, created_by: actor }).select("id").single();
    if (error?.code === UNIQUE_VIOLATION) continue; // someone else just started one
    if (error || !job) throw new Error(`start scripts: ${error?.message ?? "no job"}`);
    await tasks.trigger("brand-job", { jobId: job.id });
    started++;
  }
  return started;
}
