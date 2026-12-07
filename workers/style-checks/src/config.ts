import os from "node:os";
import { parseArgs } from "node:util";
import { getStyleChecksEnv } from "@lore/shared/env";

export interface CheckerConfig {
  workerId: string;
  sandbox: "docker" | "none";
  image: string;
  memory: string;
  cpus: number;
  timeoutS: number;
  pollS: number;
  idleExitS: number;
}

export const USAGE = `style checker

  pnpm start [--worker-id name] [--exit-when-idle 120] [--poll 5]

Takes style packs creators uploaded, builds and renders them in a Docker sandbox (no network), and sends them to review.
Settings: STYLE_SANDBOX (docker|none), STYLE_SANDBOX_IMAGE, STYLE_SANDBOX_MEMORY, STYLE_SANDBOX_CPUS,
STYLE_SANDBOX_TIMEOUT_S, STYLE_CHECKS_WORKER_ID. See workers/style-checks/README.md.`;

/** Flags over environment over defaults. Refuses to run creator code unsandboxed in production. */
export function readConfig(argv: string[], env: NodeJS.ProcessEnv = process.env): CheckerConfig {
  const { values } = parseArgs({
    args: argv,
    options: { "worker-id": { type: "string" }, "exit-when-idle": { type: "string" }, poll: { type: "string" }, help: { type: "boolean", short: "h" } },
    strict: true,
  });
  if (values.help) throw new Error(USAGE);
  const e = getStyleChecksEnv(env);
  if (e.STYLE_SANDBOX === "none" && env.NODE_ENV === "production" && !e.STYLE_SANDBOX_ALLOW_UNSAFE) {
    throw new Error("STYLE_SANDBOX=none runs creators' code on this machine. Refusing in production. Use docker (or set STYLE_SANDBOX_ALLOW_UNSAFE on a machine with nothing on it).");
  }
  const int = (flag: string | undefined, fallback: number, name: string) => {
    if (flag === undefined) return fallback;
    const n = Number(flag);
    if (!Number.isInteger(n) || n < 0) throw new Error(`--${name} must be a whole number, got "${flag}"`);
    return n;
  };
  return {
    workerId: values["worker-id"] ?? e.STYLE_CHECKS_WORKER_ID ?? `${os.hostname()}-${process.pid}`,
    sandbox: e.STYLE_SANDBOX,
    image: e.STYLE_SANDBOX_IMAGE,
    memory: e.STYLE_SANDBOX_MEMORY,
    cpus: e.STYLE_SANDBOX_CPUS,
    timeoutS: e.STYLE_SANDBOX_TIMEOUT_S ?? 600,
    pollS: Math.max(1, int(values.poll, 5, "poll")),
    idleExitS: int(values["exit-when-idle"], 0, "exit-when-idle"),
  };
}
