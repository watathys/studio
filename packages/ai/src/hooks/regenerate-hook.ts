import type { Hook, HookLetter, ScriptLine } from "@lore/shared";
import { cachedBlock, createAnthropicClient } from "../clients/anthropic";
import { generateJson } from "../generate-json";
import { HOOK_RULES } from "../prompts/hook-rules";
import { styleGuideBlocks } from "../prompts/style";
import { numberedScript, type GenerateHooksOptions } from "./generate-hooks";
import { HookDraftSchema, toHook } from "./schema";
import { validateSingleHook } from "./validate";

export type RegenerateHookOptions = GenerateHooksOptions & {
  /** Optional steer from the user, for example "make it a number". */
  instruction?: string;
};

/**
 * New wording for one hook. It keeps its letter and formula (so the five
 * stay different formulas) and must differ from every other hook.
 */
export async function regenerateHook(
  script: readonly ScriptLine[],
  hooks: readonly Hook[],
  letter: HookLetter,
  options: RegenerateHookOptions = {},
): Promise<Hook> {
  const current = hooks.find((h) => h.letter === letter);
  if (!current) throw new RangeError(`No hook with letter ${letter}`);
  if (script.length === 0) throw new RangeError("regenerateHook needs a script with at least one line");

  const others = hooks.filter((h) => h.letter !== letter);
  const last = script[script.length - 1]!.line;

  const { value } = await generateJson({
    client: options.client ?? createAnthropicClient(),
    system: [cachedBlock(HOOK_RULES), ...styleGuideBlocks(options.styleSlug ?? "default", options.styleGuide)],
    prompt: [
      `Rewrite hook ${letter} only. Keep its formula "${current.formula}" but write clearly different words.`,
      options.instruction ? `User steer: ${options.instruction}` : undefined,
      `Current hook ${letter}: "${current.spoken}" (on screen: "${current.on_screen}")`,
      `Other hooks, which yours must not repeat:\n${others.map((h) => `${h.letter} (${h.formula}): ${h.spoken}`).join("\n")}`,
      `\nScript:\n${numberedScript(script)}\n\nThe last line is: "${last}"\nThe hook must read as the very next sentence after it.`,
    ]
      .filter(Boolean)
      .join("\n"),
    schema: HookDraftSchema,
    toolName: "submit_hook",
    toolDescription: `Submit the rewritten hook ${letter} with its formula and rubric answers.`,
    maxTokens: 800,
    check: (d) =>
      validateSingleHook(d, {
        letter,
        formula: current.formula,
        otherSpoken: others.map((h) => h.spoken),
        previousSpoken: current.spoken,
      }),
  });

  return toHook(value);
}
