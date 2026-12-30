// The build's own renderer (scripts/worker.mjs of the kit) in the locked box. It starts when a job is waiting, and ends
// by itself when it is idle or stuck; a job it left behind starts it again.
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { ALL_BLOCKED, probeScript, rendererRules } from "./box";
import { builtText, exists } from "./files";
import { TOOL_PATH } from "./paths";
import { sleep, start, stop, type Started } from "./process";
import type { FilmTools } from "./tools";

const IDLE_EXIT_S = 900;
const POLL_MS = 1_000;
const PROBE_MS = 60_000;

export type Renderer = {
  /** Starts the program if a job is waiting and it is not running. */
  tend(): Promise<void>;
  /** Runs one job to its end and returns its log. */
  job(id: string, line: string, minutes: number, signal: AbortSignal): Promise<string>;
  close(): Promise<void>;
};

export function filmRenderer(work: string, tools: FilmTools, log: string): Renderer {
  const jobs = path.join(work, "lookdev/jobs");
  let program: Started | null = null;

  const boxed = (command: string[]): string[] => ["-p", rendererRules(work, [tools.root]), ...command];
  const env = (): Record<string, string> => ({
    HOME: path.join(work, "tmp/home"),
    TMPDIR: path.join(work, "tmp"),
    USER: process.env.USER ?? "",
    LANG: "en_US.UTF-8",
    PATH: TOOL_PATH,
    WORKER_IDLE_EXIT: String(IDLE_EXIT_S),
    FILM_PYTHON: tools.python,
    FILM_CHROME: tools.chrome,
    FILM_GL: process.env.RENDER_GL ?? "angle",
  });

  async function tend(): Promise<void> {
    if (program?.running()) return;
    const waiting = await fs.readdir(jobs).catch(() => [] as string[]);
    if (!waiting.some((f) => f.endsWith(".job"))) return;
    program = start("/usr/bin/sandbox-exec", boxed(["node", "scripts/worker.mjs"]), { cwd: work, env: env(), log });
  }

  return {
    tend,
    async job(id, line, minutes, signal) {
      const done = path.join(work, "lookdev/done", `${id}.log`);
      await fs.rm(done, { force: true });
      await fs.writeFile(path.join(jobs, `${id}.tmp`), `${line}\n`);
      await fs.rename(path.join(jobs, `${id}.tmp`), path.join(jobs, `${id}.job`));
      const deadline = Date.now() + minutes * 60_000;
      while (!(await exists(done))) {
        signal.throwIfAborted();
        if (Date.now() > deadline) throw new Error(`the ${line.split(" ")[0]} render took longer than ${minutes} minutes`);
        await tend();
        await sleep(POLL_MS, signal);
      }
      const text = await builtText(work, `lookdev/done/${id}.log`);
      const last = text.split("\n").find((l) => l.startsWith("FAILED"));
      if (last) throw new Error(`the ${line.split(" ")[0]} render failed: ${last.slice(0, 400)}`);
      return text;
    },
    close: () => stop(program),
  };
}

/** Has the box try to get out before anything untrusted runs in it, and looks at what really happened. */
export async function checkBox(work: string, tools: FilmTools, homeFile: string): Promise<void> {
  const outside = path.join(path.dirname(work), "zz-escaped.txt");
  const probe = path.join(work, "tmp/probe.sh");
  await fs.writeFile(probe, probeScript(outside, homeFile));
  await new Promise<void>((resolve) => {
    execFile("/usr/bin/sandbox-exec", ["-p", rendererRules(work, [tools.root]), "/bin/bash", "tmp/probe.sh"], { cwd: work, env: { PATH: TOOL_PATH } as never, timeout: PROBE_MS }, () => resolve());
  });
  const escaped = await exists(outside);
  await fs.rm(outside, { force: true });
  const said = await builtText(work, "probe.txt");
  await fs.rm(path.join(work, "probe.txt"), { force: true });
  if (escaped || said !== ALL_BLOCKED) throw new Error("the film's box is not closed, so nothing will be built");
}
