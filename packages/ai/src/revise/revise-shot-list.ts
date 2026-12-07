import { ShotListSchema, validateShotList, type Shot, type ShotList } from "@lore/shared";
import { z } from "zod";
import { createAnthropicClient, type ModelClient } from "../clients/anthropic";
import { generateJson } from "../generate-json";
import { shotDigest } from "../planner/critique";
import { applyShotPatch, PatchOpSchema } from "../planner/patch";
import { systemBlocks } from "../planner/prompt";
import type { ReviseNote, ReviseProject, ReviseResult } from "./types";

export const RevisionSchema = z.object({
  /** One plain sentence for the user: what changed. */
  summary: z.string().trim().min(1).max(300),
  /** One entry per shot that changes, with every note it answers. */
  changes: z
    .array(
      z.object({
        shot_id: z.string().min(1),
        note_ids: z.array(z.string().min(1)).min(1),
        patch: z.array(PatchOpSchema).min(1).max(10),
      }),
    )
    .max(40),
  /** Notes that cannot be done with this style's catalog, and why. */
  skipped: z.array(z.object({ note_id: z.string().min(1), reason: z.string().trim().min(1).max(300) })).default([]),
});
export type Revision = z.infer<typeof RevisionSchema>;

const REVISE_BRIEF = `# Revising a draft from the user's notes
The user watched the draft and left notes. Each note is about one shot: either a pin on a spot in a frame (it says where, and which character or prop is there) or "Remake this shot" for the whole shot. Turn the notes into small JSON patches.

How to do it:
- Change only what the notes ask for. Leave every other shot exactly as it is.
- A pin on a character or prop is about that one: its face, pose, what it holds or where it stands. A pin on empty space is about the look of the shot there (light, set dressing, crowd, framing).
- "Remake this shot" with nothing else said means: the user did not like this take. Make a different one that still shows what the words in that shot say: change the camera framing and move first, then the cast's poses or where they stand, and the set only if the line allows. Do not just repeat the old shot.
- A shot that several notes name appears once in "changes", with all of its note ids.
- If a note cannot be done with the catalog (it asks for something that does not exist), list it in "skipped" with a short reason in plain words. Never invent ids.

A patch is a list of operations ({"op":"replace"|"add"|"remove","path":"/camera/framing","value":"wide"}) on that one shot. Paths are inside the shot: /set, /light, /crowd, /camera/framing, /camera/move, /camera/intensity, /cast/0/face, /cast/0/pose, /cast/0/holds, /props/-, /text. You cannot change /id, /part, /start or /end. Your patches must not break the rules above (sets, moves and framings must still differ from the neighbours; close shots stay rare).

Every note id appears exactly once: in one change, or in "skipped". Give a one-line summary for the user of what you changed.`;

const where = (x: number, y: number) => {
  const col = x < 0.34 ? "left" : x > 0.66 ? "right" : "centre";
  const row = y < 0.34 ? "top" : y > 0.66 ? "bottom" : "middle";
  return row === "middle" && col === "centre" ? "the middle" : `${row === "middle" ? "" : `${row} `}${col}`.trim();
};

/** How far into its shot a note's frame is, in seconds. */
function secondsIntoShot(list: ShotList, note: ReviseNote): number | null {
  const shot = list.shots.find((s) => s.id === note.shotId);
  if (!shot) return null;
  const offset = shot.part === "body" ? (list.hookLength[note.hook] ?? 0) : 0;
  return Math.max(0, (note.frame - offset) / list.fps - shot.start);
}

/** One line per note, for the model. */
export function describeNote(list: ShotList, note: ReviseNote): string {
  if (note.kind === "shot") return `- ${note.id}: whole shot ${note.shotId}: "${note.text}"`;
  const at = secondsIntoShot(list, note);
  return `- ${note.id}: shot ${note.shotId}${at === null ? "" : `, ${at.toFixed(1)} s in`}, pin at ${where(note.x, note.y)} of the frame${note.object ? `, on "${note.object}"` : ""}: "${note.text}"`;
}

