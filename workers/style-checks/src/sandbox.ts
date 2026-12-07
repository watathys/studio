import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

export interface SandboxRun {
  /** The pack, unzipped. Mounted read-only. */
  inputDir: string;
  /** Where the check writes result.json, stills and the bundle. */
  outputDir: string;
  timeoutMs: number;
}

export interface SandboxResult {
  exitCode: number | null;
  timedOut: boolean;
  /** The tail of what the check printed. Written by the creator's code: never shown unescaped, never trusted. */
  log: string;
}

/** Runs `lore-style check` on an unzipped pack somewhere it can do no harm, and says how it went. */
export interface SandboxRunner {
  run(r: SandboxRun): Promise<SandboxResult>;
}

export interface DockerConfig {
  image: string;
  memory: string;
  cpus: number;
  /** Numeric uid:gid the container runs as (the worker's own, so the output files are the worker's). */
  user: string;
  /** Unique, so a timeout can kill exactly this container. */
  name: string;
}

/** What the container runs. The scale is 0.5: 540 x 960 stills. */
export const CHECK_COMMAND = ["node", "packages/style-sdk/bin/lore-style.mjs", "check", "--src", "/input", "--out", "/output", "--scale", "0.5", "--preview"];

/**
 * The `docker run` arguments. Everything here is there to make the creator's code harmless:
 * no network, a read-only root filesystem, no capabilities, no new privileges, a non-root user, bounded memory, CPU and
 * process count, the pack mounted read-only, and one writable output folder (plus a RAM-backed /tmp).
 * No environment from the worker is passed in: the container never sees a secret.
 */
export function dockerArgs(cfg: DockerConfig, r: Pick<SandboxRun, "inputDir" | "outputDir">): string[] {
  return [
    "run", "--rm", "--name", cfg.name,
    "--network", "none",
    "--read-only",
    "--cap-drop", "ALL",
    "--security-opt", "no-new-privileges",
    "--pids-limit", "512",
    "--memory", cfg.memory, "--memory-swap", cfg.memory,
    "--cpus", String(cfg.cpus),
    "--user", cfg.user,
    "--tmpfs", "/tmp:rw,exec,nosuid,size=2g,mode=1777",
    "-e", "HOME=/tmp", "-e", "RENDER_GL=swangle", "-e", "STYLE_SANDBOX=docker",
    "-v", `${path.resolve(r.inputDir)}:/input:ro`,
    "-v", `${path.resolve(r.outputDir)}:/output:rw`,
    cfg.image,
    ...CHECK_COMMAND,
  ];
}

const TAIL = 4000;
const tail = (s: string) => (s.length > TAIL ? s.slice(-TAIL) : s);

/** Spawns a process, keeps the end of its output, and kills it (with `kill`) after the timeout. */
function run(cmd: string, args: string[], opts: { env: NodeJS.ProcessEnv; cwd?: string; timeoutMs: number; kill: () => void }): Promise<SandboxResult> {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { env: opts.env, ...(opts.cwd ? { cwd: opts.cwd } : {}), stdio: ["ignore", "pipe", "pipe"] });
    let log = "";
    const add = (d: Buffer) => {
      log = tail(log + d.toString("utf8"));
    };
    child.stdout.on("data", add);
    child.stderr.on("data", add);
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      opts.kill();
      child.kill("SIGKILL");
    }, opts.timeoutMs);
    child.on("error", (e) => {
      clearTimeout(timer);
      resolve({ exitCode: null, timedOut: false, log: tail(`${log}\ncould not start ${cmd}: ${e.message}`) });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ exitCode: code, timedOut, log });
    });
  });
}

export function dockerRunner(cfg: Omit<DockerConfig, "name" | "user"> & { user?: string }): SandboxRunner {
  let n = 0;
  return {
    run(r) {
      const name = `lore-style-check-${process.pid}-${Date.now()}-${n++}`;
      const user = cfg.user ?? `${process.getuid?.() ?? 1000}:${process.getgid?.() ?? 1000}`;
      const args = dockerArgs({ ...cfg, user, name }, r);
      return run("docker", args, {
        env: { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", ...(process.env.DOCKER_HOST ? { DOCKER_HOST: process.env.DOCKER_HOST } : {}) },
        timeoutMs: r.timeoutMs,
        kill: () => void spawn("docker", ["kill", name], { stdio: "ignore" }).on("error", () => undefined),
      });
    },
  };
}

/** The repo root (workers/style-checks/src -> ../../..). */
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

/**
 * What a check run on this machine is allowed to see: a PATH and a scratch HOME, nothing else. In particular none of the
 * worker's own variables (Supabase service key, API keys).
 */
export function directEnv(source: NodeJS.ProcessEnv, home: string): NodeJS.ProcessEnv {
  return {
    PATH: source.PATH ?? "",
    HOME: home,
    TMPDIR: home,
    ...(source.RENDER_CHROME_PATH ? { RENDER_CHROME_PATH: source.RENDER_CHROME_PATH } : {}),
    ...(source.RENDER_GL ? { RENDER_GL: source.RENDER_GL } : {}),
    STYLE_SANDBOX: "none",
  };
}

/**
 * Development only: runs the check as a plain child process. The creator's code then runs as you, with your files and
 * your network. The worker refuses to start with this in production unless STYLE_SANDBOX_ALLOW_UNSAFE is set.
 */
export function directRunner(scratchHome: string): SandboxRunner {
  return {
    run: (r) =>
      run("node", ["packages/style-sdk/bin/lore-style.mjs", "check", "--src", r.inputDir, "--out", r.outputDir, "--scale", "0.5", "--preview"], {
        env: directEnv(process.env, scratchHome),
        cwd: REPO_ROOT,
        timeoutMs: r.timeoutMs,
        kill: () => undefined,
      }),
  };
}
