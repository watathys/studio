import type { Shot } from "../schemas/shotlist/shotlist";
import { consecutivePairs } from "./helpers";
import type { PartShots, ShotListError } from "./types";

/** At most this percentage of shots may be close or insert framings. */
export const MAX_CLOSE_PERCENT = 30;

export function checkSequence(shots: Shot[], parts: PartShots): ShotListError[] {
  const errors: ShotListError[] = [];

  for (const { prev, next, label } of consecutivePairs(parts)) {
    const ids = [prev.id, next.id];

    if (prev.set === next.set && next.transition !== "match") {
      errors.push({
        rule: "same-set",
        shots: ids,
        message: `Shots ${prev.id} and ${next.id} (${label}) are both in set "${next.set}", back to back. Put a different place between them, or set transition "match" on ${next.id} if it is one continuous camera move.`,
      });
    }
    if (prev.camera.move === next.camera.move) {
      errors.push({
        rule: "same-camera-move",
        shots: ids,
        message: `Shots ${prev.id} and ${next.id} (${label}) both use camera move "${next.camera.move}", back to back. Give each shot a different move.`,
      });
    }
    if (prev.camera.framing === next.camera.framing) {
      errors.push({
        rule: "same-framing",
        shots: ids,
        message: `Shots ${prev.id} and ${next.id} (${label}) both use "${next.camera.framing}" framing, back to back. Change the framing size.`,
      });
    }
  }

  const close = shots.filter((s) => s.camera.framing === "close" || s.camera.framing === "insert");
  // Integer maths so exactly 30% passes.
  if (close.length * 100 > shots.length * MAX_CLOSE_PERCENT) {
    const pct = Math.round((close.length / shots.length) * 100);
    errors.push({
      rule: "close-framing-share",
      shots: close.map((s) => s.id),
      message: `${close.length} of ${shots.length} shots (${pct}%) are close or insert framings; the limit is ${MAX_CLOSE_PERCENT}%. Use more medium and wide shots.`,
    });
  }

  return errors;
}
