import { FPS, HEIGHT, WIDTH, hookLettersOf, hookPart, type CaptionWord, type ShotList, type Shot } from "@lore/shared";
import { fitShots } from "./normalize";
import type { PlanProject, TimedWord } from "./types";

/** Placeholder until the sound step picks a track: the planner does not choose music or sfx. */
export const DEFAULT_MUSIC = { trackId: "warm-loop", gainDb: -14 } as const;

const toCaptions = (words: TimedWord[], part?: CaptionWord["part"]): CaptionWord[] =>
  [...words]
    .sort((a, b) => a.s - b.s)
    .map((w, i) => ({
      w: w.w,
      // The voice step put the first word on frame 0; make sure rounding never moves it.
      s: i === 0 ? 0 : w.s,
      e: Math.max(w.e, i === 0 ? 0 : w.s),
      ...(part ? { part } : {}),
    }));

/** Captions use the voice's exact words, so they come from the timings and never from the model. */
export function captionsOf(project: PlanProject): CaptionWord[] {
  return [
    ...hookLettersOf(project).flatMap((l) => toCaptions(project.words.hooks[l] ?? [], hookPart(l))),
    ...toCaptions(project.words.body),
  ];
}

/** The model's shots plus everything the system already knows, as a full ShotList. */
export function assembleShotList(shots: Shot[], project: PlanProject): ShotList {
  return {
    style: project.styleSlug,
    ...(project.pace ? { pace: project.pace } : {}),
    fps: FPS,
    width: WIDTH,
    height: HEIGHT,
    hookLength: project.hookLength,
    bodyStart: Math.max(...hookLettersOf(project).map((l) => project.hookLength[l]!)),
    ...(project.world ? { world: project.world } : {}),
    shots: fitShots(shots, project),
    captions: captionsOf(project),
    music: { ...DEFAULT_MUSIC },
    sfx: [],
  };
}
