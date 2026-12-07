import type { ShotList } from "../schemas/shotlist/shotlist";
import { HOOK_LETTERS, hookLettersOf, hookPart } from "../schemas/shotlist/parts";
import { EPS, fmt } from "./helpers";
import type { PartShots, ShotListError } from "./types";

/** Longest a narration shot may hold without a cut (Thys's rule). */
export const MAX_SHOT_SECONDS = 4;

export function checkTiming(list: ShotList, parts: PartShots): ShotListError[] {
  const errors: ShotListError[] = [];

  // Each part is a gapless run of shots starting at 0.
  for (const [part, shots] of parts) {
    let cursor = 0;
    let previousId: string | undefined;
    for (const shot of shots) {
      const diff = shot.start - cursor;
      if (diff > EPS) {
        errors.push({
          rule: "timing-gap",
          shots: previousId ? [previousId, shot.id] : [shot.id],
          message: previousId
            ? `${part}: gap of ${fmt(diff)} between shot ${previousId} (ends ${fmt(cursor)}) and shot ${shot.id} (starts ${fmt(shot.start)}).`
            : `${part}: shot ${shot.id} starts at ${fmt(shot.start)}; the first shot must start at 0.`,
        });
      } else if (diff < -EPS) {
        errors.push({
          rule: "timing-overlap",
          shots: previousId ? [previousId, shot.id] : [shot.id],
          message: `${part}: shot ${shot.id} starts at ${fmt(shot.start)}, ${fmt(-diff)} before shot ${previousId} ends (${fmt(cursor)}).`,
        });
      }
      cursor = Math.max(cursor, shot.end);
      previousId = shot.id;
    }
  }

  if (!parts.has("body")) {
    errors.push({ rule: "part-empty", shots: [], message: "The body has no shots." });
  }

  // Hooks are exactly hookLength frames long.
  const have = hookLettersOf(list);
  for (const letter of HOOK_LETTERS) {
    if (have.includes(letter)) continue;
    const stray = parts.get(hookPart(letter));
    if (stray) {
      errors.push({
        rule: "hook-length",
        shots: stray.map((s) => s.id),
        message: `${hookPart(letter)} has shots but hookLength has no hook ${letter}. This video has hooks ${have.join(", ")} only.`,
      });
    }
  }
  for (const letter of have) {
    const part = hookPart(letter);
    const frames = list.hookLength[letter]!;
    const expected = frames / list.fps;
    const shots = parts.get(part);
    if (!shots) {
      errors.push({
        rule: "hook-length",
        shots: [],
        message: `${part} has no shots; it must be exactly ${frames} frames (${fmt(expected)}) long.`,
      });
      continue;
    }
    const end = Math.max(...shots.map((s) => s.end));
    if (Math.abs(end - expected) > EPS) {
      errors.push({
        rule: "hook-length",
        shots: [shots[shots.length - 1]!.id],
        message: `${part} runs ${fmt(end)} but hookLength.${letter} is ${frames} frames (${fmt(expected)}). The hook must be exactly that long.`,
      });
    }
  }

  // No narration shot holds longer than 4 s.
  for (const shots of parts.values()) {
    for (const shot of shots) {
      const length = shot.end - shot.start;
      if (length > MAX_SHOT_SECONDS + EPS) {
        errors.push({
          rule: "shot-too-long",
          shots: [shot.id],
          message: `Shot ${shot.id} (${shot.part}) is ${fmt(length)} long; the limit is ${MAX_SHOT_SECONDS} s. Split it into cuts with something happening.`,
        });
      }
    }
  }

  return errors;
}
