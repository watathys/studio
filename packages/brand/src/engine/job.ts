import { BrandJobKindSchema, BriefJobPayloadSchema, CalendarJobPayloadSchema, ReportJobPayloadSchema, ScriptJobPayloadSchema, type BrandJobKind, type TeamWork } from "@lore/shared";
import { makeBrief, type BriefDeps } from "./brief";
import { BrandError, founderMessage } from "./errors";
import { addIdeas, type IdeasDeps } from "./ideas";
import { makeReport, type ReportDeps } from "./report";
import { rewriteItem, writeScripts, type ScriptDeps, type ScriptsResult } from "./write-scripts";

export type JobRecord = { id: string; brandId: string; kind: BrandJobKind; payload: unknown; createdBy: string | null };

/** The `brand_jobs` table, from the runner's side. */
export interface JobStore {
  /** Moves a queued job to running. Null if it is not queued any more (another run has it, or it is done). */
  claim(jobId: string): Promise<JobRecord | null>;
  /** How far the script team is, while the job runs. */
  saveProgress(jobId: string, work: TeamWork): Promise<void>;
  finish(jobId: string, outcome: { status: "succeeded"; result: unknown } | { status: "failed"; error: string }): Promise<void>;
}

export type JobDeps = {
  jobs: JobStore;
  brief: BriefDeps;
  ideas: IdeasDeps;
  scripts: ScriptDeps;
  report: ReportDeps;
};

export type JobOutcome = { status: "succeeded" | "failed" | "skipped"; result?: unknown; error?: string; detail?: string };

/**
 * Runs one queued brand job and writes down how it went. The job row is the only thing the page watches, so every
 * path ends in `finish`, even for a crash: a job is never left "running" by an error in the work itself.
 */
export async function runBrandJob(deps: JobDeps, jobId: string): Promise<JobOutcome> {
  const job = await deps.jobs.claim(jobId);
  if (!job) return { status: "skipped" };

  try {
    const result = await run(deps, job);
    if (result.failedAll) {
      const error = `The scripts could not be written. ${result.failedAll}`.trim();
      await deps.jobs.finish(job.id, { status: "failed", error });
      return { status: "failed", error, result: result.value };
    }
    await deps.jobs.finish(job.id, { status: "succeeded", result: result.value });
    return { status: "succeeded", result: result.value };
  } catch (e) {
    const error = founderMessage(e);
    await deps.jobs.finish(job.id, { status: "failed", error });
    return { status: "failed", error, detail: detailOf(e) };
  }
}

/** For the logs: what really went wrong, also behind one of our own messages. */
function detailOf(e: unknown): string {
  if (!(e instanceof Error)) return String(e);
  return e.cause === undefined ? e.message : `${e.message} (${detailOf(e.cause)})`;
}

/** Set when every video failed: the reason, when they share one. */
function failedAll({ made, failed }: ScriptsResult): string | undefined {
  if (made.length > 0 || failed.length === 0) return undefined;
  const reasons = new Set(failed.map((f) => f.error));
  return reasons.size === 1 ? [...reasons][0] : "Each one says why.";
}

async function run(deps: JobDeps, job: JobRecord): Promise<{ value: unknown; failedAll?: string }> {
  switch (BrandJobKindSchema.parse(job.kind)) {
    case "brief": {
      const { own_words: own } = BriefJobPayloadSchema.parse(job.payload ?? {});
      return { value: await makeBrief(deps.brief, { brandId: job.brandId, own }) };
    }
    case "calendar":
      return { value: await addIdeas(deps.ideas, { brandId: job.brandId, request: CalendarJobPayloadSchema.parse(job.payload ?? {}) }) };
    case "week": {
      if (!job.createdBy) throw new BrandError("Nobody is recorded as having asked for this.");
      const value = await writeScripts(deps.scripts, {
        brandId: job.brandId,
        actor: job.createdBy,
        onWork: (work) => deps.jobs.saveProgress(job.id, work),
      });
      return { value, failedAll: failedAll(value) };
    }
    case "report": {
      const payload = ReportJobPayloadSchema.parse(job.payload ?? {});
      return { value: await makeReport(deps.report, { brandId: job.brandId, month: payload.month }) };
    }
    case "script": {
      if (!job.createdBy) throw new BrandError("Nobody is recorded as having asked for this.");
      const { itemId } = ScriptJobPayloadSchema.parse(job.payload ?? {});
      return { value: await rewriteItem(deps.scripts, { brandId: job.brandId, itemId, actor: job.createdBy, onWork: (work) => deps.jobs.saveProgress(job.id, work) }) };
    }
  }
}
