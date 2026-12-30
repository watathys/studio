import { getSupabaseServerEnv } from "@lore/shared/env";
import { readConfig, USAGE } from "./config";
import { makeHandler } from "./jobs/handler";
import { runWorker } from "./jobs/loop";
import { supabaseJobQueue } from "./jobs/queue";
import { remotionDriver } from "./render/remotion";
import { supabaseRenderStore } from "./render/store";
import { createServiceClient } from "./supabase";

// The render worker: claims jobs from the `jobs` table (stills, shots, drafts, finals, QA) and runs them with
// headless Chrome and ffmpeg. Safe to run several at once: `claim_job` hands each job to exactly one.
let config;
try {
  config = readConfig(process.argv.slice(2));
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(e instanceof Error && e.message === USAGE ? 0 : 1);
}
process.env.RENDER_GL = config.gl;
getSupabaseServerEnv();

const log = (m: string) => console.log(`[render-worker ${config.workerId}] ${m}`);
const db = createServiceClient();
const store = supabaseRenderStore(db);
const queue = supabaseJobQueue(db, { workerId: config.workerId, styleKinds: config.styleKinds });

const shutdown = new AbortController();
for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.on(sig, () => {
    if (shutdown.signal.aborted) process.exit(1); // second Ctrl-C: leave now
    log(`${sig}: finishing up (press again to force)`);
    shutdown.abort();
  });
}

const drivers = Array.from({ length: config.slots }, () => remotionDriver({ concurrency: config.concurrency }));
log(`ready: ${config.slots} job(s) at a time, ${config.concurrency} tab(s) each, styles ${config.styleKinds.join("+")}, gl ${config.gl}`);

await runWorker({
  queue,
  types: config.types,
  slots: config.slots,
  pollMs: config.pollS * 1000,
  idleExitMs: config.idleExitS * 1000,
  maxAttempts: 3,
  shutdown: shutdown.signal,
  log,
  makeHandler: (slot) =>
    makeHandler({ db, store, driver: drivers[slot]!, cacheDir: config.cacheDir, cacheMaxBytes: config.cacheGb * 1024 ** 3, film: config.film, log }),
});

await Promise.all(drivers.map((d) => d.close()));
log("stopped");
process.exit(0);
