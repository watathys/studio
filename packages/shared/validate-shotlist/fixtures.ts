import { HOOK_LETTERS, hookPart, type Part } from "../schemas/shotlist/parts";
import type { Shot, ShotList } from "../schemas/shotlist/shotlist";
import type { CatalogEntry, StyleCatalog } from "../schemas/stylepack";

const entries = (ids: string[]): CatalogEntry[] => ids.map((id) => ({ id, description: `The ${id}.` }));

/** A small pack for tests. */
export const PACK: { catalog: StyleCatalog } = {
  catalog: {
    sets: entries(["street", "cafe", "office", "library"]),
    lights: entries(["day", "golden", "night"]),
    characters: entries(["ada", "ben"]),
    poses: entries(["rest", "point", "present"]),
    faces: entries(["neutral", "happy"]),
    props: entries(["mug", "phone"]),
    crowds: entries(["commuters", "diners"]),
    cameraMoves: entries(["push", "pull", "orbit", "track", "crane_up", "tilt"]),
  },
};

const SETS = ["street", "cafe", "office"];
/** A hook stays in one world: two sets, and it ends in "office" (the body starts in "street"). */
const HOOK_SETS = ["office", "cafe", "office"];
const MOVES = ["push", "pull", "orbit", "track", "crane_up", "tilt"];

export function shot(id: string, part: Part, start: number, end: number, over: Partial<Shot> = {}): Shot {
  return {
    id,
    part,
    start,
    end,
    set: "street",
    light: "golden",
    cast: [{ char: "ada", pose: "rest", face: "neutral", at: [0, 0] }],
    crowd: "commuters",
    camera: { move: "push", framing: "medium", intensity: 0.3 },
    ...over,
  };
}

/** Body shots: eight of 1 s, then two of 2 s (12 s, 1.2 s per shot). */
const BODY_STARTS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10];
const BODY_ENDS = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12];

/**
 * A fully valid ShotList: five 3 s hooks of three 1 s shots in two sets, and a 12 s body
 * of ten shots. Sets, moves and framings alternate so no rule fires, including across the
 * hook-into-body cut; 2 of 25 shots (8%) are close-ups; every cut lands 0.05 s (1.5 frames)
 * before a word; the voice ends at 11.5 s.
 */
export function validShotList(): ShotList {
  const shots: Shot[] = [];

  for (const letter of HOOK_LETTERS) {
    const part = hookPart(letter);
    for (let i = 0; i < 3; i++) {
      shots.push(
        shot(`${letter}${i + 1}`, part, i, i + 1, {
          set: HOOK_SETS[i]!,
          camera: { move: MOVES[i]!, framing: i % 2 === 0 ? "wide" : "medium", intensity: 0.3 },
        }),
      );
    }
  }
  for (let i = 0; i < 10; i++) {
    shots.push(
      shot(`b${i + 1}`, "body", BODY_STARTS[i]!, BODY_ENDS[i]!, {
        set: SETS[i % 3]!,
        camera: {
          move: MOVES[(i + 3) % 6]!,
          framing: i === 4 || i === 9 ? "close" : i % 2 === 0 ? "medium" : "wide",
          intensity: 0.3,
        },
      }),
    );
  }

  return {
    fps: 30,
    width: 1080,
    height: 1920,
    hookLength: { A: 90, B: 90, C: 90, D: 90, E: 90 },
    bodyStart: 90,
    shots,
    captions: [
      // Hooks: a word on each shot (the first at 0, the others 0.05 s after the cut).
      ...HOOK_LETTERS.flatMap((l) => [
        { w: "Is", s: 0, e: 0.3, part: hookPart(l) },
        { w: "this", s: 1.05, e: 1.4, part: hookPart(l) },
        { w: "real", s: 2.05, e: 2.9, part: hookPart(l) },
      ]),
      // Body: the first word at 0, then one word 0.05 s after every cut. The voice ends at 11.5 s.
      { w: "Back", s: 0, e: 0.3 },
      ...BODY_STARTS.slice(1).map((t, i) => ({ w: `word${i + 1}`, s: t + 0.05, e: i === BODY_STARTS.length - 2 ? 11.5 : t + 0.4 })),
    ],
    music: { trackId: "warm-loop", gainDb: -14 },
    sfx: [{ id: "whoosh", at: 0.5, gainDb: -6 }],
  };
}

export const withShot = (list: ShotList, id: string, over: Partial<Shot>): ShotList => ({
  ...list,
  shots: list.shots.map((s) => (s.id === id ? { ...s, ...over } : s)),
});

/** The same video with only its first `count` hooks (A, B, C...): the others' shots, words and sounds are gone. */
export function withHookCount(list: ShotList, count: number): ShotList {
  const keep = new Set<Part>(["body", ...HOOK_LETTERS.slice(0, count).map(hookPart)]);
  return {
    ...list,
    hookLength: Object.fromEntries(HOOK_LETTERS.slice(0, count).map((l) => [l, list.hookLength[l]!])),
    shots: list.shots.filter((s) => keep.has(s.part)),
    captions: list.captions.filter((c) => keep.has(c.part ?? "body")),
    sfx: list.sfx.filter((e) => keep.has(e.part ?? "body")),
  };
}
