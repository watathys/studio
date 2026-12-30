import "server-only";
import { TeamWorkSchema, type ScriptBasis, type ScriptStage } from "@lore/shared";
import type { createClient } from "@/lib/supabase/server";

type Client = Awaited<ReturnType<typeof createClient>>;

/** Enough jobs back to cover everything that can still wait in the queue. */
const JOBS_READ = 30;

export type TeamWorkView = {
  /** Per video being written now: where the team is. */
  stages: Readonly<Record<string, ScriptStage>>;
  /** Per video: what its newest script rests on. */
  basis: Readonly<Record<string, ScriptBasis>>;
};

/** How far each script is and what its scripts rest on, from the results of the brand's writing jobs. */
export async function loadTeamWork(supabase: Client, brandId: string): Promise<TeamWorkView> {
  const { data, error } = await supabase
    .from("brand_jobs")
    .select("status, result")
    .eq("brand_id", brandId)
    .in("kind", ["week", "script"])
    .not("result", "is", null)
    .order("created_at", { ascending: false })
    .limit(JOBS_READ);
  if (error) throw new Error(`team work query failed: ${error.message}`);
  const jobs = (data ?? []).flatMap(({ status, result }) => {
    const work = TeamWorkSchema.safeParse(result);
    return work.success ? [{ status, ...work.data }] : [];
  });
  // Oldest first, so a newer job's answer for the same video wins.
  const oldestFirst = [...jobs].reverse();
  return {
    stages: Object.assign({}, ...oldestFirst.filter((j) => j.status === "running").map((j) => j.stages)),
    basis: Object.assign({}, ...oldestFirst.map((j) => j.basis)),
  };
}
