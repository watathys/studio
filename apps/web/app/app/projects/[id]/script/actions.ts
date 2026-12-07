"use server";

import { revalidatePath } from "next/cache";
import { FORMULA_NAMES, generateHooks, generateScript, writeHook } from "@lore/ai";
import {
  bodyToLines,
  DEFAULT_HOOK_COUNT,
  draftProblems,
  freeLetters,
  OWN_FORMULA,
  reletter,
  ScriptDraftSchema,
  type DraftHook,
  type Hook,
  type HookLetter,
  type ScriptDraft,
} from "@lore/shared";
import { failResult as fail, UserError, type ActionResult } from "@/lib/action-helpers";
import { draftProjectOrThrow } from "@/lib/wizard/guard";

type Draft = Awaited<ReturnType<typeof draftProjectOrThrow>>;

const paths = (id: string) => revalidatePath(`/app/projects/${id}`, "layout");

const toDraftHook = (h: Hook): DraftHook => ({ letter: h.letter, formula: h.formula, spoken: h.spoken, on_screen: h.on_screen });

/** A hook the AI wrote, without its title: on-screen text only appears when the person asks for it. */
const untitled = (h: Hook): DraftHook => ({ ...toDraftHook(h), on_screen: "" });

/** Saves the lines and the hooks as the project's working script (one unapproved version, replaced in place). */
async function persistDraft({ supabase, project, script }: Draft, lines: { line: string; source_url?: string }[], hooks: DraftHook[]) {
  if (script) {
    const { data, error } = await supabase.from("scripts").update({ body: lines }).eq("id", script.scriptId).is("approved_at", null).select("id");
    if (error) throw new Error(error.message);
    if (!data?.length) throw new UserError("This video is already being made, so the script can no longer be changed.");
  } else {
    const { error } = await supabase.from("scripts").insert({ project_id: project.id, version: 1, body: lines });
    if (error) throw new Error(error.message);
  }

  const letters = hooks.map((h) => h.letter);
  const { error: removeError } = await supabase.from("hooks").delete().eq("project_id", project.id).not("letter", "in", `(${letters.join(",")})`);
  if (removeError) throw new Error(removeError.message);
  const { error: hookError } = await supabase.from("hooks").upsert(
    hooks.map((h) => ({
      project_id: project.id,
      letter: h.letter,
      formula: h.formula || OWN_FORMULA,
      spoken: h.spoken.trim(),
      on_screen: h.on_screen.trim(),
      score: 1,
      approved: false,
    })),
    { onConflict: "project_id,letter" },
  );
  if (hookError) throw new Error(hookError.message);

  await supabase.from("projects").update({ status: "scripting" }).eq("id", project.id);
  paths(project.id);
}

/** Only formulas from the bank keep their name; anything else counts as the person's own words. */
const cleanHooks = (hooks: DraftHook[]): DraftHook[] =>
  reletter(hooks).map((h) => ({ ...h, formula: FORMULA_NAMES.includes(h.formula) ? h.formula : OWN_FORMULA, spoken: h.spoken.trim(), on_screen: h.on_screen.trim() }));

/** Reads the script step's draft: the shape is checked by zod, the content by the same rules the page shows. */
function parseDraft(raw: unknown, { complete }: { complete: boolean }): ScriptDraft {
  const parsed = ScriptDraftSchema.safeParse(raw);
  if (!parsed.success) throw new UserError("The script could not be read. Reload the page and try again.");
  const draft = { ...parsed.data, hooks: cleanHooks(parsed.data.hooks) };
  if (complete) {
    const problems = draftProblems(draft);
    if (problems.length) throw new UserError(problems[0]!);
  }
  return draft;
}

