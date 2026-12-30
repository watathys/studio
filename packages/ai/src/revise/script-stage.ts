import { countWords, type ChangeItem, type HookLetter, type Part, type ShotList } from "@lore/shared";
import { z } from "zod";
import { SONNET_MODEL, cachedBlock, type ModelClient } from "../clients/anthropic";
import { GenerationError, generateJson } from "../generate-json";
import { SCRIPT_RULES } from "../prompts/script-rules";
import { styleGuideBlocks } from "../prompts/style";
import { lineProblems, MAX_WORDS_PER_LINE } from "../script/validate";
import { newProblems, noteTime, partShots, problemsOf, shotOf } from "./context";
import { applyRespoken } from "./retime";
import { hookPartOf, locateTarget, targetKey, type ScriptTarget } from "./script-locate";
import { DELIVERIES, type LineEdit, type ReviseDeps, type ReviseNote, type ReviseProject, type StageResult } from "./types";

const ScriptEditsSchema = z.object({
  edits: z
    .array(
      z.object({
        /** `line:3` (the third body line) or `hook:C`. */
        target: z.string().regex(/^(line:\d+|hook:[A-E])$/, "target is line:<number> or hook:<letter>"),
        /** The new wording. The old wording again when only the way it is said changes. */
        text: z.string().trim().min(1).max(300),
        delivery: z.enum(DELIVERIES).optional(),
        note_ids: z.array(z.string().min(1)).min(1),
      }),
    )
    .max(40),
  skipped: z.array(z.object({ note_id: z.string().min(1), reason: z.string().trim().min(1).max(300) })).default([]),
});
type ScriptEdits = z.infer<typeof ScriptEditsSchema>;

const SCRIPT_BRIEF = `# Changing the words from the user's notes
The user watched the draft and left notes about what is SAID (or how it is said). Each target below is one spoken line: a numbered body line, or a hook. Rewrite only the targets you are given.

- Keep the fact and the job the line does in the story. Change the wording the note asks about, nothing else.
- Body lines: one sentence, plain spoken words, at most ${MAX_WORDS_PER_LINE} words, about as long as the old one (the picture is cut to the voice, so a much longer line forces cuts to move). Never a sign-off, never narrating the picture. The last line must still run straight into the hook.
- Hooks: short, punchy, about the same length as now, and clearly different from the other four hooks.
- A note about HOW a line is said ("say this more excitedly", "too flat") keeps the words and sets "delivery" (${DELIVERIES.join(", ")}). A note about WHAT is said changes the text, and may set a delivery too.
- If a note asks for a new fact, a number or a source you cannot check, skip it with the reason: facts come from the script's research, so that needs the script regenerated.
- Several notes on one line: one edit with all their note ids.
Every note id appears exactly once: in one edit, or in "skipped".`;

/** The targets the notes point at, with the notes under each. */
export function groupByTarget(project: ReviseProject, list: ShotList, notes: ReviseNote[]) {
  const groups = new Map<string, { target: ScriptTarget; notes: ReviseNote[] }>();
  const skipped: { note_id: string; reason: string }[] = [];
  for (const n of notes) {
    const found = locateTarget(project, list, n);
    if ("reason" in found) {
      skipped.push({ note_id: n.id, reason: found.reason });
      continue;
    }
    const key = targetKey(found.target);
    const g = groups.get(key) ?? { target: found.target, notes: [] };
    g.notes.push(n);
    groups.set(key, g);
  }
  return { groups, skipped };
}

const oldText = (project: ReviseProject, t: ScriptTarget) => (t.kind === "line" ? project.script[t.index]!.line : project.hooks.find((h) => h.letter === t.letter)!.spoken);

function scriptPrompt(project: ReviseProject, list: ShotList, groups: Map<string, { target: ScriptTarget; notes: ReviseNote[] }>): string {
  const marked = new Set([...groups.values()].flatMap((g) => (g.target.kind === "line" ? [g.target.index] : [])));
  const lines = project.script.map((l, i) => `${i + 1}${marked.has(i) ? " <- CHANGE" : ""}: ${l.line}`);
  const hooks = project.hooks.map((h) => `${h.letter}${groups.has(`hook:${h.letter}`) ? " <- CHANGE" : ""} (${h.formula}): ${h.spoken}`);
  const wanted = [...groups.entries()].map(([key, g]) => {
    const notes = g.notes.map((n) => {
      const shot = shotOf(list, n.shotId);
      const at = shot ? ` (${noteTime(list, n, shot).toFixed(1)} s in)` : "";
      return `    - ${n.id}${at}: "${n.text}"`;
    });
    return `  ${key}: "${oldText(project, g.target)}" (${countWords(oldText(project, g.target))} words)\n${notes.join("\n")}`;
  });
  return [`Body script, one line per number:`, lines.join("\n"), "", "Hooks:", hooks.join("\n"), "", "Notes by target:", wanted.join("\n"), "", "Rewrite the targets."].join("\n");
}

