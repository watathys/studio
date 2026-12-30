// Claude Code with nobody watching, in a locked folder. It gets a prompt, works until it is done, and its own summary of
// the run comes back.
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { claudeSettings } from "./box";
import { exists } from "./files";
import { TOOL_PATH, type FilmConfig } from "./paths";
import { sleep, start, stop } from "./process";

const APP_COPIES = path.join(os.homedir(), "Library/Application Support/Claude/claude-code");
const TOOLS = "Read,Edit,Write,Glob,Grep,Bash";
const POLL_MS = 2_000;
const LIMIT_WORDS = /(usage|session|weekly|hour|opus|your|rate) limit|out of (extra )?usage|credit balance/i;

/** The login has no Claude usage left for now: trying again at once cannot help. */
export class UsageLimitError extends Error {
  override name = "UsageLimitError";
}

/** Claude Code: where we were told, on the PATH, or the newest copy that comes with the Claude app. */
export async function findClaude(told: string | null): Promise<string> {
  const known = [...(told ? [told] : []), ...["/opt/homebrew/bin/claude", "/usr/local/bin/claude", path.join(os.homedir(), ".local/bin/claude")]];
  for (const p of known) if (await exists(p)) return p;
  const copies: { file: string; at: number }[] = [];
  for await (const file of fs.glob(path.join(APP_COPIES, "*/*/claude.app/Contents/MacOS/claude"))) copies.push({ file, at: (await fs.stat(file)).mtimeMs });
  const newest = copies.sort((a, b) => b.at - a.at)[0];
  if (!newest) throw new Error("Claude Code is not on this computer. Install it, or open the Claude app once.");
  return newest.file;
}

/** Only what Claude needs. The worker's own environment holds database keys, so none of it is passed on. */
export function claudeEnv(config: Pick<FilmConfig, "apiKey" | "configDir">, python: string): Record<string, string> {
  return {
    HOME: os.homedir(),
    USER: process.env.USER ?? "",
    LANG: "en_US.UTF-8",
    PATH: `${path.dirname(python)}:${TOOL_PATH}`,
    BASH_DEFAULT_TIMEOUT_MS: "600000",
    BASH_MAX_TIMEOUT_MS: "600000",
    ...(config.apiKey ? { ANTHROPIC_API_KEY: config.apiKey } : {}),
    ...(config.configDir ? { CLAUDE_CONFIG_DIR: config.configDir } : {}),
  };
}

export type ClaudeRun = { costUsd: number; turns: number; minutes: number };

/** The last line that is a result. Throws when there is none, or when the run ended in an error. */
export function parseRun(output: string): ClaudeRun {
  for (const line of output.split("\n").reverse()) {
    let r: Record<string, unknown> | null = null;
    try {
      r = JSON.parse(line) as Record<string, unknown> | null;
    } catch {
      continue;
    }
    if (r?.type !== "result") continue;
    if (r.is_error) {
      const reason = String(r.result ?? r.subtype ?? "no reason given").slice(0, 300);
      throw new (LIMIT_WORDS.test(reason) ? UsageLimitError : Error)(`Claude stopped early: ${reason}`);
    }
    return { costUsd: Number(r.total_cost_usd ?? 0), turns: Number(r.num_turns ?? 0), minutes: Number(r.duration_ms ?? 0) / 60_000 };
  }
  throw new Error("Claude stopped without finishing.");
}

export type ClaudeJob = {
  prompt: string;
  work: string;
  /** Folders outside `work` that may be read. */
  readable: string[];
  log: string;
  minutes: number;
  budgetUsd: number;
  python: string;
  signal: AbortSignal;
  /** Called every couple of seconds while it works. */
  tend(): Promise<void>;
};

export async function runClaude(config: FilmConfig, job: ClaudeJob): Promise<ClaudeRun> {
  const program = await findClaude(config.program);
  const shellSetup = path.join(config.configDir ?? path.join(os.homedir(), ".claude"), "shell-snapshots");
  const args = [
    "-p", job.prompt,
    "--model", config.model,
    "--output-format", "json",
    "--setting-sources", "local",
    "--settings", JSON.stringify(claudeSettings(job.work, job.readable, shellSetup)),
    "--strict-mcp-config",
    "--tools", TOOLS,
    "--max-budget-usd", String(job.budgetUsd),
    "--no-session-persistence",
  ];
  await fs.rm(job.log, { force: true });
  const claude = start(program, args, { cwd: job.work, env: claudeEnv(config, job.python), log: job.log });
  const deadline = Date.now() + job.minutes * 60_000;
  try {
    while (claude.running()) {
      job.signal.throwIfAborted();
      if (Date.now() > deadline) throw new Error(`Claude was still working after ${job.minutes} minutes.`);
      await job.tend();
      await Promise.race([claude.exited.catch(() => 0), sleep(POLL_MS, job.signal)]);
    }
    await claude.exited;
  } finally {
    await stop(claude);
  }
  return parseRun(await fs.readFile(job.log, "utf8"));
}
