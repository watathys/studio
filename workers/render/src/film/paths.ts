import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { FilmLook } from "@lore/shared";

const KIT_ROOT = fileURLToPath(new URL("../../../../packages/film-kit/", import.meta.url));

export type FilmConfig = {
  /** Where films are built: one folder per project, plus the shared tools. */
  dir: string;
  /** Claude Code. Null: look for it. */
  program: string | null;
  model: string;
  /** An API key to build with. Null: the login of this computer. */
  apiKey: string | null;
  /** Another login than the usual one: a CLAUDE_CONFIG_DIR. */
  configDir: string | null;
};

type FilmEnv = Partial<Record<"FILM_DIR" | "FILM_CLAUDE_PATH" | "FILM_MODEL" | "FILM_ANTHROPIC_API_KEY" | "FILM_CLAUDE_CONFIG_DIR", string | undefined>>;

export const filmConfig = (env: FilmEnv): FilmConfig => ({
  dir: env.FILM_DIR ?? path.join(os.homedir(), ".lore-films"),
  program: env.FILM_CLAUDE_PATH ?? null,
  model: env.FILM_MODEL ?? "opus",
  apiKey: env.FILM_ANTHROPIC_API_KEY ?? null,
  configDir: env.FILM_CLAUDE_CONFIG_DIR ?? null,
});

export const kitDir = (look: FilmLook): string => path.join(KIT_ROOT, look);

export type FilmPaths = {
  /** The project's own folder. Only the worker writes here. */
  home: string;
  /** The folder the film is built in: the only place Claude and the renderer can write. */
  work: string;
  state: string;
  /** The source of the last film that passed its checks. */
  good: string;
  /** The first whole draft of a build, before the second look at it. */
  first: string;
  logs: string;
};

export function filmPaths(config: FilmConfig, projectId: string): FilmPaths {
  if (!/^[0-9a-f-]{36}$/.test(projectId)) throw new Error("bad project id");
  const home = path.join(config.dir, projectId);
  return { home, work: path.join(home, "work"), state: path.join(home, "state.json"), good: path.join(home, "good.tgz"), first: path.join(home, "first.mp4"), logs: path.join(home, "logs") };
}

/** Where the source of a version is kept in the renders bucket, so any computer can change it or render its final. */
export const sourcePath = (projectId: string, version: number): string => `${projectId}/film/v${version}.tgz`;

/** Programs a build may use. Never the worker's own PATH. */
export const TOOL_PATH = "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin";
