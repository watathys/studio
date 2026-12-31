// One film job, from the claimed row to the finished video in Review:
//   build:  folder from the kit > voice > Claude builds, judges and fixes its own film > (the careful way: a second Claude does too) > check > save
//   revise: folder of the last good version > the notes with pictures > Claude changes it > check > save
//   final:  folder of the version > the same film at full size > check > save
import fs from "node:fs/promises";
import path from "node:path";
import {
  filmShotList, FPS, videoPath, type FilmWork, type RenderJobPayload, type RenderJobResult, type WhatChanged,
} from "@lore/shared";
import { PermanentError } from "../jobs/loop";
import type { JobContext } from "../jobs/types";
import { fitVideo, probeVideo, run, thumbOf } from "../render/media";
import type { RenderStore } from "../render/store";
import { frameJpeg } from "../voice/audio/ffmpeg";
import { checkFilm, type CheckedFilm } from "./check";
import { runClaude, type ClaudeRun } from "./claude";
import { exists } from "./files";
import { archive, clearAnswers, hasFolder, keyOf, newFolder, openArchive, readState, tidy, writeState } from "./folder";
import { filmPaths, sourcePath, type FilmConfig, type FilmPaths } from "./paths";
import { sleep } from "./process";
import { buildPrompt, repairPrompt, revisePrompt, secondLookPrompt } from "./prompts";
import { checkBox, filmRenderer, type Renderer } from "./renderer";
import type { FilmMaterial, FilmNote, FilmStore } from "./store";
import { filmTools, type FilmTools } from "./tools";

type VideoPayload = Extract<RenderJobPayload, { kind: "draft" | "final" }>;
export type FilmJob = VideoPayload & { film: FilmWork };

export type FilmDeps = { config: FilmConfig; store: FilmStore; files: RenderStore; ctx: JobContext; log?: (m: string) => void };

/** Minutes and dollars each step may take. The dollars are a guard against a run that goes round in circles. */
const LIMITS = {
  build: { minutes: 90, budgetUsd: 30 },
  "second look": { minutes: 45, budgetUsd: 15 },
  revise: { minutes: 45, budgetUsd: 15 },
  repair: { minutes: 25, budgetUsd: 8 },
  finalMinutes: 60,
} as const;
/** Waits before another try at saving: a finished film must not be lost to a bad connection. */
const SAVE_AGAIN_S = [5, 20, 60] as const;
/** What a pin without a circle points at. */
const PIN = { w: 0.2, h: 0.12 } as const;
const FULL_WIDTH = 1080;

type Session = FilmDeps & { projectId: string; paths: FilmPaths; tools: FilmTools; renderer: Renderer; runs: ClaudeRun[] };

export async function runFilmJob(payload: FilmJob, projectId: string, deps: FilmDeps): Promise<RenderJobResult> {
  if (process.platform !== "darwin") throw new PermanentError("films are built on a Mac: this worker is not on one");
  const paths = filmPaths(deps.config, projectId);
  await fs.mkdir(paths.logs, { recursive: true });
  deps.ctx.progress({ label: "Getting everything ready", done: 0, total: 0 });
  const tools = await filmTools(deps.config, deps.log);
  const renderer = filmRenderer(paths.work, tools, path.join(paths.logs, "renderer.log"));
  const session: Session = { ...deps, projectId, paths, tools, renderer, runs: [] };
  try {
    if (payload.film.do === "final") return await renderFinal(payload, session);
    return payload.film.do === "build" ? await build(payload, payload.film, session) : await revise(payload, payload.film, session);
  } catch (e) {
    if (deps.ctx.signal.aborted) throw e; // handed back to the queue; the next run goes on in the same folder
    throw new PermanentError(e instanceof Error ? e.message : String(e)); // a second try would cost as much as the first
  } finally {
    await renderer.close();
    if (session.runs.length) deps.log?.(`film ${projectId}: ${session.runs.map((r) => `${r.minutes.toFixed(0)} min, $${r.costUsd.toFixed(2)}`).join(" + ")}`);
  }
}

// ---------------------------------------------------------------- build --

