// What makes one song unlike another: its chords, its rhythm and which instruments play it.
import type { AdLook } from "@lore/shared";

type Mood = AdLook["music"]["mood"];
/** Sixteenths of a bar with how hard each is hit. */
export type Pattern = readonly (readonly [step: number, gain: number])[];
export type MoodPlan = {
  /** Semitones above the key. Four chords, a bar each. */
  chords: readonly (readonly number[])[];
  roots: readonly number[];
  kick: Pattern; snare: Pattern; hats: Pattern; open: Pattern; shaker: Pattern;
  bass: Pattern;
  /** Two rhythms for the chords. A company gets one of them. */
  stabs: readonly [Pattern, Pattern];
  /** The tune on top, in notes of the chord (4 is the first one an octave up). Two of them as well. */
  tunes: readonly [readonly (readonly [step: number, note: number])[], readonly (readonly [step: number, note: number])[]];
  lead: "pluck" | "keys";
  bassGlide: number;
  swing: number;
  pump: number;
};

const FOUR: Pattern = [[0, 1], [4, 1], [8, 1], [12, 1]];
const EIGHTHS: Pattern = [[0, 0.5], [2, 1], [4, 0.5], [6, 1], [8, 0.5], [10, 1], [12, 0.5], [14, 1]];
const SIXTEENTHS: Pattern = Array.from({ length: 16 }, (_, i) => [i, i % 4 === 2 ? 1 : i % 2 ? 0.45 : 0.7] as const);

export const MOODS: Record<Mood, MoodPlan> = {
  /** House that smiles: for apps, food, anything friendly. */
  bounce: {
    chords: [[5, 9, 12, 16], [7, 11, 14, 19], [4, 7, 11, 14], [9, 12, 16, 19]], roots: [5, 7, 4, 9],
    kick: FOUR, snare: [[4, 1], [12, 1]], hats: EIGHTHS, open: [[2, 0.7], [6, 0.7], [10, 0.7], [14, 0.7]], shaker: SIXTEENTHS,
    bass: [[0, 1], [3, 0.8], [6, 1], [8, 0.7], [11, 0.9], [14, 1]],
    stabs: [[[0, 1], [3, 0.8], [6, 0.95], [10, 0.8], [12, 0.6]], [[2, 0.9], [5, 0.75], [8, 1], [11, 0.8], [14, 0.9]]],
    tunes: [[[0, 6], [3, 5], [6, 4], [8, 5], [11, 6], [14, 7]], [[2, 4], [4, 5], [6, 7], [10, 6], [12, 5], [14, 6]]],
    lead: "pluck", bassGlide: 0, swing: 0.06, pump: 0.62,
  },
  /** Straight ahead and a bit serious: for tools, finance, sport. */
  drive: {
    chords: [[0, 3, 7, 12], [8, 12, 15, 20], [3, 7, 10, 15], [10, 14, 17, 22]], roots: [0, 8, 3, 10],
    kick: FOUR, snare: [[4, 1], [12, 1]], hats: SIXTEENTHS, open: [[2, 0.6], [6, 0.6], [10, 0.6], [14, 0.6]], shaker: [],
    bass: [[0, 0.8], [2, 1], [3, 0.7], [4, 0.8], [6, 1], [7, 0.7], [8, 0.8], [10, 1], [11, 0.7], [12, 0.8], [14, 1], [15, 0.7]],
    stabs: [[[0, 1], [6, 0.8], [12, 0.9]], [[0, 1], [3, 0.7], [8, 0.9], [11, 0.7]]],
    tunes: [[[0, 4], [2, 6], [4, 5], [6, 7], [8, 4], [10, 6], [12, 5], [14, 7]], [[0, 7], [3, 6], [6, 5], [9, 4], [12, 5], [14, 6]]],
    lead: "pluck", bassGlide: 0, swing: 0, pump: 0.7,
  },
  /** Warm and unhurried: for care, homes, books. */
  chill: {
    chords: [[2, 5, 9, 12, 16], [7, 11, 14, 17, 21], [0, 4, 7, 11, 14], [9, 12, 16, 19, 23]], roots: [2, 7, 0, 9],
    kick: [[0, 1], [7, 0.6], [10, 0.9]], snare: [[4, 1], [12, 1]], hats: EIGHTHS, open: [[14, 0.5]], shaker: SIXTEENTHS,
    bass: [[0, 1], [7, 0.7], [10, 0.9]],
    stabs: [[[0, 1], [7, 0.6], [10, 0.7]], [[0, 0.9], [3, 0.6], [8, 0.8]]],
    tunes: [[[2, 6], [5, 5], [8, 4], [12, 7]], [[0, 5], [6, 6], [10, 7], [13, 6]]],
    lead: "keys", bassGlide: 0, swing: 0.14, pump: 0.35,
  },
  /** Few, heavy hits with room between them: for cars, games, fashion. */
  heavy: {
    chords: [[0, 3, 7, 10], [0, 3, 7, 10], [8, 12, 15, 19], [7, 10, 14, 17]], roots: [0, 0, 8, 7],
    kick: [[0, 1], [6, 0.8], [10, 1]], snare: [[8, 1]], hats: [...SIXTEENTHS, [15.5, 0.6]], open: [[14, 0.6]], shaker: [],
    bass: [[0, 1], [6, 0.9], [10, 1]],
    stabs: [[[0, 1], [8, 0.7]], [[0, 1], [6, 0.7], [12, 0.6]]],
    tunes: [[[0, 4], [3, 5], [6, 6], [11, 5]], [[0, 6], [4, 5], [6, 4], [12, 5]]],
    lead: "keys", bassGlide: 5, swing: 0, pump: 0.5,
  },
};
