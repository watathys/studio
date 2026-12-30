// The folder of a film: made from the kit, kept as an archive when the film is good, and opened again from that archive
// for every change. So a change that goes wrong never touches the film that was good.
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type { FilmLook } from "@lore/shared";
import { run } from "../render/media";
import { exists } from "./files";
import { kitDir, type FilmPaths } from "./paths";
import type { FilmTools } from "./tools";

/** Not part of the source: installed, made again, or only useful during the build. */
const NOT_SOURCE = ["node_modules", "tmp", "lookdev", "out", ".claude", "probe.txt"];
const KIT_PARTS = ["src", "audio", "scripts", "public", "example", "GUIDE.md", "LICENSE", "package.json", "tsconfig.json", "remotion.config.ts"];
const WORK_DIRS = ["voice/takes", "assets", "feedback", "out", "tmp/home", "lookdev/jobs", "lookdev/done", "lookdev/out", "src/films/film"];
const MIN_FREE_BYTES = 6 * 1024 ** 3;

export type FolderState = {
  /** What the folder is for: the work and everything it was given. The same key again means: go on where it stopped. */
  key: string;
  /** The version the folder holds, once it passed its checks. */
  version: number | null;
};

export const keyOf = (what: unknown): string => createHash("sha256").update(JSON.stringify(what)).digest("hex").slice(0, 24);

export async function readState(paths: FilmPaths): Promise<FolderState | null> {
  try {
    const s = JSON.parse(await fs.readFile(paths.state, "utf8")) as Partial<FolderState> | null;
    return typeof s?.key === "string" ? { key: s.key, version: typeof s.version === "number" ? s.version : null } : null;
  } catch {
    return null;
  }
}
export const writeState = (paths: FilmPaths, state: FolderState): Promise<void> => fs.writeFile(paths.state, JSON.stringify(state));

async function roomFor(paths: FilmPaths): Promise<void> {
  await fs.mkdir(paths.logs, { recursive: true });
  const disk = await fs.statfs(paths.home);
  if (disk.bavail * disk.bsize < MIN_FREE_BYTES) throw new Error("less than 6 GB is free on this computer, so a film cannot be built");
}

async function finishFolder(work: string, tools: FilmTools): Promise<void> {
  for (const d of WORK_DIRS) await fs.mkdir(path.join(work, d), { recursive: true });
  await fs.rm(path.join(work, "node_modules"), { recursive: true, force: true });
  // -c: a copy-on-write clone. The real folder, not a link to it: the bundler writes a cache beside its packages.
  await run("/bin/cp", ["-c", "-R", tools.modules, path.join(work, "node_modules")]);
}

/** A new folder from the kit. */
export async function newFolder(paths: FilmPaths, look: FilmLook, tools: FilmTools): Promise<void> {
  await roomFor(paths);
  await fs.rm(paths.work, { recursive: true, force: true });
  await fs.mkdir(paths.work, { recursive: true });
  const kit = kitDir(look);
  for (const part of KIT_PARTS) await fs.cp(path.join(kit, part), path.join(paths.work, part), { recursive: true });
  await finishFolder(paths.work, tools);
}

/** The folder of a film that was good, from its archive. */
export async function openArchive(paths: FilmPaths, archive: string, look: FilmLook, tools: FilmTools): Promise<void> {
  await roomFor(paths);
  await fs.rm(paths.work, { recursive: true, force: true });
  await fs.mkdir(paths.work, { recursive: true });
  await run("/usr/bin/tar", ["-xzf", archive, "-C", paths.work]);
  // The tools and the rules are always today's, so a rule we fixed holds for changes to older films too.
  for (const part of ["scripts", "GUIDE.md"]) await fs.cp(path.join(kitDir(look), part), path.join(paths.work, part), { recursive: true, force: true });
  await finishFolder(paths.work, tools);
}

/** Packs the film's source. Returns where it is. */
export async function archive(paths: FilmPaths): Promise<string> {
  const tmp = `${paths.good}.part`;
  await run("/usr/bin/tar", ["-czf", tmp, ...NOT_SOURCE.flatMap((n) => ["--exclude", `./${n}`]), "-C", paths.work, "."]);
  await fs.rename(tmp, paths.good);
  return paths.good;
}

/** Takes away what an earlier run left that would be read as this run's answer. */
export async function clearAnswers(work: string): Promise<void> {
  for (const f of ["REVIEW.md", "STUCK.md", "CRITIQUE.md", ".claude", "CLAUDE.md"]) await fs.rm(path.join(work, f), { recursive: true, force: true });
  for (const f of await fs.readdir(path.join(work, "lookdev/jobs")).catch(() => [] as string[])) await fs.rm(path.join(work, "lookdev/jobs", f), { force: true });
}

/** node_modules and scratch files go once a film is done: half a gigabyte each, and made again in a second. */
export async function tidy(paths: FilmPaths): Promise<void> {
  for (const d of ["node_modules", "tmp"]) await fs.rm(path.join(paths.work, d), { recursive: true, force: true });
}

export const hasFolder = (paths: FilmPaths): Promise<boolean> => exists(path.join(paths.work, "scripts/worker.mjs"));