export function revisePrompt(list: ShotList, notes: ReviseNote[]): string {
  return [
    `Shot list (hooks A-E first, then the body), each shot with the words spoken while it is on screen:`,
    JSON.stringify(shotDigest(list)),
    "",
    `Notes (${notes.length}):`,
    ...notes.map((n) => describeNote(list, n)),
    "",
    "Patch the shots these notes are about.",
  ].join("\n");
}

/** Applies a revision to the list and checks the result. Pure. Problems are sentences for the model. */
export function applyRevision(project: ReviseProject, list: ShotList, notes: ReviseNote[], revision: Revision): { list?: ShotList; problems: string[] } {
  const problems: string[] = [];
  const byNote = new Map(notes.map((n) => [n.id, n]));
  const byShot = new Map(list.shots.map((s) => [s.id, s]));
  const handled = new Map<string, number>();
  const count = (id: string) => handled.set(id, (handled.get(id) ?? 0) + 1);

  for (const s of revision.skipped) {
    if (!byNote.has(s.note_id)) problems.push(`There is no note "${s.note_id}". Note ids: ${notes.map((n) => n.id).join(", ")}.`);
    count(s.note_id);
  }

  const replaced = new Map<string, Shot>();
  for (const change of revision.changes) {
    const shot = byShot.get(change.shot_id);
    if (!shot) {
      problems.push(`There is no shot "${change.shot_id}". Shot ids: ${list.shots.map((s) => s.id).join(", ")}.`);
      continue;
    }
    if (replaced.has(change.shot_id)) {
      problems.push(`Shot ${change.shot_id} appears twice; list each shot once, with all its note ids.`);
      continue;
    }
    for (const id of change.note_ids) {
      const note = byNote.get(id);
      if (!note) problems.push(`There is no note "${id}". Note ids: ${notes.map((n) => n.id).join(", ")}.`);
      else if (note.shotId !== change.shot_id) problems.push(`Note ${id} is about shot ${note.shotId}, not ${change.shot_id}.`);
      count(id);
    }
    const result = applyShotPatch(shot, change.patch);
    if ("problems" in result) problems.push(...result.problems);
    else replaced.set(change.shot_id, result.shot);
  }

  for (const n of notes) {
    const times = handled.get(n.id) ?? 0;
    if (times === 0) problems.push(`Note ${n.id} is not handled: put it in a change or in "skipped".`);
    else if (times > 1) problems.push(`Note ${n.id} appears ${times} times; it belongs in one place.`);
  }
  if (problems.length) return { problems };
  if (replaced.size === 0) return { problems: [] };

  const next = ShotListSchema.safeParse({ ...list, shots: list.shots.map((s) => replaced.get(s.id) ?? s) });
  if (!next.success) return { problems: next.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).slice(0, 30) };
  const broken = validateShotList(next.data, project.pack).map((e) => e.message);
  if (broken.length) return { problems: ["The patched shot list breaks the rules:", ...broken.slice(0, 30)] };
  return { list: next.data, problems: [] };
}

/**
 * Turns the user's notes into a new shot list. Claude returns JSON patches (never code); they must pass the same
 * checks as the plan, and problems go back to the model (max 2 retries). Timing, words and captions never change.
 */
export async function reviseShotList(
  project: ReviseProject,
  list: ShotList,
  notes: ReviseNote[],
  opts: { client?: ModelClient } = {},
): Promise<ReviseResult> {
  if (notes.length === 0) return { list: null, applied: [], skipped: [], summary: "No notes." };
  let patched: ShotList | undefined;
  const { value } = await generateJson({
    client: opts.client ?? createAnthropicClient(),
    system: [...systemBlocks(project), { type: "text", text: REVISE_BRIEF }],
    prompt: revisePrompt(list, notes),
    schema: RevisionSchema,
    toolName: "submit_revision",
    toolDescription: "Submit the patches for the shots the notes are about, and the notes that cannot be done.",
    maxTokens: 6000,
    check: (revision) => {
      const result = applyRevision(project, list, notes, revision);
      patched = result.list;
      return result.problems;
    },
  });

  const skipped = value.skipped.map((s) => ({ note_id: s.note_id, reason: s.reason }));
  const applied = value.changes.flatMap((c) => c.note_ids);
  return { list: patched ?? null, applied, skipped, summary: value.summary };
}
