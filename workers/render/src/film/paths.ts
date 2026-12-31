import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { FilmLook } from "@lore/shared";

const KIT_ROOT = fileURLToPath(new URL("../../../../packages/film-kit/", import.meta.url));

/**
 * The two ways a film can be made. The kit, the rules and the final check are the same.
 * - sonnet: Sonnet builds it and does its own last check. About $2.50 a film (list price, 2026-12-30).
 * - opus: the careful way. Opus builds it, then a second Claude who did not make it looks at every scene and fixes it. About $11.
 */
export const FILM_WAYS = { sonnet: { model: "sonnet", secondLook: false }, opus: { model: "opus", secondLook: true } } as const;
export type FilmWay = keyof typeof FILM_WAYS;
const USUAL_WAY: FilmWay = "sonnet";

export type FilmConfig = {
  /** Where films are built: one folder per project, plus the shared tools. */
  dir: string;
  /** Claude Code. Null: look for it. */
  program: string | null;
  model: string;
  /** A second Claude judges and fixes a new film before it is saved. */
  secondLook: boolean;
  /** An API key to build with. Null: the login of this computer. */
  apiKey: string | null;
  /** Another login than the usual one: a CLAUDE_CONFIG_DIR. */
  configDir: string | null;
};

type FilmEnv = { FILM_WAY?: FilmWay | undefined } & Partial<Record<"FILM_DIR" | "FILM_CLAUDE_PATH" | "FILM_MODEL" | "FILM_ANTHROPIC_API_KEY" | "FILM_CLAUDE_CONFIG_DIR", string | undefined>>;

export const filmConfig = (env: FilmEnv): FilmConfig => ({
  dir: env.FILM_DIR ?? path.join(os.homedir(), ".lore-films"),
  program: env.FILM_CLAUDE_PATH ?? null,
  model: env.FILM_MODEL ?? FILM_WAYS[env.FILM_WAY ?? USUAL_WAY].model,
  secondLook: FILM_WAYS[env.FILM_WAY ?? USUAL_WAY].secondLook,
  apiKey: env.FILM_ANTHROPIC_API_KEY ?? null,
  configDir: env.FILM_CLAUDE_CONFIG_DIR ?? null,
});

/** What every film starts from, whatever its style. */
export const KIT_DIR = path.join(KIT_ROOT, "film");
/** A style: its design notes (LOOK.md) and the code that paints it (src/look in a film's folder). */
export const lookDir = (look: FilmLook): string => path.join(KIT_ROOT, "looks", look);

/**
 * How a style is drawn. Styles that share a craft share its machinery and its rules, and nothing you can see.
 * - 3d: people on cards in a lit 3D place, every frame painted over.
 * - flat: drawn by hand on a page of 1080 x 1920, each style with its own people, places and scene changes.
 * - book: folded paper in a real pop-up book.
 * - light: threads of light in the dark, in 3D.
 */
export type Craft = "3d" | "flat" | "book" | "light" | "diorama";
export const CRAFT: Record<FilmLook, Craft> = {
  "style-short": "3d", impasto: "3d", "paper-pop-up": "book",
  "mid-century": "flat", existential: "flat", "rubber-hose": "flat", "stick-figure": "flat", "retro-anime": "flat",
  watercolor: "flat", woodblock: "flat", "folk-art": "flat", "light-painting": "light", "paper-cutout": "flat", collage: "flat", "paper-diorama": "diorama",
};
/** The rules and the cheat sheet of a craft, and the part about sound that all of them share. */
export const WAYS_DIR = path.join(KIT_ROOT, "ways");

export type FilmPaths = {
  /** The project's own folder. Only the worker writes here. */
  home: string;
  /** The folder the film is built in: the only place Claude and the renderer can write. */
  work: string;
  state: string;
  /** The source of the last film that passed its checks. */
  good: string;
  /** How far a build got ("built" or "looked"), so a job that starts over does not pay for the same step twice. */
  built: string;
  /** The draft as the builder left it, for when the second look goes wrong. Its source is `good`. */
  first: string;
  logs: string;
};

export function filmPaths(config: FilmConfig, projectId: string): FilmPaths {
  if (!/^[0-9a-f-]{36}$/.test(projectId)) throw new Error("bad project id");
  const home = path.join(config.dir, projectId);
  return { home, work: path.join(home, "work"), state: path.join(home, "state.json"), good: path.join(home, "good.tgz"), built: path.join(home, "built"), first: path.join(home, "first.mp4"), logs: path.join(home, "logs") };
}

/** Where the source of a version is kept in the renders bucket, so any computer can change it or render its final. */
export const sourcePath = (projectId: string, version: number): string => `${projectId}/film/v${version}.tgz`;

/** Programs a build may use. Never the worker's own PATH. */
export const TOOL_PATH = "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin";
