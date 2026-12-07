import { lettersFor } from "@lore/shared";
import type { HookDraft } from "./schema";

const WHY_X = "Why Is X?";

/** "Why Is X?" is only allowed when the model itself says the question holds the surprise. */
function whyProblems(d: HookDraft): string[] {
  return d.formula === WHY_X && !d.rubric.surprise
    ? [`Hook ${d.letter}: "${WHY_X}" is only allowed when the question itself contains the surprise. Use another formula.`]
    : [];
}

/** Checks for a full set: `count` hooks lettered from A (five by default). */
export function validateHookSet(drafts: readonly HookDraft[], leads: readonly [string, string], count = 5): string[] {
  const out: string[] = [];

  for (const letter of lettersFor(count)) {
    if (drafts.filter((d) => d.letter === letter).length !== 1) out.push(`Need exactly one hook with letter ${letter}.`);
  }

  const formulas = drafts.map((d) => d.formula);
  if (new Set(formulas).size !== formulas.length) out.push("Each hook must use a different formula.");

  const byLetter = new Map(drafts.map((d) => [d.letter, d]));
  const [first, second] = [byLetter.get("A")?.formula, byLetter.get("B")?.formula];
  const leadsOk = !!first && !!second && [first, second].every((f) => leads.includes(f)) && first !== second;
  if (count >= 2 && !leadsOk) {
    out.push(`Hooks A and B must use the lead formulas "${leads[0]}" and "${leads[1]}" (one each, either order).`);
  }
  if (count === 1 && first && !leads.includes(first)) out.push(`Hook A must use one of the lead formulas "${leads[0]}" or "${leads[1]}".`);

  const spoken = drafts.map((d) => d.spoken.trim().toLowerCase());
  if (new Set(spoken).size !== spoken.length) out.push("Two hooks say the same thing. Make them clearly different.");

  for (const d of drafts) out.push(...whyProblems(d));
  return out;
}

/** Checks for one regenerated hook. */
export function validateSingleHook(
  d: HookDraft,
  expected: { letter: string; formula: string; otherSpoken: readonly string[]; previousSpoken: string },
): string[] {
  const out = [...whyProblems(d)];
  if (d.letter !== expected.letter) out.push(`Letter must be ${expected.letter}.`);
  if (d.formula !== expected.formula) out.push(`Formula must stay "${expected.formula}".`);
  const s = d.spoken.trim().toLowerCase();
  if (s === expected.previousSpoken.trim().toLowerCase()) out.push("Spoken line is unchanged. Write a new one.");
  if (expected.otherSpoken.some((o) => o.trim().toLowerCase() === s)) out.push("Same as another hook. Make it different.");
  return out;
}