async function build(payload: FilmJob, film: Extract<FilmWork, { do: "build" }>, s: Session): Promise<RenderJobResult> {
  const material = await s.store.loadMaterial(s.projectId, film.hook);
  const notes = film.note_ids.length ? await s.store.loadNotes(film.note_ids) : [];
  const key = keyOf({ do: "build", version: payload.version, look: film.look, ...material, notes });
  const resumed = await sameWork(s.paths, key);
  if (!resumed) {
    for (const old of [s.paths.built, s.paths.first]) await fs.rm(old, { force: true });
    await newFolder(s.paths, film.look, s.tools);
    await checkBox(s.paths.work, s.tools, path.join(process.cwd(), "package.json"));
    await writeMaterial(material, notes, s);
    await writeState(s.paths, { key, version: null });
  }
  if (!(await exists(s.paths.built))) {
    await clearAnswers(s.paths.work);
    await claude(s, "build", (now, minutes) => buildPrompt(now, minutes, resumed), buildStage);
    await checkFilm(s.paths.work, s.tools); // throws when there is nothing to judge
    if (s.config.secondLook) {
      await archive(s.paths);
      await fs.copyFile(path.join(s.paths.work, "out/draft.mp4"), s.paths.first);
    }
    await fs.writeFile(s.paths.built, "built");
  }
  if (s.config.secondLook && (await fs.readFile(s.paths.built, "utf8")) !== "looked") {
    await secondLook(film.look, s);
    await fs.writeFile(s.paths.built, "looked");
  }
  const made = await goodFilm(s);
  return deliver(payload, s, made, notes.length ? changesOf(made, payload.version - 1) : null, film.note_ids);
}

/** Someone who did not make the film judges it and fixes it. If that goes wrong, the first film still counts. */
async function secondLook(look: FilmWork["look"], s: Session): Promise<void> {
  if (!(await exists(s.paths.first))) return; // built before this way was switched on: nothing to go back to, so leave it
  try {
    await claude(s, "second look", secondLookPrompt, () => "Checking every scene with fresh eyes");
    await checkFilm(s.paths.work, s.tools);
  } catch (e) {
    if (s.ctx.signal.aborted) throw e;
    s.log?.(`the second look did not finish, so the first film is used: ${e instanceof Error ? e.message : String(e)}`);
    await s.renderer.close();
    await openArchive(s.paths, s.paths.good, look, s.tools);
    await fs.copyFile(s.paths.first, path.join(s.paths.work, "out/draft.mp4"));
  }
}