/** "Make a script for me" with no idea of their own: researches and writes the body, then three hooks. */
export async function writeScriptForMe(projectIdRaw: string): Promise<ActionResult> {
  try {
    const draft = await draftProjectOrThrow(projectIdRaw);
    const { project } = draft;
    if (!project.idea.trim()) throw new UserError("Say what the video is about first.");

    const script = await generateScript(
      { idea: project.idea, format: project.format, lengthS: project.lengthS, styleSlug: project.styleSlug },
      { styleGuide: project.styleGuide },
    );
    const hooks = await generateHooks(script.lines, { styleSlug: project.styleSlug, styleGuide: project.styleGuide, count: DEFAULT_HOOK_COUNT });
    await persistDraft(draft, script.lines, hooks.map(untitled));
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** "I have a pretty good idea of what the script should be": their rough script is edited, then three hooks are written for it. */
export async function editMyScript(projectIdRaw: string, roughRaw: string): Promise<ActionResult> {
  try {
    const rough = String(roughRaw ?? "").trim();
    if (rough.length < 20) throw new UserError("Write a little more of the script first.");
    if (rough.length > 12_000) throw new UserError("That is too long for a short. Keep it under 12,000 characters.");
    const draft = await draftProjectOrThrow(projectIdRaw);
    const { project } = draft;
    if (!project.idea.trim()) throw new UserError("Say what the video is about first.");

    const script = await generateScript(
      { idea: project.idea, pastedScript: rough, format: project.format, lengthS: project.lengthS, styleSlug: project.styleSlug },
      { styleGuide: project.styleGuide },
    );
    const hooks = await generateHooks(script.lines, { styleSlug: project.styleSlug, styleGuide: project.styleGuide, count: DEFAULT_HOOK_COUNT });
    await persistDraft(draft, script.lines, hooks.map(untitled));
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Saves what is in the editor (the body text and the hooks). */
export async function saveScriptDraft(projectIdRaw: string, raw: unknown): Promise<ActionResult> {
  try {
    const draft = await draftProjectOrThrow(projectIdRaw);
    const parsed = parseDraft(raw, { complete: true });
    await persistDraft(draft, bodyToLines(parsed.body, draft.script?.lines), parsed.hooks);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

const styleOf = ({ project }: Draft) => ({ styleSlug: project.styleSlug, styleGuide: project.styleGuide });

/** "Generate a new hook": a hook for an empty slot or the next free letter, written for the body as it is now. Not saved until Next. */
export async function writeNewHook(projectIdRaw: string, raw: unknown): Promise<ActionResult<{ hook: DraftHook }>> {
  try {
    const draft = await draftProjectOrThrow(projectIdRaw);
    const parsed = parseDraft(raw, { complete: false });
    const lines = bodyToLines(parsed.body, draft.script?.lines);
    if (lines.length === 0) throw new UserError("Write the body of the script first. The hook is written to lead into it.");
    // An empty hook slot is filled first; otherwise the next free letter.
    const letter = parsed.hooks.find((h) => !h.spoken.trim())?.letter ?? freeLetters(parsed.hooks.map((h) => h.letter))[0];
    if (!letter) throw new UserError("Five hooks is the most.");

    const hook = await writeHook(lines, parsed.hooks.filter((h) => h.spoken.trim() && h.letter !== letter).map(toHook), letter, styleOf(draft));
    return { ok: true, hook: untitled(hook) };
  } catch (e) {
    return fail(e);
  }
}

/** Writes new words for one hook, keeping its letter. Not saved until Next. */
export async function rewriteHook(projectIdRaw: string, letterRaw: string, raw: unknown): Promise<ActionResult<{ hook: DraftHook }>> {
  try {
    const draft = await draftProjectOrThrow(projectIdRaw);
    const parsed = parseDraft(raw, { complete: false });
    const letter = letterRaw as HookLetter;
    if (!parsed.hooks.some((h) => h.letter === letter)) throw new UserError("That hook does not exist.");
    const lines = bodyToLines(parsed.body, draft.script?.lines);
    if (lines.length === 0) throw new UserError("Write the body of the script first. The hook is written to lead into it.");

    const others = parsed.hooks.filter((h) => h.letter !== letter && h.spoken.trim()).map(toHook);
    const hook = await writeHook(lines, others, letter, styleOf(draft));
    // The person's own on-screen text for this hook stays; only the words change.
    return { ok: true, hook: { ...untitled(hook), on_screen: parsed.hooks.find((h) => h.letter === letter)?.on_screen ?? "" } };
  } catch (e) {
    return fail(e);
  }
}

function toHook(h: DraftHook): Hook {
  return { letter: h.letter, formula: h.formula, spoken: h.spoken, on_screen: h.on_screen, score: 1 };
}
