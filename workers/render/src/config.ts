import os from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { getRenderWorkerEnv } from "@lore/shared/env";
import { filmConfig, type FilmConfig } from "./film/paths";

export type WorkerConfig = {
  workerId: string;
  /** Jobs at the same time. Each has its own Chrome. Two, so a film being built does not hold up everything else. */
  slots: number;
  /** Browser tabs per clip. */
  concurrency: number;
  styleKinds: string[];
  types: string[];
  idleExitS: number;
  pollS: number;
  gl: string;
  cacheDir: string;
  cacheGb: number;
  film: FilmConfig;
};

export const USAGE = `render worker

  pnpm worker [--jobs 2] [--concurrency 4] [--style-kinds 3d|2d|2d,3d] [--exit-when-idle 120]
              [--gl angle|swangle|angle-egl|egl] [--worker-id name] [--poll 3] [--types render,qa]

Every flag can also be set with RENDER_JOBS, RENDER_CONCURRENCY, RENDER_STYLE_KINDS, RENDER_EXIT_WHEN_IDLE_S,
RENDER_GL, RENDER_WORKER_ID, RENDER_POLL_S. Flags win.`;

/** Flags over environment over defaults. */
export function readConfig(argv: string[], env: NodeJS.ProcessEnv = process.env): WorkerConfig {
  const { values } = parseArgs({
    args: argv,
    options: {
      jobs: { type: "string" },
      concurrency: { type: "string" },
      "style-kinds": { type: "string" },
      "exit-when-idle": { type: "string" },
      gl: { type: "string" },
      "worker-id": { type: "string" },
      poll: { type: "string" },
      types: { type: "string" },
      help: { type: "boolean", short: "h" },
    },
    strict: true,
  });
  if (values.help) throw new Error(USAGE);

  const e = getRenderWorkerEnv(env);
  const int = (flag: string | undefined, fromEnv: number | undefined, fallback: number, name: string) => {
    if (flag === undefined) return fromEnv ?? fallback;
    const n = Number(flag);
    if (!Number.isInteger(n) || n < 0) throw new Error(`--${name} must be a whole number, got "${flag}"`);
    return n;
  };
  const list = (text: string | undefined, fallback: string[]) =>
    text ? text.split(",").map((s) => s.trim()).filter(Boolean) : fallback;

  const styleKinds = list(values["style-kinds"] ?? e.RENDER_STYLE_KINDS, ["2d", "3d"]);
  for (const k of styleKinds) if (k !== "2d" && k !== "3d") throw new Error(`unknown style kind "${k}" (use 2d, 3d or both)`);
  const cores = os.cpus().length;

  return {
    workerId: values["worker-id"] ?? e.RENDER_WORKER_ID ?? `${os.hostname()}-${process.pid}`,
    slots: Math.max(1, int(values.jobs, e.RENDER_JOBS, 2, "jobs")),
    concurrency: Math.max(1, int(values.concurrency, e.RENDER_CONCURRENCY, Math.max(1, Math.floor(cores / 2)), "concurrency")),
    styleKinds,
    types: list(values.types, ["render", "qa"]),
    idleExitS: int(values["exit-when-idle"], e.RENDER_EXIT_WHEN_IDLE_S, 0, "exit-when-idle"),
    pollS: Math.max(1, int(values.poll, e.RENDER_POLL_S, 3, "poll")),
    gl: values.gl ?? e.RENDER_GL ?? "angle",
    cacheDir: e.RENDER_CACHE_DIR ?? path.join(os.tmpdir(), "lore-render-cache"),
    cacheGb: e.RENDER_CACHE_GB ?? 20,
    film: filmConfig(e),
  };
}