/** The script, the client and the recording, as files. The voice is tightened here, so the build starts from its words. */
async function writeMaterial({ brief, hook, body, pictures }: FilmMaterial, notes: readonly FilmNote[], s: Session): Promise<void> {
  const work = s.paths.work;
  await fs.writeFile(path.join(work, "BRIEF.json"), JSON.stringify({ ...brief, ...(notes.length ? { said_about_the_last_version: notes.map((n) => n.text) } : {}) }, null, 2));
  for (const [name, take] of [["hook", hook], ["body", body]] as const) {
    await s.store.fetch("voice", take.path, path.join(work, `voice/takes/${name}.wav`));
    await fs.writeFile(path.join(work, `voice/takes/${name}.json`), JSON.stringify(take.words));
  }
  await run(s.tools.python, [path.join(work, "scripts/voice.py")]);

  const shown: { file: string; shows: string }[] = [];
  for (const [i, picture] of pictures.entries()) {
    const file = `screen-${i + 1}${path.extname(picture.path) || ".jpg"}`;
    try {
      await s.store.fetch("pictures", picture.path, path.join(work, "assets", file));
      shown.push({ file, shows: picture.shows });
    } catch (e) {
      s.log?.(`a picture of the website could not be read: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  await fs.writeFile(path.join(work, "assets/ASSETS.json"), JSON.stringify(shown, null, 2));
}

// --------------------------------------------------------------- revise --

async function revise(payload: FilmJob, film: Extract<FilmWork, { do: "revise" }>, s: Session): Promise<RenderJobResult> {
  const notes = await s.store.loadNotes(film.note_ids);
  if (!notes.length) throw new Error("the notes are gone");
  const key = keyOf({ do: "revise", version: payload.version, from: film.from_version, notes });
  const resumed = await sameWork(s.paths, key);
  if (!resumed) {
    await openVersion(film.from_version, film.look, s);
    await writeFeedback(notes, film.from_version, s);
    await writeState(s.paths, { key, version: null });
  }
  await clearAnswers(s.paths.work);
  await claude(s, "revise", (now, minutes) => revisePrompt(now, minutes, resumed), () => "Working in your notes");
  const made = await goodFilm(s);
  return deliver(payload, s, made, changesOf(made, film.from_version), film.note_ids);
}

const changesOf = (made: CheckedFilm, from: number): WhatChanged => ({
  from_version: from,
  summary: oneLine(made.review) || "Your notes are worked in.",
  items: [], skipped: [],
  render: { shots: made.shots.length, redrawn: made.shots.length, reused: 0, shot_ids: [] },
});

/** Adds a section to FEEDBACK.md: every note with its moment and a picture of the frame, the spot marked in red. */
async function writeFeedback(notes: FilmNote[], version: number, s: Session): Promise<void> {
  const work = s.paths.work;
  await fs.rm(path.join(work, "feedback"), { recursive: true, force: true });
  await fs.mkdir(path.join(work, "feedback"), { recursive: true });
  const lines: string[] = [];
  const seen = new Map<string, string>();
  for (const [i, note] of notes.entries()) {
    const at = note.frame / FPS;
    const everywhere = note.w === 1 && note.h === 1;
    const picture = `feedback/note-${i + 1}.jpg`;
    if (note.video) {
      const video = seen.get(note.video) ?? path.join(work, "tmp", `noted-${seen.size}.mp4`);
      if (!seen.has(note.video) && !(await s.files.downloadFile(note.video, video))) throw new Error("the video the notes were written on is gone");
      seen.set(note.video, video);
      const area = everywhere ? null : { x: note.x, y: note.y, w: note.w ?? PIN.w, h: note.h ?? PIN.h };
      await fs.writeFile(path.join(work, picture), await frameJpeg(video, (note.frame + 0.5) / FPS, area));
    }
    const where = everywhere ? "about the video as a whole, or this moment in general" : "about the marked spot";
    lines.push(`${i + 1}. At ${at.toFixed(1)} s (frame ${note.frame}), ${where}${note.video ? `, see ${picture}` : ""}:\n   ${JSON.stringify(note.text)}`);
  }
  await fs.appendFile(path.join(work, "FEEDBACK.md"), `\n## Notes on version ${version}\n\n${lines.join("\n")}\n`);
}

// ---------------------------------------------------------------- final --

async function renderFinal(payload: FilmJob, s: Session): Promise<RenderJobResult> {
  const { hook, look } = payload.film;
  const renderId = payload.renders[hook];
  if (!renderId) throw new Error(`there is no final to fill for hook ${hook}`);
  await s.files.setRender(renderId, { status: "running", progress: 0, error: null });
  try {
    const state = await readState(s.paths);
    if (state?.version !== payload.version || !(await exists(path.join(s.paths.work, "node_modules")))) await openVersion(payload.version, look, s);
    const width = Number(payload.resolution.split("x")[0]);
    s.ctx.progress({ label: "Making the final video", done: 0, total: 0 });
    await s.renderer.job(`final-${width}`, `final ${width / FULL_WIDTH}`, LIMITS.finalMinutes, s.ctx.signal);
    const film = await checkFilm(s.paths.work, s.tools, "final");
    const made = await probeVideo(film.video);
    if (made.width !== width) throw new Error(`the final came out ${made.width} wide, not ${width}`);
    const to = videoPath(s.projectId, "final", payload.version, hook);
    await s.files.uploadFile(to, await fitVideo(film.video), "video/mp4");
    await s.files.setRender(renderId, { status: "succeeded", progress: 100, path: to, error: null });
    await tidy(s.paths);
    return { videos: { [hook]: to }, clips: film.shots.length, cached: 0, silent: false, flags: flagsOf(film) };
  } catch (e) {
    if (!s.ctx.signal.aborted) await s.files.setRender(renderId, { status: "failed", error: (e instanceof Error ? e.message : String(e)).slice(0, 1000) }).catch(() => undefined);
    throw e;
  }
}

// --------------------------------------------------------------- shared --

const sameWork = async (paths: FilmPaths, key: string): Promise<boolean> => {
  const state = await readState(paths);
  return state?.key === key && state.version === null && (await hasFolder(paths));
};

/** The folder of a finished version: from this computer when it has it, else from storage. */
async function openVersion(version: number, look: FilmWork["look"], s: Session): Promise<void> {
  const state = await readState(s.paths);
  const here = state?.version === version && (await exists(s.paths.good));
  const file = here ? s.paths.good : `${s.paths.good}.download`;
  if (!here && !(await s.files.downloadFile(sourcePath(s.projectId, version), file))) throw new Error(`the source of version ${version} is gone, so it cannot be changed`);
  await openArchive(s.paths, file, look, s.tools);
  if (!here) await fs.rename(file, s.paths.good);
  await checkBox(s.paths.work, s.tools, path.join(process.cwd(), "package.json"));
  await writeState(s.paths, { key: `version-${version}`, version });
}

type Step = "build" | "second look" | "revise" | "repair";
let logs = 0;

async function claude(s: Session, step: Step, prompt: (now: Date, minutes: number) => string, stage: (work: string) => Promise<string> | string): Promise<void> {
  const limit = LIMITS[step];
  const started = Date.now();
  s.log?.(`film ${s.projectId}: ${step} started`);
  const done = await runClaude(s.config, {
    prompt: prompt(new Date(), limit.minutes - 5),
    work: s.paths.work,
    readable: [s.tools.root],
    log: path.join(s.paths.logs, `${step.replace(" ", "-")}-${new Date().toISOString().slice(0, 19).replace(/:/g, "")}-${++logs}.log`),
    ...limit,
    python: s.tools.python,
    signal: s.ctx.signal,
    async tend() {
      await s.renderer.tend();
      s.ctx.progress({ label: `${await stage(s.paths.work)} (${Math.round((Date.now() - started) / 60_000)} min)`, done: step === "repair" || step === "second look" ? 1 : 0, total: 2 });
    },
  });
  s.runs.push(done);
}

/** Where a build is, read from what it has made so far. */
async function buildStage(work: string): Promise<string> {
  if (await exists(path.join(work, "out/draft.mp4"))) return "Checking every scene and fixing the weakest";
  if ((await fs.readdir(path.join(work, "lookdev/out")).catch(() => [])).length) return "Drawing the scenes and looking at them";
  if (await exists(path.join(work, "src/films/film/film.ts"))) return "Building the places and people";
  return "Planning every scene";
}

/** The film, with one more try when the check still finds something. What is left after that is told, not hidden. */
async function goodFilm(s: Session): Promise<CheckedFilm> {
  const first = await checkFilm(s.paths.work, s.tools);
  if (!first.problems.length) return first;
  await claude(s, "repair", (now, minutes) => repairPrompt(now, minutes, first.problems), () => "Fixing what the check found");
  return checkFilm(s.paths.work, s.tools);
}

/** Saves the film. Every part of it may be done twice, so it starts over when the connection drops. */
async function deliver(...film: Parameters<typeof save>): Promise<RenderJobResult> {
  const s = film[1];
  for (const wait of SAVE_AGAIN_S) {
    try {
      return await save(...film);
    } catch (e) {
      s.ctx.signal.throwIfAborted();
      s.log?.(`the film could not be saved, trying again in ${wait} s: ${e instanceof Error ? e.message : String(e)}`);
      await sleep(wait * 1000, s.ctx.signal);
      s.ctx.signal.throwIfAborted();
    }
  }
  return save(...film);
}

/** Its video, its source, its version, its row in Review, and a small picture of every shot. */
async function save(payload: FilmJob, s: Session, made: CheckedFilm, changes: WhatChanged | null, noteIds: string[]): Promise<RenderJobResult> {
  const { film, version } = payload;
  s.ctx.progress({ label: "Saving the video", done: 0, total: 0 });
  const hookWords = (JSON.parse(await fs.readFile(path.join(s.paths.work, "voice/takes/hook.json"), "utf8")) as unknown[]).length;
  const list = filmShotList({ look: film.look, hook: film.hook, seconds: made.seconds, shots: made.shots, words: made.words, hookWords });
  const to = videoPath(s.projectId, "draft", version, film.hook);
  await s.files.uploadFile(to, await fitVideo(made.video), "video/mp4");
  await s.files.uploadFile(sourcePath(s.projectId, version), await archive(s.paths), "application/gzip");
  await s.store.saveVersion(s.projectId, version, list, made.review || "A new film.", changes);
  await s.store.saveRender(s.projectId, version, film.hook, to);
  await writeState(s.paths, { key: `version-${version}`, version });
  for (const done of [s.paths.built, s.paths.first]) await fs.rm(done, { force: true });

  await s.files.seedShots(s.ctx.jobId, s.projectId, made.shots.map((shot, i) => ({ shot_id: shot.id, position: i, clip_key: `film-v${version}-${shot.id}` })));
  for (const shot of made.shots) {
    const thumb = await thumbOf(made.video, Math.round((shot.start + shot.end) * FPS)).catch(() => null);
    await s.files.updateShot(s.ctx.jobId, shot.id, { status: "done", thumb });
  }
  if (noteIds.length) await s.store.markApplied(noteIds);
  await tidy(s.paths);
  return { videos: { [film.hook]: to }, clips: made.shots.length, cached: 0, silent: false, flags: flagsOf(made) };
}

const flagsOf = (film: CheckedFilm) => film.problems.map((message) => ({ check: "film", message: message.slice(0, 300) }));
const oneLine = (text: string): string => text.replace(/^#+.*$/gm, "").replace(/\s+/g, " ").trim().slice(0, 400);