/** Checks the model's edits: every note once, the right notes under the right target, and the line rules. */
export function checkScriptEdits(project: ReviseProject, groups: Map<string, { target: ScriptTarget; notes: ReviseNote[] }>, v: ScriptEdits): string[] {
  const problems: string[] = [];
  const count = new Map<string, number>();
  const bump = (id: string) => count.set(id, (count.get(id) ?? 0) + 1);
  const seenTargets = new Set<string>();
  const otherHooks = (letter: string) => project.hooks.filter((h) => h.letter !== letter).map((h) => h.spoken.trim().toLowerCase());

  for (const s of v.skipped) bump(s.note_id);
  for (const e of v.edits) {
    const g = groups.get(e.target);
    if (!g) {
      problems.push(`"${e.target}" is not one of the targets. Targets: ${[...groups.keys()].join(", ")}.`);
      continue;
    }
    if (seenTargets.has(e.target)) problems.push(`${e.target} appears twice; give it one edit with all its note ids.`);
    seenTargets.add(e.target);
    for (const id of e.note_ids) {
      bump(id);
      if (!g.notes.some((n) => n.id === id)) problems.push(`Note ${id} is not about ${e.target}.`);
    }
    const before = oldText(project, g.target);
    if (e.text.trim().toLowerCase() === before.trim().toLowerCase() && !e.delivery) problems.push(`${e.target}: unchanged. Change the words or set a delivery.`);
    if (g.target.kind === "line") {
      problems.push(...lineProblems(e.text, e.target));
      const old = countWords(before);
      const words = countWords(e.text);
      const max = Math.min(MAX_WORDS_PER_LINE, Math.max(old + 6, Math.ceil(old * 1.5)));
      if (words > max || words < Math.max(2, Math.floor(old * 0.5))) problems.push(`${e.target}: ${words} words; keep it near the old ${old} (${Math.max(2, Math.floor(old * 0.5))}-${max}).`);
    } else {
      const words = countWords(e.text);
      if (words > 16) problems.push(`${e.target}: ${words} words; a hook is short (16 at most).`);
      if (otherHooks(g.target.letter).includes(e.text.trim().toLowerCase())) problems.push(`${e.target}: the same as another hook. Make it different.`);
    }
  }
  for (const g of groups.values()) {
    for (const n of g.notes) {
      const c = count.get(n.id) ?? 0;
      if (c === 0) problems.push(`Note ${n.id} is not handled: put it in an edit or in "skipped".`);
      else if (c > 1) problems.push(`Note ${n.id} appears ${c} times; it belongs in one place.`);
    }
  }
  return problems;
}

const shotIdsIn = (list: ShotList, part: Part, from: number, to: number) =>
  partShots(list, part).filter((s) => s.end > from + 1e-6 && s.start < to - 1e-6).map((s) => s.id);

/**
 * Notes about what is said. Claude rewrites the lines they point at; only those lines are said again (in the
 * project's voice) and cut into the existing audio inside the silences, on whole frames; the cuts of the shots
 * they touch move with the voice. A part whose new timing breaks the editing rules is left as it was, and its
 * notes are skipped with the reason.
 */
