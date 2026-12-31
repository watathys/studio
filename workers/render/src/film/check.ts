// Is the finished film really a film? Measured by us, with the kit's own scan (never the copy in the build's folder).
import path from "node:path";
import { FilmScanSchema, FilmWordsSchema, sentenceShots, tidyShots, type FilmShot, type FilmWord } from "@lore/shared";
import { probeVideo, run } from "../render/media";
import { builtFile, builtJson, builtText } from "./files";
import { KIT_DIR } from "./paths";
import type { FilmTools } from "./tools";

const SECONDS = { min: 8, max: 120 };
/** The last word may end this long before the film does. */
const TAIL_S = 2.5;
const REVIEW_CHARS = 1200;
/** How the renderer starts a line about a person who stands inside a table (engine/inside.ts in the kit). */
const CLASH = "[clash] ";
const MOST_CLASHES = 8;

export type CheckedFilm = {
  video: string;
  seconds: number;
  shots: FilmShot[];
  words: FilmWord[];
  /** What the builder has to say to the client. */
  review: string;
  /** Things worth another try, in words a builder can act on. Empty: good. */
  problems: string[];
};

/** Throws when there is no film to show at all. */
export async function checkFilm(work: string, tools: Pick<FilmTools, "python">, name: "draft" | "final" = "draft"): Promise<CheckedFilm> {
  const video = await builtFile(work, `out/${name}.mp4`);
  const stuck = await builtText(work, "STUCK.md", 400);
  if (!video) throw new Error(stuck ? `The film could not be finished: ${stuck}` : "The film was not finished: there is no draft.");

  const info = await probeVideo(video);
  const seconds = info.frames / 30;
  if (seconds < SECONDS.min || seconds > SECONDS.max) throw new Error(`the film is ${seconds.toFixed(1)} seconds long`);
  if (Math.round(info.fps) !== 30 || Math.abs(info.width / info.height - 9 / 16) > 0.01) throw new Error(`the film is ${info.width} x ${info.height} at ${info.fps} frames a second`);

  const words = FilmWordsSchema.parse(await builtJson(work, "src/films/film/words.json"));
  const listed = tidyShots(await builtJson(work, "shots.json"), seconds);
  const scan = FilmScanSchema.parse(JSON.parse((await run(tools.python, [path.join(KIT_DIR, "scripts/scan.py"), video, "--json"])).stdout.toString()));
  const last = words[words.length - 1]!.e;
  const clashes = (await builtText(work, `out/${name}.clashes.txt`, 4000)).split("\n").filter((l) => l.startsWith(CLASH)).map((l) => l.slice(CLASH.length)).slice(0, MOST_CLASHES);

  const problems = [
    ...scan.problems,
    ...clashes,
    ...(info.audio ? [] : ["the film has no sound"]),
    ...(last > seconds + 0.05 ? [`the voice ends at ${last.toFixed(1)} s but the film at ${seconds.toFixed(1)} s, so the last words are cut off`] : []),
    ...(seconds - last > TAIL_S ? [`the film goes on for ${(seconds - last).toFixed(1)} s after the last word`] : []),
    ...(listed ? [] : ["shots.json is missing, or does not cover the film from start to end without gaps"]),
    ...(stuck ? [`STUCK.md says: ${stuck}`] : []),
  ];
  return { video, seconds, shots: listed ?? sentenceShots(words, seconds), words, review: plain(await builtText(work, "REVIEW.md", REVIEW_CHARS)), problems };
}

/** The app shows it as it is, so without headings and stars. */
const plain = (markdown: string): string => markdown.replace(/^#+ .*$/gm, "").replace(/\*\*/g, "").trim();
