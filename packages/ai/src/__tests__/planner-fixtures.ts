import { HOOK_LETTERS, hookPart, type ShotList } from "@lore/shared";
import { PACK, validShotList, withHookCount } from "@lore/shared/fixtures";
import type { PlanProject, StillSheet } from "../planner/types";

/** A PlanProject whose voice timings are the fixture ShotList's captions, so the fixture shots are a valid plan. */
export function planProject(over: Partial<PlanProject> = {}, hookCount = HOOK_LETTERS.length): { project: PlanProject; list: ShotList } {
  const list = withHookCount(validShotList(), hookCount);
  const letters = HOOK_LETTERS.slice(0, hookCount);
  const wordsOf = (part?: string) => list.captions.filter((c) => c.part === part).map((c) => ({ w: c.w, s: c.s, e: c.e }));
  const project: PlanProject = {
    title: "The tire guide",
    format: "story",
    idea: "How a tire company invented a restaurant guide",
    styleSlug: "test-style",
    script: [{ line: "Back word1 word2." }],
    hooks: letters.map((letter) => ({ letter, formula: "Surprising Fact", spoken: "Is this real", on_screen: "Is this real?" })),
    words: {
      body: wordsOf(undefined),
      hooks: Object.fromEntries(letters.map((l) => [l, wordsOf(hookPart(l))])) as PlanProject["words"]["hooks"],
    },
    hookLength: list.hookLength,
    bodySeconds: 12,
    pack: { catalog: PACK.catalog, guideMd: "# Test style\n- Keep it warm." },
    ...over,
  };
  return { project, list };
}

export const png = (n = 1) => ({ mediaType: "image/png" as const, data: new Uint8Array([137, 80, 78, 71, n]) });

export const sheetFor = (list: ShotList): StillSheet[] => [
  { image: png(9), columns: 5, tiles: list.shots.slice(0, 15).map((s) => ({ shot_id: s.id, part: s.part })) },
];
