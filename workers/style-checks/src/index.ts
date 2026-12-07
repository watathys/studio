import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createAnthropicClient, logoCheckFindings, scanLogos, type LogoFinding, type LogoImage } from "@lore/ai";
import { getSupabaseServerEnv } from "@lore/shared/env";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@lore/shared";
import { readConfig, USAGE } from "./config";
import { runChecker } from "./loop";
import { checkSubmission } from "./pipeline";
import { directRunner, dockerRunner } from "./sandbox";
import { supabaseCheckerStore } from "./store";

// The style checker: claims uploaded style packs from `style_submissions`, checks them, and sends them to review.
let config;
try {
  config = readConfig(process.argv.slice(2));
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(e instanceof Error && e.message === USAGE ? 0 : 1);
}
const env = getSupabaseServerEnv();
const log = (m: string) => console.log(`[style-checks ${config.workerId}] ${m}`);

const db = createClient<Database>(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const store = supabaseCheckerStore(db, { workerId: config.workerId });

const scratchHome = await fs.mkdtemp(path.join(os.tmpdir(), "lore-style-home-"));
const sandbox =
  config.sandbox === "docker"
    ? dockerRunner({ image: config.image, memory: config.memory, cpus: config.cpus })
    : directRunner(scratchHome);
if (config.sandbox === "none") log("WARNING: STYLE_SANDBOX=none: creators' code runs on this machine, unsandboxed. Development only.");

// Model calls go through @lore/ai. Without a key the logo scan is skipped and the reviewer does it by eye.
let scan: ((images: LogoImage[]) => Promise<LogoFinding[]>) | null = null;
try {
  const client = createAnthropicClient();
  scan = async (images) => (await scanLogos({ client, images })).findings;
} catch {
  log("no ANTHROPIC_API_KEY: the automatic logo scan is off");
}

const shutdown = new AbortController();
for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.on(sig, () => {
    if (shutdown.signal.aborted) process.exit(1);
    log(`${sig}: finishing up (press again to force)`);
    shutdown.abort();
  });
}

log(`ready: sandbox ${config.sandbox}${config.sandbox === "docker" ? ` (${config.image}, ${config.memory}, ${config.cpus} cpus)` : ""}, ${config.timeoutS} s per check`);
await runChecker({
  store,
  check: (sub) => checkSubmission(sub, { store, sandbox, scanLogos: scan, logoFindings: logoCheckFindings, timeoutMs: config.timeoutS * 1000, log }),
  pollMs: config.pollS * 1000,
  idleExitMs: config.idleExitS * 1000,
  maxAttempts: 2,
  shutdown: shutdown.signal,
  log,
});
await fs.rm(scratchHome, { recursive: true, force: true });
log("stopped");
process.exit(0);
