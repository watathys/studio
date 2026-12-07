import { HookSchema, type Hook } from "@lore/shared";
import { z } from "zod";
import { FORMULA_NAMES, HOOK_RUBRIC } from "../../hookFormulas";

const rubricShape = Object.fromEntries(HOOK_RUBRIC.map((r) => [r.key, z.boolean()])) as Record<
  (typeof HOOK_RUBRIC)[number]["key"],
  z.ZodBoolean
>;

/** What the model submits for one hook: yes/no per rubric point, not a score. */
export const HookDraftSchema = HookSchema.omit({ score: true, formula: true }).extend({
  formula: z.enum(FORMULA_NAMES as [string, ...string[]]),
  on_screen: z.string().trim().min(1),
  rubric: z.object(rubricShape),
});
export type HookDraft = z.infer<typeof HookDraftSchema>;

/** The set the model submits: exactly `count` hooks (five unless the person only wants fewer to start with). */
export const hookDraftsSchema = (count: number) => z.object({ hooks: z.array(HookDraftSchema).length(count) });
export const HookDraftsSchema = hookDraftsSchema(5);

/** The score is the number of rubric points earned, computed here (min 1). */
export function scoreRubric(rubric: HookDraft["rubric"]): number {
  const points = Object.values(rubric).filter(Boolean).length;
  return Math.min(5, Math.max(1, points));
}

export const toHook = (d: HookDraft): Hook => ({
  letter: d.letter,
  formula: d.formula,
  spoken: d.spoken,
  on_screen: d.on_screen,
  score: scoreRubric(d.rubric),
});