export async function scriptStage(args: { project: ReviseProject; list: ShotList; notes: ReviseNote[]; client: ModelClient; deps: ReviseDeps }): Promise<StageResult> {
  const { project, notes, client, deps } = args;
  const result: StageResult = { list: args.list, items: [], applied: [], skipped: [], respoken: [] };
  if (notes.length === 0) return result;
  const skipAll = (reason: string, which = notes) => result.skipped.push(...which.map((n) => ({ note_id: n.id, reason })));

  if (!deps.voice) {
    skipAll("Changing what is said needs the voice step, which is not available right now.");
    return result;
  }
  const { groups, skipped } = groupByTarget(project, args.list, notes);
  result.skipped.push(...skipped);
  if (groups.size === 0) return result;

  let edits: ScriptEdits;
  try {
    ({ value: edits } = await generateJson({
      client,
      model: SONNET_MODEL,
      system: [cachedBlock(SCRIPT_RULES), ...styleGuideBlocks(project.styleSlug, project.pack.guideMd), { type: "text", text: SCRIPT_BRIEF }],
      prompt: scriptPrompt(project, args.list, groups),
      schema: ScriptEditsSchema,
      toolName: "submit_script_edits",
      toolDescription: "Submit the new wording for each target, and the notes that cannot be done.",
      maxTokens: 3000,
      check: (v) => checkScriptEdits(project, groups, v),
    }));
  } catch (e) {
    if (!(e instanceof GenerationError)) throw e;
    skipAll("We could not find new wording that fits this line. Try writing the words you want.", [...groups.values()].flatMap((g) => g.notes));
    return result;
  }
  result.skipped.push(...edits.skipped);

  const lineEdits = edits.edits.map((e): { edit: LineEdit; target: ScriptTarget; old: string } => {
    const g = groups.get(e.target)!;
    const base = { text: e.text.trim(), ...(e.delivery ? { delivery: e.delivery } : {}), noteIds: e.note_ids };
    return g.target.kind === "line"
      ? { edit: { part: "body", line: g.target.index, ...base }, target: g.target, old: oldText(project, g.target) }
      : { edit: { part: hookPartOf(g.target.letter), ...base }, target: g.target, old: oldText(project, g.target) };
  });
  if (lineEdits.length === 0) return result;

  await deps.onProgress?.(lineEdits.length === 1 ? "Saying the new line" : `Saying ${lineEdits.length} new lines`);
  const spoken = await deps.voice.respeak(lineEdits.map((l) => l.edit));
  for (const f of spoken.failed) skipAll(f.reason, notes.filter((n) => f.edit.noteIds.includes(n.id)));
  const failed = new Set(spoken.failed.map((f) => f.edit));
  const done = lineEdits.filter((l) => !failed.has(l.edit));

  // Retime part by part. Each part is all or nothing: if the new voice makes the shots break a rule, the part stays as it was.
  const baseline = problemsOf(args.list, project.pack);
  let list = args.list;
  for (const part of spoken.parts) {
    const next = applyRespoken(list, part);
    const problems = newProblems(baseline, problemsOf(next, project.pack));
    const mine = done.filter((d) => d.edit.part === part.part);
    if (problems.length) {
      skipAll("The new wording is too long or too short for the scenes it plays over. Try words of about the same length.", notes.filter((n) => mine.some((m) => m.edit.noteIds.includes(n.id))));
      continue;
    }
    list = next;
    result.respoken.push(part.part);
    // The regions come back in line order, one per edit, so each edit knows which stretch it replaced.
    const ordered = [...mine].sort((a, b) => (a.edit.part === "body" && b.edit.part === "body" ? a.edit.line - b.edit.line : 0));
    ordered.forEach((m, i) => {
      result.applied.push(...m.edit.noteIds);
      result.items.push(itemFor(m, part.part, ordered.length === part.regions.length ? [part.regions[i]!] : part.regions, list));
    });
  }
  result.list = list;
  return result;
}

function itemFor(m: { edit: LineEdit; target: ScriptTarget; old: string }, part: Part, regions: { newFrom: number; newTo: number }[], list: ShotList): ChangeItem {
  const label = m.target.kind === "line" ? `Line ${m.target.index + 1}` : `Hook ${m.target.letter}`;
  const same = m.edit.text.trim().toLowerCase() === m.old.trim().toLowerCase();
  const how = m.edit.delivery ? `, said ${m.edit.delivery}` : "";
  const text = same ? `${label} said again${how}.` : `${label} now says "${m.edit.text}"${how}.`;
  // The shots the new voice touches: those overlapping the new stretch (a hook: all of its shots).
  const spans = part === "body" ? regions.map((r) => ({ from: r.newFrom / list.fps, to: r.newTo / list.fps })) : [{ from: 0, to: Number.POSITIVE_INFINITY }];
  const ids = [...new Set(spans.flatMap((r) => shotIdsIn(list, part, r.from, r.to)))];
  return { kind: "script", text: text.slice(0, 400), shot_ids: ids, note_ids: m.edit.noteIds };
}
