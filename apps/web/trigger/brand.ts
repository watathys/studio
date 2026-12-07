import { logger, schedules, task, tasks } from "@trigger.dev/sdk";
import { brandAi, brandStores, failStaleJobs, previousMonth, makeReport, runBrandJob, syncMetrics, tick } from "@lore/brand";
import { jobDeps, publishAdapter, serviceDb } from "./brand/deps";

const log = (message: string, data?: Record<string, unknown>) => logger.info(message, data);

export type BrandJobPayload = { jobId: string };

/**
 * One brand job: write the brief, plan the calendar, make a week, or make a report. The `brand_jobs` row is what the
 * page watches; the runner always ends by writing how it went. No retries: a half-done run is started again by the
 * founder, and the work it did (projects, saved ideas) is kept or replaced by the engine, never doubled.
 */
export const brandJobTask = task({
  id: "brand-job",
  maxDuration: 1800,
  retry: { maxAttempts: 1 },
  run: async (payload: BrandJobPayload) => {
    const outcome = await runBrandJob(jobDeps(serviceDb(), log), payload.jobId);
    if (outcome.status === "failed") logger.error("brand job failed", { jobId: payload.jobId, error: outcome.error, detail: outcome.detail });
    return outcome;
  },
});

/**
 * Every five minutes: moves approved videos along (start the final render, check it, schedule it) and posts what is
 * due. Also clears jobs that were lost. Safe to run twice at once: every change is a conditional update.
 */
export const brandTickTask = schedules.task({
  id: "brand-tick",
  cron: "*/5 * * * *",
  maxDuration: 600,
  retry: { maxAttempts: 1 },
  run: async () => {
    const db = serviceDb();
    const cleared = await failStaleJobs(db);
    const summary = await tick({
      store: brandStores(db).tick,
      adapter: publishAdapter(),
      startFinal: async (projectId, hook) => {
        await tasks.trigger("final", { projectId, hooks: [hook] });
      },
      log,
    });
    if (summary.errors.length) logger.error("some items could not be moved", { errors: summary.errors });
    return { ...summary, staleJobsCleared: cleared };
  },
});

/** Every morning: today's numbers for every recent post, and each account's followers. */
export const brandMetricsTask = schedules.task({
  id: "brand-metrics",
  cron: "30 5 * * *",
  maxDuration: 900,
  retry: { maxAttempts: 2, minTimeoutInMs: 30_000, maxTimeoutInMs: 300_000, factor: 2 },
  run: async () => {
    const summary = await syncMetrics({ store: brandStores(serviceDb()).metrics, adapter: publishAdapter() });
    if (summary.errors.length) logger.warn("some numbers could not be fetched", { errors: summary.errors });
    return summary;
  },
});

/** The 2nd of every month: last month's report for every brand that posted. One brand failing does not stop the rest. */
export const brandMonthlyReportTask = schedules.task({
  id: "brand-monthly-report",
  cron: "0 6 2 * *",
  maxDuration: 1800,
  retry: { maxAttempts: 2, minTimeoutInMs: 60_000, maxTimeoutInMs: 600_000, factor: 2 },
  run: async () => {
    const db = serviceDb();
    const month = previousMonth(new Date().toISOString().slice(0, 10));
    const rows = await db.from("brand_items").select("brand_id").not("post_id", "is", null);
    if (rows.error) throw new Error(`list brands: ${rows.error.message}`);
    const brandIds = [...new Set(rows.data.map((r) => r.brand_id))];

    const stores = brandStores(db);
    const ai = brandAi();
    const done: string[] = [];
    const failed: { brandId: string; error: string }[] = [];
    for (const brandId of brandIds) {
      try {
        await makeReport({ store: stores.report, ai }, { brandId, month });
        done.push(brandId);
      } catch (e) {
        failed.push({ brandId, error: e instanceof Error ? e.message : String(e) });
      }
    }
    if (failed.length) logger.error("some reports failed", { failed });
    return { month, done: done.length, failed: failed.length };
  },
});
