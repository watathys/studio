import { type BrandBrief, type ContentKind, type ScriptLine } from "@lore/shared";
import { z } from "zod";
import { cachedBlock, createAnthropicClient, type ModelClient } from "../clients/anthropic";
import { generateJson } from "../generate-json";
import { avoidedWordProblems, briefBlock, kindRule } from "./context";
import { BRAND_RULES } from "./rules";

export const MAX_CAPTION_CHARS = 400;
const MAX_HASHTAGS = 4;

export const CaptionSchema = z.object({
  /** The words under the video, hashtags included at the end. */
  caption: z.string().trim().min(10).max(2200),
});

export type WriteCaptionInput = {
  brief: BrandBrief;
  kind: ContentKind;
  title: string;
  /** The hook that will be spoken first. */
  hookSpoken: string;
  lines: readonly ScriptLine[];
};

export function captionProblems(caption: string, input: Pick<WriteCaptionInput, "brief" | "hookSpoken">): string[] {
  const out: string[] = [];
  if (caption.length > MAX_CAPTION_CHARS) out.push(`Caption is ${caption.length} characters, max ${MAX_CAPTION_CHARS}.`);
  const tags = caption.match(/#[\p{L}\p{N}_]+/gu) ?? [];
  if (tags.length > MAX_HASHTAGS) out.push(`${tags.length} hashtags, max ${MAX_HASHTAGS}.`);
  const first = caption.split("\n")[0]!.trim().toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "");
  const hook = input.hookSpoken.trim().toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "");
  if (first && hook && first === hook) out.push("The first line repeats the hook. Say something the video does not.");
  out.push(...avoidedWordProblems([{ label: "Caption", text: caption }], input.brief));
  return out;
}

/** The post caption: one line that adds to the video, a small call to talk back, and a few hashtags. */
export async function writeCaption(input: WriteCaptionInput, options: { client?: ModelClient } = {}): Promise<string> {
  const { value } = await generateJson({
    client: options.client ?? createAnthropicClient(),
    system: [cachedBlock(BRAND_RULES), briefBlock(input.brief)],
    prompt: [
      `Write the caption for this video. ${kindRule(input.kind)}`,
      `Title: ${input.title}`,
      `The hook, spoken first: "${input.hookSpoken}"`,
      `What the video says:\n${input.lines.map((l) => `- ${l.line}`).join("\n")}`,
      `Rules: at most ${MAX_CAPTION_CHARS} characters. The first line adds something the video does not say, or asks a real question. No "link in bio" unless the brief's facts give a link. No claims beyond the video. At most ${MAX_HASHTAGS} hashtags, at the end, specific rather than generic.`,
    ].join("\n\n"),
    schema: CaptionSchema,
    toolName: "submit_caption",
    toolDescription: "Submit the caption.",
    maxTokens: 1000,
    check: (v) => captionProblems(v.caption, input),
  });
  return value.caption;
}
