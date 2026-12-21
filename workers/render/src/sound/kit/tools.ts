import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { KitMusic, KitSfx } from "@lore/shared";

const WORKER_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
export const KIT_DIR = join(WORKER_DIR, "sound-kit");
/** Where the finished sounds go, ready for `sound:seed`. Not in git: the kit list makes them again. */
export const OUT_DIR = join(WORKER_DIR, ".renders/sound-kit");

const TOOLS_DIR = join(WORKER_DIR, ".sound-tools");
const PYTHON = join(TOOLS_DIR, "venv/bin/python");
const EARSHOT = join(TOOLS_DIR, "venv/bin/earshot");
const SFXWRIGHT = join(TOOLS_DIR, "sfxwright/skills/sfxwright/scripts/sfx.py");
const LISTEN = join(KIT_DIR, "listen.py");
const SAMPLE_RATE = "48000";

export function assertTools(): void {
  const missing = [PYTHON, EARSHOT, SFXWRIGHT].filter((f) => !existsSync(f));
  if (missing.length) throw new Error("earshot and sfxwright are not installed yet. Run `pnpm sound:tools` first.");
}

/** Runs a program and returns what it printed. `okCodes`: exit codes that are an answer, not a failure. */
function run(command: string, args: string[], opts: { stdin?: string; okCodes?: number[] } = {}): Promise<string> {
  return new Promise((done, reject) => {
    const proc = spawn(command, args);
    let stdout = "";
    let stderr = "";
    proc.stdout.on("data", (c: Buffer) => (stdout += c.toString()));
    proc.stderr.on("data", (c: Buffer) => (stderr += c.toString()));
    proc.on("error", (e) => reject(new Error(`could not start ${command}: ${e.message}`)));
    proc.on("close", (code) => {
      if (code !== null && (opts.okCodes ?? [0]).includes(code)) return done(stdout);
      reject(new Error(`${args.slice(0, 4).join(" ")} failed (${code}): ${(stderr || stdout).trim().slice(-400)}`));
    });
    proc.stdin.on("error", () => {}); // a program that stops reading early is reported by its exit code
    proc.stdin.end(opts.stdin ?? "");
  });
}

const sfxwright = (args: string[], okCodes?: number[]) => run(PYTHON, ["-I", SFXWRIGHT, ...args], okCodes ? { okCodes } : {});

type Recipe = KitSfx | KitMusic;

/** The earshot command line for one sound. */
export function earshotArgs(entry: Recipe, design: string, out: string): string[] {
  const { dur, seed, events, pitch, voice, energy, motion, lufs } = entry;
  const options = Object.entries({ dur, seed, events, pitch, voice, energy, motion, lufs });
  return ["make", "--sound", design, "-o", out, ...(entry.mono ? ["--mono"] : []), ...options.flatMap(([name, value]) => (value === undefined ? [] : [`--${name}=${value}`]))];
}

export const makeWithEarshot = (entry: Recipe, design: string, out: string) => run(EARSHOT, earshotArgs(entry, design, out));

/** The sfxwright command line for one sound. */
export function synthArgs(entry: Recipe, recipe: string, out: string): string[] {
  const params = Object.entries(entry.params ?? {}).flatMap(([name, value]) => ["--param", `${name}=${value}`]);
  return ["synth", recipe, "--out", out, "--sr", SAMPLE_RATE, "--seed", String(entry.seed ?? 0), ...params];
}

export const makeWithSfxwright = (entry: Recipe, recipe: string, out: string) => sfxwright(synthArgs(entry, recipe, out));

/** Removes silence, DC and hard edges from a downloaded sound. */
export const tidy = (input: string, out: string) => sfxwright(["edit", "--op", "tidy", input, out]);

/**
 * The faults sfxwright's own calibration found reliable. Its others (clicks, noise floor, silence at the ends) also
 * fire on sounds that are meant to crackle or fade, and the mixer already lines up and fades every sound.
 */
const REAL_FAULTS = new Set(["CLIP", "DC", "CUT_HEAD", "CUT_TAIL", "MONO_LOSS"]);

export type Check = { file: string; flags: string[] };

/** The measured faults in each file, `--mono` included: most people hear these on one phone speaker. */
export async function checkFiles(files: string[]): Promise<Check[]> {
  const out = await sfxwright(["check", "--json", "--mono", ...files], [0, 1]);
  const { files: rows } = JSON.parse(out) as { files: { file: string; flags: string[] }[] };
  return rows.map((r) => ({ file: r.file, flags: r.flags.filter((f) => REAL_FAULTS.has(f)) }));
}

export type Heard = { path: string; z: number; verdict: string; like: string[] };

/** What earshot's listening model makes of each file, next to what it should be. */
export async function listen(items: { path: string; text: string }[]): Promise<Heard[]> {
  const out = await run(PYTHON, [LISTEN], { stdin: JSON.stringify(items) });
  return out
    .split("\n")
    .filter((line) => line.startsWith("{"))
    .map((line) => JSON.parse(line) as Heard);
}
