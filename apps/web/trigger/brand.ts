import { logger, schedules, task } from "@trigger.dev/sdk";
import { brandAi, brandStores, collectFinds, failStaleJobs, makeReport, moveVideos, postDue, previousMonth, runBrandJob, syncMetrics } from "@lore/brand";
import { adapterFor, findsDeps, jobDeps, serviceDb, stores } from "./brand/deps";
import { startWaitingScripts } from "./brand/waiting-scripts";

const log = (message: string, data?: Record<string, unknown>) => logger.info(message, data);

export type BrandJobPayload = { jobId: string };

/**
 * One brand job: write the brief, suggest video ideas, write the approved ones (or one again), or
 * make a report. The `brand_jobs` row is what the page watches; the runner always ends by writing how it went. No retries: a half-done run is started again by the
 * founder, and the work it did (projects, saved ideas) is kept or replaced by the engine, never doubled.
 */
export const brandJobTask = task({
  id: "brand-job",
  // Up to 35 minutes of taking on new scripts, a few at a time, and then finishing them. Below STALE_RUNNING_MIN.
  maxDuration: 3600,
  retry: { maxAttempts: 1 },
  run: async (payload: BrandJobPayload) => {
    const db = serviceDb();
    const outcome = await runBrandJob(jobDeps(db, log), payload.jobId);
    if (outcome.status === "failed") logger.error("brand job failed", { jobId: payload.jobId, error: outcome.error, detail: outcome.detail });
    // Ideas approved while this one was finishing. The five-minute pass would find them too; this is only sooner.
    await startWaitingScripts(db).catch((e: unknown) => logger.warn("could not start the waiting scripts", { error: String(e) }));
    return outcome;
  },
});

export type CollectFindsPayload = { brandId: string };

/**
 * After a brief is approved and after new ideas: has the research team in Atonom look for what the brand's audience
 * complains about, for later ideas. Nobody waits for it and nobody sees it, so what goes wrong is only logged.
 * Does nothing while the list is fresh.
 */
export const collectFindsTask = task({
  id: "collect-finds",
  maxDuration: 900,
  retry: { maxAttempts: 1 },
  run: async ({ brandId }: CollectFindsPayload) => {
    try {
      const found = await collectFinds(findsDeps(serviceDb()), brandId);
      logger.info("collected finds", { brandId, ...found });
      return found;
    } catch (e: unknown) {
      logger.warn("could not collect finds", { brandId, error: e instanceof Error ? e.message : String(e) });
      return { saved: 0, skipped: true };
    }
  },
});

/**
 * Every five minutes: posts what is due, moves videos that ended without saying so, starts scripts nobody is writing,
 * and clears jobs that were lost. Safe to run twice at once: every change is a conditional update.
 */
export const brandTickTask = schedules.task({
  id: "brand-tick",
  cron: "*/5 * * * *",
  // Sending a video to a platform and waiting for it takes minutes.
  maxDuration: 1800,
  retry: { maxAttempts: 1 },
  run: async () => {
    const db = serviceDb();
    const s = stores(db);
    const cleared = await failStaleJobs(db);
    const videos = await moveVideos({ store: s.move, log });
    const scripts = await startWaitingScripts(db);
    const posts = await postDue({ store: s.posts, adapterFor: adapterFor(), log });
    if (videos.errors.length) logger.error("some videos could not be moved", { errors: videos.errors });
    if (posts.errors.length) logger.error("some posts could not be made", { errors: posts.errors });
    return { videos, posts, scripts, staleJobsCleared: cleared };
  },
});

/** Every morning: today's numbers for every recent post, and each account's followers. */
export const brandMetricsTask = schedules.task({
  id: "brand-metrics",
  cron: "30 5 * * *",
  maxDuration: 900,
  retry: { maxAttempts: 2, minTimeoutInMs: 30_000, maxTimeoutInMs: 300_000, factor: 2 },
  run: async () => {
    const summary = await syncMetrics({ store: stores(serviceDb()).metrics, adapterFor: adapterFor() });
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

    const store = brandStores(db).report;
    const ai = brandAi();
    const done: string[] = [];
    const failed: { brandId: string; error: string }[] = [];
    for (const brandId of brandIds) {
      try {
        await makeReport({ store, ai }, { brandId, month });
        done.push(brandId);
      } catch (e) {
        failed.push({ brandId, error: e instanceof Error ? e.message : String(e) });
      }
    }
    if (failed.length) logger.error("some reports failed", { failed });
    return { month, done: done.length, failed: failed.length };
  },
});
