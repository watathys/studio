import { type ChangeItem, type Part, type ShotList } from "@lore/shared";
import { z } from "zod";
import { SONNET_MODEL, type ModelClient } from "../clients/anthropic";
import { GenerationError, generateJson } from "../generate-json";
import { SNAP_LEAD_FRAMES } from "../planner/normalize";
import { describeNote, newProblems, partShots, partWords, problemsOf, shotDigest, shotOf } from "./context";
import type { ReviseNote, ReviseProject, StageResult } from "./types";

const ms = (n: number) => Math.round(n * 1000) / 1000;
/** A cut is at most this far from the word it belongs to (the same slack the planner's snapping uses). */
const NEAR_WORD_S = 0.5;
const MIN_SHOT_S = 0.25;

const TimingSchema = z.object({
  moves: z
    .array(
      z.object({
        shot_id: z.string().min(1),
        /** `start`: the cut into this shot. `end`: the cut out of it, into the next shot. */
        edge: z.enum(["start", "end"]),
        /** How many spoken words later (+) or earlier (-) the cut lands. */
        words: z.number().int().min(-8).max(8).refine((n) => n !== 0, "words must not be 0"),
        note_ids: z.array(z.string().min(1)).min(1),
      }),
    )
    .max(20),
  skipped: z.array(z.object({ note_id: z.string().min(1), reason: z.string().trim().min(1).max(300) })).default([]),
});
type Timing = z.infer<typeof TimingSchema>;

const TIMING_BRIEF = `# Moving cuts from the user's notes
The user left notes about WHEN the picture cuts: a cut that is too early or too late, a shot that goes by too fast, a shot to stay on longer. You can only move a cut to another word: cuts always land just before a spoken word, and the voice does not change.

A move says: the cut into a shot ("start") or out of it ("end", into the next shot) lands N words later (positive) or earlier (negative). Moving the cut out of shot A later makes A longer and the next shot shorter.
- "Stay on this longer" = move the cut at its END later (the next shot gets shorter). "It goes by too fast" = the same.
- "Cut sooner" / "cut to X earlier" = move the cut into X earlier.
- A shot keeps at least half a second (the body) and never holds longer than 4 s. Keep that in mind when choosing how many words.
- A note that cannot be done by moving a cut (it wants the voice slower, or a new shot) goes in "skipped" with a short reason.
Every note id appears exactly once: in one move, or in "skipped".`;

/** Moves one cut by whole words. Returns the new list, or a sentence saying why not. */
export function moveCut(list: ShotList, shotId: string, edge: "start" | "end", words: number): { list: ShotList; shots: [string, string] } | { problem: string } {
  const shot = shotOf(list, shotId);
  if (!shot) return { problem: `There is no shot "${shotId}".` };
  const own = partShots(list, shot.part);
  const i = own.findIndex((s) => s.id === shotId);
  const laterIndex = edge === "start" ? i : i + 1;
  if (laterIndex <= 0) return { problem: `Shot ${shotId} is the first of ${shot.part}: its start is not a cut.` };
  const earlier = own[laterIndex - 1]!;
  const later = own[laterIndex];
  if (!later) return { problem: `Shot ${shotId} is the last of ${shot.part}: its end is not a cut.` };

  const spoken = partWords(list, shot.part);
  const lead = SNAP_LEAD_FRAMES / list.fps;
  let anchor = -1;
  spoken.forEach((w, k) => {
    if (anchor < 0 || Math.abs(w.s - (later.start + lead)) < Math.abs(spoken[anchor]!.s - (later.start + lead))) anchor = k;
  });
  if (anchor < 0 || Math.abs(spoken[anchor]!.s - (later.start + lead)) > NEAR_WORD_S) return { problem: `The cut at ${later.start.toFixed(2)} s is not at a word, so it cannot be moved by words.` };
  const target = spoken[anchor + words];
  if (!target) return { problem: `Moving the cut into ${later.id} by ${words} words runs off the ${shot.part} (it has ${spoken.length} words).` };

  const at = ms(Math.max(0, target.s - lead));
  if (at < earlier.start + MIN_SHOT_S || at > later.end - MIN_SHOT_S) {
    return { problem: `Moving the cut between ${earlier.id} and ${later.id} to ${at.toFixed(2)} s would leave a shot shorter than ${MIN_SHOT_S} s. Use fewer words.` };
  }
  return {
    list: { ...list, shots: list.shots.map((s) => (s.id === earlier.id ? { ...s, end: at } : s.id === later.id ? { ...s, start: at } : s)) },
    shots: [earlier.id, later.id],
  };
}

