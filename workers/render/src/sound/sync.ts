import { MIX } from "@lore/shared";

const STEP_S = 0.01;
/** The shape is read through this many steps at once: one step of a deep whoosh is mostly its own rumble. */
const SMOOTH_STEPS = 5;
/** The sound has started once it is this close to its loudest. */
const START_DB = -20;
/** A new high must beat the last one by this, so the wobble of a steady sound does not count as growing. */
const RISE_DB = 1.5;
/** After falling this far, the first event is over: a second knock is not the first one's peak. */
const FALL_DB = 6;
const SILENT_DB = -110;
/** No sound starts earlier than this before its moment. */
export const MAX_LEAD_S = 2;

const toDb = (power: number) => 10 * Math.log10(Math.max(power, 1e-12));

/** Mean power of each step. */
function powers(x: Float32Array, n: number): number[] {
  return Array.from({ length: Math.ceil(x.length / n) }, (_, w) => {
    let sum = 0;
    const end = Math.min(x.length, (w + 1) * n);
    for (let i = w * n; i < end; i++) sum += x[i]! * x[i]!;
    return sum / (end - w * n);
  });
}

/**
 * Where a sound's moment is, in samples from its start: the top of its first event. A hit's moment is at its start,
 * a whoosh's is in the middle and a swell's is at its end, so lining up file starts would make them land late.
 * Steady or repeating sounds (rain, typing) count from their first event, not from whichever part is loudest.
 */
export function syncOffset(samples: Float32Array, sr: number = MIX.sampleRate): number {
  const n = Math.round(STEP_S * sr);
  const power = powers(samples, n);
  // db[w] covers steps w to w + SMOOTH_STEPS - 1.
  const db = power.map((_, w) => toDb(power.slice(w, w + SMOOTH_STEPS).reduce((a, b) => a + b, 0) / SMOOTH_STEPS));
  const loudest = db.reduce((a, b) => Math.max(a, b), -Infinity);
  if (loudest <= SILENT_DB) return 0;

  let top = db.findIndex((v) => v >= loudest + START_DB);
  for (let w = top + 1; w < db.length && w * n <= MAX_LEAD_S * sr; w++) {
    if (db[w]! >= db[top]! + RISE_DB) top = w;
    else if (db[w]! <= db[top]! - FALL_DB) break;
  }
  // The loudest single step inside that stretch.
  const stretch = power.slice(top, top + SMOOTH_STEPS);
  return Math.min((top + stretch.indexOf(Math.max(...stretch))) * n, MAX_LEAD_S * sr);
}
