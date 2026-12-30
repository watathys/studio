import path from "node:path";
import { picturesPerFrame } from "@lore/renderer/timeline";
import { FPS, mixFile, mixFolder, videoPath, type HookLetter } from "@lore/shared";
import { concatClips, muxAudio } from "./media";
import { audioBitrateFor, expectedFrames, type Session } from "./session";
import type { RenderDeps } from "./produce";

export type Assembled = { path: string; silent: boolean; reencoded: boolean };

/**
 * One hook's video: its shot clips joined in order, then the mix of that hook put on. The body clips are the same
 * files for all five hooks, so this is only a join and a mux: no frame is drawn again.
 */
export async function assembleVideo(session: Session, hook: HookLetter, deps: RenderDeps): Promise<Assembled> {
  const plan = session.plans[hook];
  if (!plan) throw new Error(`hook ${hook} is not part of this render`);
  const files: string[] = [];
  for (const clip of plan) files.push(await deps.library.ensureLocal(clip.key));

  const joined = path.join(deps.workDir, `joined_${hook}.mp4`);
  const { reencoded } = await concatClips(files, joined, expectedFrames(session, hook), FPS * picturesPerFrame(session.list));

  const wav = path.join(deps.workDir, mixFile(hook));
  const hasMix = await deps.store.downloadFile(`${mixFolder(session.projectId, session.version)}/${mixFile(hook)}`, wav);
  if (!hasMix) deps.log?.(`hook ${hook}: no mix found, the video will be silent`);

  const out = path.join(deps.workDir, `video_${hook}.mp4`);
  await muxAudio(joined, hasMix ? wav : null, out, audioBitrateFor(session.resolution));

  const target = videoPath(session.projectId, session.kind, session.version, hook);
  await deps.store.uploadFile(target, out, "video/mp4");
  return { path: target, silent: !hasMix, reencoded };
}
