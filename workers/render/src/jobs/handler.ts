import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { QaJobPayloadSchema, RenderJobPayloadSchema, type Database } from "@lore/shared";
import { runQaJob } from "../qa/run-qa-job";
import type { ClipDriver } from "../render/driver";
import { runFilmJob, supabaseFilmStore, type FilmConfig } from "../film";
import { ClipLibrary, pruneCache } from "../render/library";
import type { RenderDeps } from "../render/produce";
import { runShotJob } from "../render/run-shot-job";
import { runVideoJob } from "../render/run-video-job";
import type { RenderStore } from "../render/store";
import { runStillsJob, supabaseStillsStore } from "../stills";
import { PermanentError, type JobHandler } from "./loop";

export type HandlerDeps = {
  db: SupabaseClient<Database>;
  store: RenderStore;
  driver: ClipDriver;
  cacheDir: string;
  cacheMaxBytes: number;
  film: FilmConfig;
  log?: (m: string) => void;
};

/** Routes a claimed job to the code that does it. One per slot (each slot has its own driver). */
export function makeHandler(deps: HandlerDeps): JobHandler {
  const library = new ClipLibrary(deps.store, deps.cacheDir);

  return async (job, ctx) => {
    const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "render-job-"));
    const run: RenderDeps = { store: deps.store, library, driver: deps.driver, workDir, ctx, ...(deps.log ? { log: deps.log } : {}) };
    try {
      if (job.type === "qa") {
        const parsed = QaJobPayloadSchema.safeParse(job.payload);
        if (!parsed.success) throw new PermanentError(`bad qa payload: ${parsed.error.message}`);
        return await runQaJob(parsed.data, job.project_id, { ...run, shotsJobId: parsed.data.render_job_id });
      }
      if (job.type !== "render") throw new PermanentError(`this worker does not do ${job.type} jobs`);

      const parsed = RenderJobPayloadSchema.safeParse(job.payload);
      if (!parsed.success) throw new PermanentError(`bad render payload: ${parsed.error.message}`);
      const payload = parsed.data;
      switch (payload.kind) {
        case "stills": {
          await deps.store.setRender(payload.render_id, { status: "running", progress: 0, error: null });
          await runStillsJob({ renderId: payload.render_id, projectId: job.project_id, version: payload.version }, { store: supabaseStillsStore(deps.db) });
          return { stills: payload.render_id };
        }
        case "shot":
          return await runShotJob(payload, job.project_id, run);
        case "draft":
        case "final":
          if (payload.film) {
            return await runFilmJob({ ...payload, film: payload.film }, job.project_id, { config: deps.film, store: supabaseFilmStore(deps.db), files: deps.store, ctx, ...(deps.log ? { log: deps.log } : {}) });
          }
          return await runVideoJob(payload, job.project_id, run);
      }
    } finally {
      await fs.rm(workDir, { recursive: true, force: true });
      await pruneCache(deps.cacheDir, deps.cacheMaxBytes).catch(() => undefined);
    }
  };
}
