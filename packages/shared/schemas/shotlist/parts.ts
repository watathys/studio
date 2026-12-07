import { z } from "zod";
import { HookLetterSchema, type HookLetter } from "../db/common";

/** Which stretch of the video a shot / caption / sound belongs to. Times are relative to the part start. */
export const PartSchema = z.enum(["hook_A", "hook_B", "hook_C", "hook_D", "hook_E", "body"]);
export type Part = z.infer<typeof PartSchema>;
export type HookPart = Exclude<Part, "body">;

export const HOOK_LETTERS = HookLetterSchema.options;

export const hookPart = (letter: HookLetter): HookPart => `hook_${letter}`;
export const hookLetterOf = (part: HookPart): HookLetter => part.slice(5) as HookLetter;
export const isHookPart = (part: Part): part is HookPart => part !== "body";

/** Whether these letters are a run of hooks starting at A with no gaps: A, A-B, A-C... (1 to 5 hooks). */
export const isHookRun = (letters: readonly HookLetter[]): boolean =>
  letters.length > 0 &&
  new Set(letters).size === letters.length &&
  HOOK_LETTERS.slice(0, letters.length).every((l) => letters.includes(l));

/** The hooks a video has, in order: A first, no gaps. A video has 1 to 5 of them. */
export const hookLettersOf = (list: { hookLength: Partial<Record<HookLetter, number>> }): HookLetter[] =>
  HOOK_LETTERS.filter((l) => list.hookLength[l] !== undefined);
