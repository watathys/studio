import { z } from "zod";
import { HookLetterSchema } from "./db/common";
import { ProjectFormatSchema, ScriptLineSchema } from "./db/project";

/** Spoken pace the script is written for. */
export const WORDS_PER_SECOND = 3.7;
/** Fixed hook length H (seconds) the body is offset by. */
export const HOOK_SECONDS = 3;

export const HOOK_MAX_SPOKEN_WORDS = 10;
export const HOOK_MAX_ON_SCREEN_WORDS = 6;
/**
 * For hooks the head writer makes for a brand. The hooks that did best on the owner's channel had 11 to 25 words, about
 * 7 seconds. The video follows the recorded voice, so a longer hook only makes it a little longer.
 */
export const TEAM_HOOK_MAX_SPOKEN_WORDS = 25;

export const countWords = (text: string): number => text.trim().split(/\s+/).filter(Boolean).length;

/** Formats whose facts are researched and sourced. How-to formats skip research. */
export const RESEARCHED_FORMATS = ["story", "explainer", "brand"] as const;
export const isResearchedFormat = (format: z.infer<typeof ProjectFormatSchema>) =>
  (RESEARCHED_FORMATS as readonly string[]).includes(format);

export const GenerateScriptInputSchema = z
  .object({
    idea: z.string().trim().min(1).optional(),
    pastedScript: z.string().trim().min(1).optional(),
    format: ProjectFormatSchema,
    lengthS: z.number().int().min(30).max(60),
    styleSlug: z.string().regex(/^[a-z0-9-]+$/),
    audience: z.string().trim().max(300).optional(),
  })
  .refine((v) => v.idea || v.pastedScript, { message: "Give an idea or a pasted script", path: ["idea"] });

/** One hook as shown to the user. `score` is the 1-5 rubric score. */
export const HookSchema = z.object({
  letter: HookLetterSchema,
  formula: z.string().min(1),
  spoken: z
    .string()
    .trim()
    .min(1)
    .refine((s) => countWords(s) <= HOOK_MAX_SPOKEN_WORDS, `spoken must be ${HOOK_MAX_SPOKEN_WORDS} words or fewer`),
  on_screen: z
    .string()
    .trim()
    .refine((s) => countWords(s) <= HOOK_MAX_ON_SCREEN_WORDS, `on_screen must be ${HOOK_MAX_ON_SCREEN_WORDS} words or fewer`),
  score: z.number().int().min(1).max(5),
});

export const GeneratedScriptSchema = z.object({
  lines: z.array(ScriptLineSchema).min(1),
});

export type GenerateScriptInput = z.infer<typeof GenerateScriptInputSchema>;
export type Hook = z.infer<typeof HookSchema>;
export type GeneratedScript = z.infer<typeof GeneratedScriptSchema>;
