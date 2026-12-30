import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";

const POLITE_MS = 5_000;

export type Started = { child: ChildProcess; exited: Promise<number>; running(): boolean };

/** Starts a program in a process group of its own, with its output in a file and exactly the environment given. */
export function start(cmd: string, args: readonly string[], opts: { cwd: string; env: Record<string, string>; log: string }): Started {
  const out = fs.openSync(opts.log, "a");
  const child = spawn(cmd, [...args], { cwd: opts.cwd, env: opts.env as NodeJS.ProcessEnv, stdio: ["ignore", out, out], detached: true });
  fs.closeSync(out);
  let done = false;
  const exited = new Promise<number>((resolve, reject) => {
    child.on("error", (e) => {
      done = true;
      reject(new Error(`could not start ${cmd}: ${e.message}`));
    });
    child.on("exit", (code) => {
      done = true;
      resolve(code ?? 1);
    });
  });
  exited.catch(() => undefined); // whoever waits gets it; nobody waiting must not end the worker
  return { child, exited, running: () => !done };
}

/** Ends a program and everything it started: politely first, so Chrome closes its files. */
export async function stop(p: Started | null): Promise<void> {
  const pid = p?.child.pid;
  if (!p || !pid) return;
  for (const signal of ["SIGTERM", "SIGKILL"] as const) {
    try {
      process.kill(-pid, signal);
    } catch {
      return; // the group is gone
    }
    await Promise.race([p.exited.catch(() => 0), new Promise((r) => setTimeout(r, POLITE_MS))]);
  }
}

export const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal?.aborted) return resolve();
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener("abort", done, { once: true });
  });