/** Applies the moves in order, each to the result of the one before. Problems are sentences for the model. */
export function applyMoves(project: ReviseProject, list: ShotList, notes: ReviseNote[], v: Timing): { list: ShotList; items: ChangeItem[]; problems: string[] } {
  const problems: string[] = [];
  const items: ChangeItem[] = [];
  const count = new Map<string, number>();
  const bump = (id: string) => count.set(id, (count.get(id) ?? 0) + 1);
  const known = new Set(notes.map((n) => n.id));
  for (const s of v.skipped) {
    if (!known.has(s.note_id)) problems.push(`There is no note "${s.note_id}". Note ids: ${[...known].join(", ")}.`);
    bump(s.note_id);
  }
  let next = list;
  for (const m of v.moves) {
    for (const id of m.note_ids) {
      if (!known.has(id)) problems.push(`There is no note "${id}". Note ids: ${[...known].join(", ")}.`);
      bump(id);
    }
    const moved = moveCut(next, m.shot_id, m.edge, m.words);
    if ("problem" in moved) {
      problems.push(moved.problem);
      continue;
    }
    next = moved.list;
    const n = Math.abs(m.words);
    const cut = m.edge === "start" ? `The cut into shot ${m.shot_id}` : `The cut out of shot ${m.shot_id}`;
    items.push({ kind: "timing", text: `${cut} now comes ${n} word${n === 1 ? "" : "s"} ${m.words > 0 ? "later" : "earlier"}.`, shot_ids: moved.shots, note_ids: m.note_ids });
  }
  for (const n of notes) {
    const c = count.get(n.id) ?? 0;
    if (c === 0) problems.push(`Note ${n.id} is not handled: put it in a move or in "skipped".`);
    else if (c > 1) problems.push(`Note ${n.id} appears ${c} times; it belongs in one place.`);
  }
  if (!problems.length && items.length) problems.push(...newProblems(problemsOf(list, project.pack), problemsOf(next, project.pack)));
  return { list: next, items, problems };
}

/** Notes about when the picture cuts. Claude picks the cuts to move and by how many words; the voice is not touched. */
export async function timingStage(args: { project: ReviseProject; list: ShotList; notes: ReviseNote[]; client: ModelClient }): Promise<StageResult> {
  const { project, list, notes, client } = args;
  const result: StageResult = { list, items: [], applied: [], skipped: [], respoken: [] };
  if (notes.length === 0) return result;

  const parts = new Set<Part>(notes.flatMap((n) => shotOf(list, n.shotId)?.part ?? []));
  const digest = shotDigest(list)
    .filter((s) => parts.has(s.part))
    .map((s) => ({ id: s.id, part: s.part, start: s.start, end: s.end, says: s.says }));
  const prompt = [`Shots of the parts the notes are in (times in seconds from the start of the part):`, JSON.stringify(digest), "", `Notes (${notes.length}):`, ...notes.map((n) => describeNote(list, n)), "", "Move the cuts."].join("\n");

  let value: Timing;
  let applied: ReturnType<typeof applyMoves> | undefined;
  try {
    ({ value } = await generateJson({
      client,
      model: SONNET_MODEL,
      system: [{ type: "text", text: TIMING_BRIEF }],
      prompt,
      schema: TimingSchema,
      toolName: "submit_cut_moves",
      toolDescription: "Submit the cuts to move, by how many words, and the notes that cannot be done.",
      maxTokens: 3000,
      check: (v) => {
        applied = applyMoves(project, list, notes, v);
        return applied.problems;
      },
    }));
  } catch (e) {
    if (!(e instanceof GenerationError)) throw e;
    result.skipped.push(...notes.map((n) => ({ note_id: n.id, reason: `The cuts could not be moved within the editing rules: ${e.problems[0] ?? "unknown problem"}` })));
    return result;
  }
  result.skipped.push(...value.skipped);
  if (applied && applied.items.length) {
    result.list = applied.list;
    result.items = applied.items;
    result.applied = applied.items.flatMap((i) => i.note_ids);
  }
  return result;
}
