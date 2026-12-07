import { countWords, type ScriptLine } from "@lore/shared";
import { z } from "zod";
import { cachedBlock, createAnthropicClient, type ModelClient } from "../clients/anthropic";
import { generateJson } from "../generate-json";
import { SCRIPT_RULES } from "../prompts/script-rules";
import { styleGuideBlocks } from "../prompts/style";
import { lineProblems } from "./validate";

export type RegenerateLineOptions = {
  styleSlug: string;
  styleGuide?: string;
  /** Optional steer from the user, for example "funnier" or "shorter". */
  instruction?: string;
  client?: ModelClient;
};

const NewLineSchema = z.object({ line: z.string().trim().min(1) });

/**
 * Rewrites one line. The fact and its source_url stay, so no new research is
 * needed. The new line keeps the old length so the total stays on target.
 */
export async function regenerateLine(
  lines: readonly ScriptLine[],
  index: number,
  options: RegenerateLineOptions,
): Promise<ScriptLine> {
  const current = lines[index];
  if (!current) throw new RangeError(`No line at index ${index}`);

  const oldWords = countWords(current.line);
  const minWords = Math.max(3, Math.floor(oldWords * 0.7));
  const maxWords = Math.ceil(oldWords * 1.3);
  const isLast = index === lines.length - 1;

  const numbered = lines.map((l, i) => `${i + 1}${i === index ? " <- REWRITE THIS" : ""}: ${l.line}`).join("\n");
  const prompt = [
    "Rewrite ONE line of this script in a clearly different way. Same fact, same job in the story, new wording.",
    `Keep it between ${minWords} and ${maxWords} words.`,
    isLast ? "It is the last line: it must still run straight into the hook as the next sentence, with no sign-off." : undefined,
    options.instruction ? `User steer: ${options.instruction}` : undefined,
    `Current line: ${current.line}`,
    `\nFull script:\n${numbered}`,
  ]
    .filter(Boolean)
    .join("\n");

  const { value } = await generateJson({
    client: options.client ?? createAnthropicClient(),
    system: [cachedBlock(SCRIPT_RULES), ...styleGuideBlocks(options.styleSlug, options.styleGuide)],
    prompt,
    schema: NewLineSchema,
    toolName: "submit_line",
    toolDescription: "Submit the single rewritten line.",
    maxTokens: 1000,
    check: ({ line }) => {
      const out = lineProblems(line, "Line");
      const w = countWords(line);
      if (w < minWords || w > maxWords) out.push(`Line is ${w} words. It must be ${minWords}-${maxWords}.`);
      if (line.trim().toLowerCase() === current.line.trim().toLowerCase()) out.push("Line is unchanged. Write a new version.");
      return out;
    },
  });

  return { line: value.line, ...(current.source_url ? { source_url: current.source_url } : {}) };
}
