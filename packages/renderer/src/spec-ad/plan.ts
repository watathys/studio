// Lays the moments of a spec ad on the beats of its song, as a normal shot list: one shot per moment.
import { COMPOSED_TRACK, FPS, HEIGHT, SPEC_AD_STYLE, WIDTH, buildTimeline, type AdLook, type AdMoment, type HookLetter, type Sfx, type Shot, type ShotList } from "@lore/shared";
import type { FrameView, ScenePlan } from "../types";
import { placedShotAt } from "../timeline";
import { cuesOf, timedMoments, type SoundName } from "./timing";

/** From the sound library. Quiet: the song leads, these only give things weight. */
const SOUNDS: Record<SoundName, { id: string; gainDb: number }> = {
  whoosh: { id: "whoosh-airy", gainDb: -11 },
  deep: { id: "whoosh-low", gainDb: -12 },
  pop: { id: "pop-mouth", gainDb: -11 },
  tick: { id: "switch-light", gainDb: -13 },
  key: { id: "key-press", gainDb: -13 },
  tap: { id: "mouse-click", gainDb: -5 },
  rise: { id: "air-rise", gainDb: -13 },
  logo: { id: "glint", gainDb: -9 },
};
const loudness = (loud: number) => 20 * Math.log10(Math.max(0.1, loud));

/** The whole ad. Its first moment is hook A, the rest is the body. */
export function planSpecAd(look: AdLook, moments: readonly AdMoment[]): ShotList {
  if (moments.length < 3) throw new RangeError("a spec ad needs at least three moments");
  const frameAt = (beats: number) => Math.round((beats * 60 * FPS) / look.music.bpm);
  const edges = moments.reduce<number[]>((all, m) => [...all, all.at(-1)! + m.beats], [0]).map(frameAt);
  const hookFrames = edges[1]!;
  const shots = moments.map((ad, i): Shot => {
    const from = i === 0 ? 0 : hookFrames;
    return { id: i === 0 ? "A1" : `b${i}`, part: i === 0 ? "hook_A" : "body", start: (edges[i]! - from) / FPS, end: (edges[i + 1]! - from) / FPS, set: "stage", light: "plain", cast: [], camera: { move: "still", framing: "medium", intensity: 0 }, ad };
  });
  const silent: ShotList = { style: SPEC_AD_STYLE, fps: FPS, width: WIDTH, height: HEIGHT, hookLength: { A: hookFrames }, bodyStart: hookFrames, ad: look, shots, captions: [], music: { trackId: COMPOSED_TRACK, gainDb: 0 }, sfx: [] };
  const hookS = hookFrames / FPS;
  const sfx = cuesOf(timedMoments(buildTimeline(silent, "A")), look).map(({ at, what, loud }): Sfx => {
    const inHook = at < hookS;
    return { id: SOUNDS[what].id, gainDb: Math.round((SOUNDS[what].gainDb + loudness(loud)) * 10) / 10, part: inHook ? "hook_A" : "body", at: Math.round((inHook ? at : at - hookS) * 1000) / 1000 };
  });
  return { ...silent, sfx };
}

/** The moments of an ad with the ids of their shots. */
export const momentsOf = (list: ShotList): { id: string; moment: AdMoment }[] => list.shots.flatMap((s) => (s.ad ? [{ id: s.id, moment: s.ad }] : []));

/** What the review page needs: which moment is on screen. There are no people or props in it to click on. */
export function specAdScenePlan(list: ShotList, hook: HookLetter, Scene: ScenePlan["Scene"]): ScenePlan {
  const tl = buildTimeline(list, hook);
  const viewAt = (frame: number): FrameView => {
    const { shot, index } = placedShotAt(tl, frame);
    return { frame, shotId: shot.id, shotIndex: index, camera: { pos: [0, 0, 5], look: [0, 0, 0], fov: 40, roll: 0 }, objects: [], text: [] };
  };
  return { fps: tl.fps, totalFrames: tl.totalFrames, viewAt, Scene };
}
