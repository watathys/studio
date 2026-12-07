import type { CaptionWord } from "../schemas/shotlist/shotlist";
import type { Part } from "../schemas/shotlist/parts";
import { EPS, fmt } from "./helpers";
import type { ShotListError } from "./types";

/** The first spoken word lands on the first frame of each part (the voice is trimmed to start there). */
export function checkCaptions(captions: CaptionWord[]): ShotListError[] {
  const firstByPart = new Map<Part, CaptionWord>();
  for (const word of captions) {
    const part = word.part ?? "body";
    const current = firstByPart.get(part);
    if (!current || word.s < current.s) firstByPart.set(part, word);
  }

  const errors: ShotListError[] = [];
  for (const [part, word] of firstByPart) {
    if (Math.abs(word.s) > EPS) {
      errors.push({
        rule: "first-caption",
        shots: [],
        message: `${part}: the first caption word "${word.w}" starts at ${fmt(word.s)}; the first spoken word must be on frame 0.`,
      });
    }
  }
  return errors;
}
