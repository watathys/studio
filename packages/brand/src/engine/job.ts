import { BrandJobKindSchema, ReportJobPayloadSchema, WeekJobPayloadSchema, type BrandJobKind } from "@lore/shared";
import { makeBrief, type BriefDeps } from "./brief";
import { generateCalendar, type CalendarDeps } from "./calendar";
import { makeReport, type ReportDeps } from "./report";
import { BrandError, founderMessage, makeWeek, type WeekDeps } from "./week";

export type JobRecord = { id: string; brandId: string; kind: BrandJobKind; payload: unknown; createdBy: string | null };

/** The `brand_jobs` table, from the runner's side. */
export interface JobStore {
  /** Moves a queued job to running. Null if it is not queued any more (another run has it, or it is done). */
  claim(jobId: string): Promise<JobRecord | null>;
  finish(jobId: string, outcome: { status: "succeeded"; result: unknown } | { status: "failed"; error: string }): Promise<void>;
}

export type JobDeps = {
  jobs: JobStore;
  brief: BriefDeps;
  calendar: CalendarDeps;
  week: WeekDeps;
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
      const error = "None of the videos could be written. They are still on the calendar; try again.";
      await deps.jobs.finish(job.id, { status: "failed", error });
      return { status: "failed", error, result: result.value };
    }
    await deps.jobs.finish(job.id, { status: "succeeded", result: result.value });
    return { status: "succeeded", result: result.value };
  } catch (e) {
    const error = founderMessage(e);
    await deps.jobs.finish(job.id, { status: "failed", error });
    return { status: "failed", error, detail: e instanceof Error ? e.message : String(e) };
  }
}

async function run(deps: JobDeps, job: JobRecord): Promise<{ value: unknown; failedAll?: boolean }> {
  switch (BrandJobKindSchema.parse(job.kind)) {
    case "brief":
      return { value: await makeBrief(deps.brief, { brandId: job.brandId }) };
    case "calendar":
      return { value: await generateCalendar(deps.calendar, { brandId: job.brandId }) };
    case "week": {
      if (!job.createdBy) throw new BrandError("Nobody is recorded as having asked for this.");
      const payload = WeekJobPayloadSchema.parse(job.payload ?? {});
      const value = await makeWeek(deps.week, { brandId: job.brandId, actor: job.createdBy, itemIds: payload.itemIds, days: payload.days });
      return { value, failedAll: value.made.length === 0 && value.failed.length > 0 };
    }
    case "report": {
      const payload = ReportJobPayloadSchema.parse(job.payload ?? {});
      return { value: await makeReport(deps.report, { brandId: job.brandId, month: payload.month }) };
    }
  }
}
