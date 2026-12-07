import { FPS, hookLetterOf, isHookPart, type Part, type Shot, type ShotList } from "@lore/shared";
import { fitShots } from "../planner/normalize";
import type { TimedWord } from "../planner/types";
import { partWords } from "./context";
import type { RespokenPart } from "./types";

const ms = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Where a time (seconds from the start of the part) lands after some stretches of the voice were replaced:
 * before the first one it stays; inside one it moves in proportion to the new length; after it, it moves by the
 * whole change in length (a whole number of frames, because the voice was cut on frames).
 */
export function mapTime(t: number, regions: RespokenPart["regions"], fps = FPS): number {
  let shift = 0;
  for (const r of regions) {
    const from = r.from / fps;
    const to = r.to / fps;
    if (t <= from) return t + shift;
    if (t < to) return r.newFrom / fps + ((t - from) / (to - from)) * ((r.newTo - r.newFrom) / fps);
    shift = (r.newTo - r.to) / fps;
  }
  return t + shift;
}

/** The shot list's caption entry for a part's word (the body's carry no `part`). */
const captionOf = (part: Part, w: TimedWord, first: boolean) => ({
  w: w.w,
  s: first ? 0 : ms(w.s),
  e: ms(Math.max(w.e, first ? 0 : w.s)),
  ...(part === "body" ? {} : { part }),
});

/**
 * Puts a re-spoken part into the shot list: the part's captions are the new words, every cut and sound effect
 * moves with the voice, each cut snaps back to the word it belongs to (0-3 frames before it, the editing rule),
 * and the part ends where the new voice ends (a hook at its new `hookLength`, the body when the voice ends).
 * Only times change: no shot's picture is touched. The caller validates the result.
 */
export function applyRespoken(list: ShotList, respoken: RespokenPart): ShotList {
  const { part, regions } = respoken;
  const fps = list.fps;
  const end = respoken.frames / fps;

  const hookLength = { ...list.hookLength };
  if (isHookPart(part)) hookLength[hookLetterOf(part)] = respoken.frames;

  // Moved cuts, then snapped to the new words.
  const own = list.shots.filter((s) => s.part === part).sort((a, b) => a.start - b.start);
  const moved: Shot[] = own.map((s, i) => ({ ...s, start: i === 0 ? 0 : ms(mapTime(s.start, regions, fps)) }));
  const words = respoken.words.map((w, i) => ({ w: w.w, s: i === 0 ? 0 : w.s, e: w.e }));
  const timing = {
    words: {
      body: part === "body" ? words : partWords(list, "body").map((c) => ({ w: c.w, s: c.s, e: c.e })),
      hooks: Object.fromEntries(
        (["A", "B", "C", "D", "E"] as const).map((l) => [l, isHookPart(part) && hookLetterOf(part) === l ? words : partWords(list, `hook_${l}`).map((c) => ({ w: c.w, s: c.s, e: c.e }))]),
      ) as Record<"A" | "B" | "C" | "D" | "E", TimedWord[]>,
    },
    hookLength,
    bodySeconds: part === "body" ? end : (list.shots.filter((s) => s.part === "body").reduce((m, s) => Math.max(m, s.end), 0)),
  };
  const fitted = new Map(fitShots(moved, timing).map((s) => [s.id, s]));

  return {
    ...list,
    hookLength,
    bodyStart: Math.max(...Object.values(hookLength)),
    shots: list.shots.map((s) => fitted.get(s.id) ?? s),
    captions: [
      ...list.captions.filter((c) => (c.part ?? "body") !== part),
      ...respoken.words.map((w, i) => captionOf(part, w, i === 0)),
    ],
    sfx: list.sfx.map((e) =>
      (e.part ?? "body") === part ? { ...e, at: ms(Math.max(0, Math.min(end - 1 / fps, mapTime(e.at, regions, fps)))) } : e,
    ),
  };
}
