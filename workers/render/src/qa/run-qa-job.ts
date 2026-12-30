import fs from "node:fs/promises";
import path from "node:path";
import { picturesPerFrame } from "@lore/renderer/timeline";
import { FPS, videoPath, type HookLetter, type QaFlag, type QaJobPayload, type QaJobResult } from "@lore/shared";
import { assembleVideo } from "../render/assemble";
import { grayFrames, probeVideo } from "../render/media";
import { produceClips, rowsOf, type RenderDeps } from "../render/produce";
import { buildSession, type Session, type Unit } from "../render/session";
import { decodeToStereo48k } from "../voice/audio/ffmpeg";
import { checkAudio } from "./audio";
import { scanFrames } from "./frames";

/** Flagged clips are drawn again this many times at most; what is still flagged after that is reported. */
export const MAX_FIX_ROUNDS = 2;

async function scanUnit(session: Session, unit: Unit, first: Set<string>, deps: RenderDeps): Promise<QaFlag[]> {
  let file: string;
  try {
    file = await deps.library.ensureLocal(unit.key);
  } catch {
    return [{ check: "missing", message: "the clip is missing from the cache" }];
  }
  const frames: Uint8Array[] = [];
  for await (const f of grayFrames(file)) frames.push(f);
  const flags = scanFrames(frames, { first: first.has(unit.shotId), fps: FPS * picturesPerFrame(session.list) });
  if (frames.length !== unit.frames) flags.push({ check: "length", message: `the clip has ${frames.length} frames, expected ${unit.frames}` });
  return flags;
}

/**
 * Checks the clips and the finished videos of a draft or final render, and draws flagged shots again by itself:
 *  1. every clip is scanned for black, white, flat, frozen and tiled frames, and its first three frames if it opens a video;
 *  2. a flagged clip is dropped from the cache and rendered again (up to two rounds);
 *  3. the videos that use a re-rendered clip are joined and mixed again;
 *  4. each video's audio is checked (loudness, clipping, silent start, length).
 * Whatever is still wrong at the end is reported in the result, not hidden.
 */
export async function runQaJob(payload: QaJobPayload, projectId: string, deps: RenderDeps): Promise<QaJobResult> {
  const { store, ctx } = deps;
  const hooks = (Object.keys(payload.renders) as HookLetter[]).sort();
  const list = await store.loadShotList(projectId, payload.version);
  const session = buildSession({ projectId, version: payload.version, kind: payload.kind, resolution: payload.resolution, styleVersionId: payload.style_version_id, list, hooks });
  const firstShots = new Set(hooks.map((h) => session.plans[h]![0]!.shotId));
  const rows = rowsOf(deps);

  let candidates = session.units;
  let flagged = new Map<string, QaFlag[]>(); // by shot id
  const everFlagged = new Set<string>();
  const redrawn = new Set<string>(); // clip keys
  let scanned = 0;

  for (let round = 0; round <= MAX_FIX_ROUNDS; round++) {
    flagged = new Map();
    for (const unit of candidates) {
      if (ctx.signal.aborted) throw new Error("QA canceled");
      ctx.progress({ label: round === 0 ? `Checking shots: ${scanned + 1} of ${session.units.length}` : `Checking fixed shots`, done: scanned, total: session.units.length });
      const flags = await scanUnit(session, unit, firstShots, deps);
      scanned++;
      await store.updateShot(rows, unit.shotId, { qa: { flags, round } });
      if (flags.length) {
        flagged.set(unit.shotId, flags);
        everFlagged.add(unit.shotId);
      }
    }
    if (flagged.size === 0 || round === MAX_FIX_ROUNDS) break;

    const redo = session.units.filter((u) => flagged.has(u.shotId));
    deps.log?.(`QA round ${round + 1}: drawing ${redo.length} flagged shot(s) again: ${redo.map((u) => u.shotId).join(", ")}`);
    for (const unit of redo) {
      await deps.library.drop(unit.key);
      redrawn.add(unit.key);
    }
    await produceClips(session, redo, deps, {
      label: (done, total) => `Fixing flagged shots: ${Math.min(done + 1, total)} of ${total}`,
    });
    candidates = redo;
    scanned = 0;
  }

  // Videos that use a clip that was drawn again are joined and mixed again.
  const videos: QaJobResult["videos"] = {};
  const dir = deps.workDir;
  for (const hook of hooks) {
    const usesRedrawn = session.plans[hook]!.some((c) => redrawn.has(c.key));
    ctx.progress({ label: `Checking audio: video ${hook}`, done: 0, total: 0 });
    const target = payload.renders[hook]!;
    let silentMix = false;
    if (usesRedrawn) {
      const out = await assembleVideo(session, hook, deps);
      silentMix = out.silent;
      await store.setRender(target, { status: "succeeded", progress: 100, path: out.path, error: null });
    }
    const local = path.join(dir, `qa_${hook}.mp4`);
    const remote = videoPath(projectId, session.kind, session.version, hook);
    const have = usesRedrawn ? true : await store.downloadFile(remote, local);
    const file = usesRedrawn ? path.join(dir, `video_${hook}.mp4`) : local;
    if (!have) {
      videos[hook] = [{ check: "audio", message: "the finished video could not be found" }];
      continue;
    }
    const info = await probeVideo(file);
    const flags: QaFlag[] = [];
    if (info.frames !== session.plans[hook]!.reduce((n, c) => n + c.frames, 0)) flags.push({ check: "length", message: `the video has ${info.frames} frames` });
    flags.push(...checkAudio(info.audio ? await decodeToStereo48k(file) : null, info.frames / info.fps));
    if (silentMix && !flags.some((f) => f.check === "audio")) flags.push({ check: "audio", message: "the video has no mix" });
    if (flags.length) videos[hook] = flags;
    await fs.rm(file, { force: true });
  }

  const remaining = [...flagged].map(([shot_id, flags]) => ({ shot_id, flags }));
  const fixed = [...everFlagged].filter((id) => !flagged.has(id));
  for (const id of fixed) await store.updateShot(rows, id, { qa: { flags: [], fixed: true } }).catch(() => undefined);
  return { remaining, fixed, videos };
}
