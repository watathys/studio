import { lettersFor, type Hook, type ScriptLine } from "@lore/shared";
import { avoidedWordProblems, briefBlock, kindRule, type BrandContext } from "../brand-mode/context";
import { cachedBlock, createAnthropicClient, type ModelClient } from "../clients/anthropic";
import { generateJson } from "../generate-json";
import { HOOK_RULES } from "../prompts/hook-rules";
import { styleGuideBlocks } from "../prompts/style";
import { leadFormulas, playbookIsActive, rankFormulas, type HookPlaybook } from "./playbook";
import { hookDraftsSchema, toHook } from "./schema";
import { validateHookSet } from "./validate";

export type GenerateHooksOptions = {
  styleSlug?: string;
  styleGuide?: string;
  /** The user's own results. Formulas are ranked by it once they have >= 10 tested hooks. */
  playbook?: HookPlaybook;
  client?: ModelClient;
  /** Writing for a brand: hooks use its tone and never its avoided words or claims. */
  brand?: BrandContext;
  /** How many hooks to write, lettered from A. Five by default. */
  count?: number;
};

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five"] as const;

export const numberedScript = (lines: readonly ScriptLine[]): string =>
  lines.map((l, i) => `${i + 1}: ${l.line}`).join("\n");

/** Formula guidance that goes in the user turn (it varies per user, so it is not cached). */
export function formulaOrderNote(playbook?: HookPlaybook, count = 5): string {
  const ranked = rankFormulas(playbook).map((f) => f.name);
  const [a, b] = leadFormulas(playbook);
  const why = playbookIsActive(playbook)
    ? "ranked by this user's own Hook Playbook (their best-performing formulas first)"
    : "the default order (Surprising Fact and Would You? lead)";
  const rest = count > 2 ? ` Pick ${lettersFor(count).slice(2).join(", ")} from the rest, best fit for this script first.` : "";
  const leads =
    count === 1 ? `Hook A uses "${a}" or "${b}".` : `Hooks A and B use "${a}" and "${b}" (one each, either order).`;
  return `Formulas best-first, ${why}: ${ranked.join(", ")}.\n${leads}${rest} Use "Why Is X?" only if the question itself holds the surprise.`;
}

/**
 * Hooks for a finished script body: five (A-E) unless `count` says fewer. Each is
 * {letter, formula, spoken <= 10 words, on_screen <= 6 words, score 1-5}.
 * The score is the number of rubric points the hook earns.
 */
export async function generateHooks(
  script: readonly ScriptLine[],
  options: GenerateHooksOptions = {},
): Promise<Hook[]> {
  if (script.length === 0) throw new RangeError("generateHooks needs a script with at least one line");
  const count = options.count ?? 5;
  if (!Number.isInteger(count) || count < 1 || count > 5) throw new RangeError("generateHooks writes between one and five hooks");
  const leads = leadFormulas(options.playbook);
  const last = script[script.length - 1]!.line;

  const { value } = await generateJson({
    client: options.client ?? createAnthropicClient(),
    system: [cachedBlock(HOOK_RULES), ...(options.brand ? [briefBlock(options.brand.brief)] : []), ...styleGuideBlocks(options.styleSlug ?? "default", options.styleGuide)],
    prompt: `Write the ${NUMBER_WORDS[count]} hook${count === 1 ? "" : "s"} for this script body.\n\nScript:\n${numberedScript(script)}\n\nThe last line is: "${last}"\nEach hook must read as the very next sentence after it.\n\n${formulaOrderNote(options.playbook, count)}${options.brand ? `\n\nFor this brand: ${kindRule(options.brand.kind)} A hook may only promise or claim what the script below it says.` : ""}`,
    schema: hookDraftsSchema(count),
    toolName: "submit_hooks",
    toolDescription: `Submit exactly ${NUMBER_WORDS[count]} hook${count === 1 ? "" : "s"}, letters ${lettersFor(count).join(", ")}, each with its formula and rubric answers.`,
    maxTokens: 2000,
    check: (v) => [
      ...validateHookSet(v.hooks, leads, count),
      ...(options.brand
        ? avoidedWordProblems(
            v.hooks.flatMap((h) => [
              { label: `Hook ${h.letter} (spoken)`, text: h.spoken },
              { label: `Hook ${h.letter} (on screen)`, text: h.on_screen },
            ]),
            options.brand.brief,
          )
        : []),
    ],
  });

  return value.hooks.map(toHook).sort((a, b) => a.letter.localeCompare(b.letter));
}
