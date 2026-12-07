import { z } from "zod";
import { HOOK_FORMULAS, type HookFormula } from "../../hookFormulas";

/** Ranking only switches on once the user has this many tested hooks. */
export const MIN_TESTED_HOOKS = 10;

/** The user's own results per formula, aggregated from posted trial reels. */
export const HookPlaybookSchema = z.object({
  entries: z.array(
    z.object({
      formula: z.string(),
      tested: z.number().int().nonnegative(),
      /** Average views per tested hook. */
      avgViews: z.number().nonnegative(),
    }),
  ),
});
export type HookPlaybook = z.infer<typeof HookPlaybookSchema>;

export const testedHooks = (playbook?: HookPlaybook): number =>
  playbook?.entries.reduce((n, e) => n + e.tested, 0) ?? 0;

export const playbookIsActive = (playbook?: HookPlaybook): boolean => testedHooks(playbook) >= MIN_TESTED_HOOKS;

/**
 * Formulas best-first. Without an active playbook the default leads
 * (Surprising Fact, Would You?) come first. With one, the user's best
 * performers lead. Conditional formulas ("Why Is X?") always go last so they
 * are never an automatic lead.
 */
export function rankFormulas(playbook?: HookPlaybook): HookFormula[] {
  const normal = HOOK_FORMULAS.filter((f) => !f.condition);
  const conditional = HOOK_FORMULAS.filter((f) => f.condition);
  const defaults = [...normal.filter((f) => f.lead), ...normal.filter((f) => !f.lead)];

  if (!playbook || !playbookIsActive(playbook)) return [...defaults, ...conditional];

  const views = new Map(playbook.entries.filter((e) => e.tested > 0).map((e) => [e.formula, e.avgViews]));
  const byViews = (a: HookFormula, b: HookFormula) => {
    const va = views.get(a.name);
    const vb = views.get(b.name);
    if (va === undefined && vb === undefined) return 0;
    if (va === undefined) return 1;
    if (vb === undefined) return -1;
    return vb - va;
  };
  // Array.prototype.sort is stable, so untested formulas keep their default order.
  return [...defaults].sort(byViews).concat(conditional);
}

/** The two formulas that must lead (hooks A and B). */
export const leadFormulas = (playbook?: HookPlaybook): [string, string] => {
  const [a, b] = rankFormulas(playbook);
  return [a!.name, b!.name];
};
