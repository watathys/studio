import type { TextChange } from "@lore/ai";
import { scriptToText, swapLine, type HookLetter, type ScriptBasis, type ScriptVersion } from "@lore/shared";
import type { ScriptEntry } from "@/lib/brands/scripts";
import { draftsFrom, type HookDraft } from "./hook-picker";

/** What the founder has made of one version so far. */
export type VersionDraft = { letter: HookLetter; hooks: Partial<Record<HookLetter, HookDraft>>; script: string };

/** The ways this video was told. The first is the saved script, which may have been changed since; older scripts have only that one. */
export function versionsOf({ lines, hooks }: ScriptEntry, basis: ScriptBasis | null): ScriptVersion[] {
  const [first, ...others] = basis?.versions ?? [];
  const saved = { lines, hooks };
  return [
    first ? { ...first, ...saved } : { name: "", decision: basis?.decision ?? null, proof: basis?.proof ?? [], sheet: basis?.sheet ?? [], legends: [], recommended: "", ...saved },
    ...others,
  ];
}

export const draftOf = (v: ScriptVersion, chosen?: HookLetter | null): VersionDraft => ({ letter: chosen ?? v.hooks[0]?.letter ?? "A", hooks: draftsFrom(v.hooks), script: scriptToText(v.lines) });

const same = (a: string, b: string): boolean => a.trim() === b.trim();

/** Puts other words in the place of what the fact check looked at: its own, or the founder's back again. */
export function swapText(draft: VersionDraft, item: TextChange["item"], from: string, to: string): VersionDraft {
  const hook = draft.hooks[draft.letter];
  if (item.startsWith("Line ")) return { ...draft, script: swapLine(draft.script, from, to) };
  if (!hook) return draft;
  const next = {
    ...hook,
    spoken: item === "Hook" && same(hook.spoken, from) ? to : hook.spoken,
    onScreen: item === "On screen" && same(hook.onScreen, from) ? to : hook.onScreen,
  };
  return { ...draft, hooks: { ...draft.hooks, [draft.letter]: next } };
}

/** Every text of a draft that the fact check reads. */
export function textsOf(draft: VersionDraft): string[] {
  const hook = draft.hooks[draft.letter];
  return [hook?.spoken ?? "", hook?.showText ? hook.onScreen : "", ...draft.script.split(/\r?\n/)].map((t) => t.trim()).filter(Boolean);
}
