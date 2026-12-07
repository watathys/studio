import { FPS, hookLettersOf, hookPart, type HookLetter, type Part, type Shot } from "@lore/shared";
import type { PlanProject, TimedWord } from "./types";

/** A cut moves to a word start only when one is this close. */
export const SNAP_MAX_S = 0.5;
/** Cuts land this many frames before their word. */
export const SNAP_LEAD_FRAMES = 2;
/** Snapping never makes a shot shorter than this. */
export const SNAP_MIN_SHOT_S = 0.25;

const ms = (n: number) => Math.round(n * 1000) / 1000;

/** What the timing repairs need to know about the voice: the words, the hook lengths, the body length. */
export type TimingProject = Pick<PlanProject, "words" | "hookLength" | "bodySeconds">;

export const wordsOfPart = (project: TimingProject, part: Part): TimedWord[] =>
  part === "body" ? project.words.body : (project.words.hooks[part.slice(5) as HookLetter] ?? []);

/** Where a part's picture must end: hooks at hookLength, the body when the voice ends. */
export function partEnd(project: TimingProject, part: Part): number {
  if (part === "body") return ms(project.bodySeconds);
  return ms((project.hookLength[part.slice(5) as HookLetter] ?? 0) / FPS);
}

/**
 * Mechanical timing repairs, so retries are spent on creative problems. Per part:
 * the first shot starts at 0; every cut within 0.5 s of a word moves to 2 frames before that word
 * (cuts land 0-3 frames before their word); shots run gapless; the last shot ends where the part ends.
 * Anything it cannot repair safely is left for the validator to report.
 */
export function fitShots(shots: Shot[], project: TimingProject): Shot[] {
  const out: Shot[] = [];
  const parts = ["body", ...hookLettersOf(project).map(hookPart)] as Part[];
  for (const part of parts) {
    const list = shots.filter((s) => s.part === part).sort((a, b) => a.start - b.start);
    if (list.length === 0) continue;
    const end = partEnd(project, part);
    const words = wordsOfPart(project, part) ?? [];
    const starts = list.map((s, i) => (i === 0 ? 0 : s.start));

    for (let i = 1; i < list.length; i++) {
      const nearest = words.reduce<TimedWord | undefined>(
        (best, w) => (!best || Math.abs(w.s - starts[i]!) < Math.abs(best.s - starts[i]!) ? w : best),
        undefined,
      );
      if (!nearest || Math.abs(nearest.s - starts[i]!) > SNAP_MAX_S) continue;
      const target = ms(Math.max(0, nearest.s - SNAP_LEAD_FRAMES / FPS));
      const nextStart = i + 1 < list.length ? starts[i + 1]! : end;
      if (target >= starts[i - 1]! + SNAP_MIN_SHOT_S && target <= nextStart - SNAP_MIN_SHOT_S) starts[i] = target;
    }

    list.forEach((s, i) => {
      const next = i + 1 < list.length ? starts[i + 1]! : end;
      out.push({ ...s, start: ms(starts[i]!), end: ms(next) });
    });
  }
  return out;
}
