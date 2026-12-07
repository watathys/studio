import { HOOK_MAX_SPOKEN_WORDS, type Hook, type HookLetter, type ScriptLine } from "@lore/shared";
import { FORMULA_NAMES } from "../../hookFormulas";
import { cachedBlock, createAnthropicClient } from "../clients/anthropic";
import { generateJson } from "../generate-json";
import { HOOK_RULES } from "../prompts/hook-rules";
import { styleGuideBlocks } from "../prompts/style";
import { numberedScript, type GenerateHooksOptions } from "./generate-hooks";
import { rankFormulas } from "./playbook";
import { HookDraftSchema, toHook } from "./schema";

export type WriteHookOptions = Omit<GenerateHooksOptions, "count"> & {
  /** Optional steer from the user, for example "make it a number". */
  instruction?: string;
};

/**
 * One hook for `letter`, on any formula the other hooks are not using. For adding a hook to a set, and for
 * rewriting a hook that has no formula of its own yet (one the person typed). `others` are the hooks that stay.
 */
export async function writeHook(
  script: readonly ScriptLine[],
  others: readonly Hook[],
  letter: HookLetter,
  options: WriteHookOptions = {},
): Promise<Hook> {
  if (script.length === 0) throw new RangeError("writeHook needs a script with at least one line");
  const usedFormulas = new Set(others.map((h) => h.formula));
  const free = rankFormulas(options.playbook).filter((f) => !usedFormulas.has(f.name));
  if (free.length === 0) throw new RangeError("every hook formula is already in use");
  const last = script[script.length - 1]!.line;

  const { value } = await generateJson({
    client: options.client ?? createAnthropicClient(),
    system: [cachedBlock(HOOK_RULES), ...styleGuideBlocks(options.styleSlug ?? "default", options.styleGuide)],
    prompt: [
      `Write hook ${letter}, one new hook, for this script body. Use one of these formulas, best fit first: ${free.map((f) => f.name).join(", ")}.`,
      options.instruction ? `User steer: ${options.instruction}` : undefined,
      others.length
        ? `The other hooks, which yours must be clearly different from:\n${others.map((h) => `${h.letter} (${h.formula}): ${h.spoken}`).join("\n")}`
        : undefined,
      `\nScript:\n${numberedScript(script)}\n\nThe last line is: "${last}"\nThe hook must read as the very next sentence after it. Keep "spoken" to ${HOOK_MAX_SPOKEN_WORDS} words or fewer.`,
    ]
      .filter(Boolean)
      .join("\n"),
    schema: HookDraftSchema,
    toolName: "submit_hook",
    toolDescription: `Submit hook ${letter} with its formula and rubric answers.`,
    maxTokens: 800,
    check: (d) => {
      const out: string[] = [];
      if (d.letter !== letter) out.push(`Letter must be ${letter}.`);
      if (usedFormulas.has(d.formula)) out.push(`Formula "${d.formula}" is used by another hook. Pick a different one.`);
      if (!FORMULA_NAMES.includes(d.formula)) out.push("Use a formula from the bank.");
      const s = d.spoken.trim().toLowerCase();
      if (others.some((o) => o.spoken.trim().toLowerCase() === s)) out.push("Same as another hook. Make it different.");
      if (d.formula === "Why Is X?" && !d.rubric.surprise) out.push(`"Why Is X?" is only allowed when the question itself contains the surprise.`);
      return out;
    },
  });

  return toHook(value);
}
