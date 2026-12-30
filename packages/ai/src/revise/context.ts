import { hookLettersOf, hookPart, validateShotList, type HookLetter, type Part, type Shot, type ShotList, type ShotListError } from "@lore/shared";
import { shotDigest } from "../planner/critique";
import type { ReviseNote } from "./types";

export const shotOf = (list: ShotList, id: string): Shot | undefined => list.shots.find((s) => s.id === id);

export const byStart = (shots: Shot[]) => [...shots].sort((a, b) => a.start - b.start);

/** The shots of one part in order. */
export const partShots = (list: ShotList, part: Part): Shot[] => byStart(list.shots.filter((s) => s.part === part));

/** The part's words (the captions) in order. */
export const partWords = (list: ShotList, part: Part) =>
  list.captions.filter((c) => (c.part ?? "body") === part).sort((a, b) => a.s - b.s);

/** Frames the part starts at in a hook's video: hooks at 0, the shared body after the hook. */
export const partOffset = (list: ShotList, part: Part, hook: HookLetter): number => (part === "body" ? (list.hookLength[hook] ?? 0) : 0);

/** Seconds from the start of a shot's part that a note's frame is at. */
export function noteTime(list: ShotList, note: ReviseNote, shot: Shot): number {
  if (note.kind === "shot") return shot.start;
  return Math.max(0, (note.frame - partOffset(list, shot.part, note.hook)) / list.fps);
}

/** Where in the picture a pin is, in words. */
export function where(x: number, y: number): string {
  const col = x < 0.34 ? "left" : x > 0.66 ? "right" : "centre";
  const row = y < 0.34 ? "top" : y > 0.66 ? "bottom" : "middle";
  return row === "middle" && col === "centre" ? "the middle" : `${row === "middle" ? "" : `${row} `}${col}`.trim();
}

/** One line per note, for the model. */
export function describeNote(list: ShotList, note: ReviseNote): string {
  const shot = shotOf(list, note.shotId);
  if (note.kind === "shot") return `- ${note.id}: whole shot ${note.shotId}: "${note.text}"`;
  const at = shot ? noteTime(list, note, shot) - shot.start : null;
  const from = `- ${note.id}: shot ${note.shotId}${at === null ? "" : `, ${Math.max(0, at).toFixed(1)} s in`}`;
  if (note.w === 1 && note.h === 1) return `${from}, no place in the picture marked, so it can be about the whole video: "${note.text}"`;
  const circle = note.w && note.h ? `circled an area ${Math.round(note.w * 100)}% wide and ${Math.round(note.h * 100)}% high, centred at` : "pin at";
  const place = `${circle} ${where(note.x, note.y)} of the frame${note.object ? `, on "${note.object}"` : ""}`;
  return `${from}, ${place}: "${note.text}"`;
}

/** The shot list the models read: each shot with the words spoken while it is on screen. */
export { shotDigest };

/**
 * The shots next to `shot` in what the viewer sees: the one before and after in its part. A hook's last shot is
 * followed by the first body shot; the first body shot can follow any hook's last shot.
 */
export function neighbours(list: ShotList, shot: Shot): { before: Shot[]; after: Shot[] } {
  const own = partShots(list, shot.part);
  const i = own.findIndex((s) => s.id === shot.id);
  const before = i > 0 ? [own[i - 1]!] : [];
  const after = i >= 0 && i < own.length - 1 ? [own[i + 1]!] : [];
  const firstBody = partShots(list, "body")[0];
  if (shot.part !== "body" && i === own.length - 1 && firstBody) after.push(firstBody);
  if (shot.part === "body" && i === 0) {
    for (const part of hookLettersOf(list).map(hookPart)) {
      const last = partShots(list, part).at(-1);
      if (last) before.push(last);
    }
  }
  return { before, after };
}

/** Problems the list has now that it did not have before (same rule on the same shots), as sentences for the model. */
export function newProblems(before: ShotListError[], after: ShotListError[]): string[] {
  const key = (e: ShotListError) => `${e.rule}|${[...e.shots].sort().join(",")}`;
  const had = new Set(before.map(key));
  return after.filter((e) => !had.has(key(e))).map((e) => e.message).slice(0, 30);
}

/** What `validateShotList` finds in a list, to compare later lists with. */
export const problemsOf = (list: ShotList, pack: { catalog: Parameters<typeof validateShotList>[1]["catalog"] }): ShotListError[] => validateShotList(list, pack);
