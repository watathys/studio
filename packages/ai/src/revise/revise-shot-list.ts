import { checkWorld, drawsWorlds, mergeWorld, ShotListSchema, type ChangeItem, type Shot, type ShotList } from "@lore/shared";
import { z } from "zod";
import { createAnthropicClient, type ModelClient } from "../clients/anthropic";
import { GenerationError, generateJson } from "../generate-json";
import { imageBlock, RedrawSchema, shotDigest } from "../planner/critique";
import { DRAWING_RULES } from "../planner/design-world";
import { applyShotPatch, PatchOpSchema } from "../planner/patch";
import { systemBlocks } from "../planner/prompt";
import type { ImageInput } from "../planner/types";
import { describeNote, newProblems, problemsOf } from "./context";
import type { ReviseNote, ReviseProject, StageResult } from "./types";

export { describeNote };

/** What a shot revision needs to know about the project. */
export type StyleOf = Pick<ReviseProject, "styleSlug" | "pack">;
/** At most this many frames are shown to the model. */
export const MAX_STILLS = 8;

export const RevisionSchema = z.object({
  /** One plain sentence for the user: what changed. */
  summary: z.string().trim().min(1).max(300),
  /** One entry per shot that changes, with every note it answers. */
  changes: z
    .array(
      z.object({
        shot_id: z.string().min(1),
        note_ids: z.array(z.string().min(1)).min(1),
        /** What is different in this shot now, for the user. */
        what: z.string().trim().min(1).max(200),
        patch: z.array(PatchOpSchema).min(1).max(10),
      }),
    )
    .max(40),
  /** Places, objects or people drawn for these notes: new ones, or an existing one again with the same id. */
  redraw: RedrawSchema.optional(),
  /** Notes that cannot be done with this style's catalog, and why. */
  skipped: z.array(z.object({ note_id: z.string().min(1), reason: z.string().trim().min(1).max(300) })).default([]),
});
export type Revision = z.infer<typeof RevisionSchema>;

const REVISE_BRIEF = `# Revising a draft from the user's notes
The user watched the draft and left notes. Each note is about one shot: either a pin on a spot in a frame (it says where, and which character or prop is there) or "Remake this shot" for the whole shot. Turn the notes into small JSON patches.
Some notes come with the frame the user was looking at; a red box on it marks what they circled. The box is ours, not part of the picture: look at what is inside it.

How to do it:
- Change only what the notes ask for. Leave every other shot exactly as it is.
- A pin or a circle on a character or prop is about that one: its face, pose, what it holds or where it stands. A pin or a circle on empty space is about the look of the shot there (light, set dressing, crowd, framing).
- "Remake this shot" with nothing else said means: the user did not like this take. Make a different one that still shows what the words in that shot say: change the camera framing and move first, then the cast's poses or where they stand, and the set only if the line allows. Do not just repeat the old shot.
- A shot that several notes name appears once in "changes", with all of its note ids.
- If a note cannot be done with the catalog (it asks for something that does not exist), list it in "skipped" with a short reason in plain words. Never invent ids.

A patch is a list of operations ({"op":"replace"|"add"|"remove","path":"/camera/framing","value":"wide"}) on that one shot. Paths are inside the shot: /set, /light, /crowd, /camera/framing, /camera/move, /camera/intensity, /cast/0/face, /cast/0/pose, /cast/0/holds, /props/-, /text. You cannot change /id, /part, /start or /end. Your patches must not break the rules above (sets, moves and framings must still differ from the neighbours; close shots stay rare).

Every note id appears exactly once: in one change, or in "skipped". In "what", say in one plain sentence what is different in that shot now ("She smiles and looks at the cup"): no shot ids, no catalog ids. Give a one-line summary for the user of everything you changed, in the same plain words.`;

const REDRAW_BRIEF = `## New drawings
If a note asks for a place, an object or clothes the catalog does not have, or says a drawing made for this video looks wrong, draw it in "redraw" (complete, with the same id to replace one) and patch the shot to use it. Do not skip such a note.

${DRAWING_RULES}`;

export function revisePrompt(list: ShotList, notes: ReviseNote[]): string {
  return [
    `Shot list (hooks A-E first, then the body), each shot with the words spoken while it is on screen:`,
    JSON.stringify(shotDigest(list)),
    "",
    `Notes (${notes.length}):`,
    ...notes.map((n) => describeNote(list, n)),
    "",
    ...(list.world ? [`Drawings of this video:\n${JSON.stringify(list.world)}`, ""] : []),
    "Patch the shots these notes are about.",
  ].join("\n");
}

/** Applies a revision to the list and checks the result. Pure. Problems are sentences for the model. */
export function applyRevision(project: StyleOf, list: ShotList, notes: ReviseNote[], revision: Revision): { list?: ShotList; problems: string[] } {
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
  if (replaced.size === 0 && !revision.redraw) return { problems: [] };

  if (revision.redraw && !drawsWorlds(project.styleSlug)) return { problems: ['This style cannot draw new things: leave "redraw" out, and skip notes that need it.'] };
  const world = revision.redraw ? mergeWorld(list.world, revision.redraw) : list.world;
  const drawing = revision.redraw && world ? checkWorld(world, project.pack.catalog) : [];
  if (drawing.length) return { problems: ["The new drawings cannot be used:", ...drawing.slice(0, 30)] };

  const next = ShotListSchema.safeParse({ ...list, ...(world ? { world } : {}), shots: list.shots.map((s) => replaced.get(s.id) ?? s) });
  if (!next.success) return { problems: next.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).slice(0, 30) };
  // Only what these patches broke: an older problem is not the model's to fix here.
  const broken = newProblems(problemsOf(list, project.pack), problemsOf(next.data, project.pack));
  if (broken.length) return { problems: ["The patched shot list breaks the rules:", ...broken.slice(0, 30)] };
  return { list: next.data, problems: [] };
}

const NOT_POSSIBLE = "We could not find a way to change this picture that still works with the rest of the video. Try saying it another way.";

/**
 * Notes about what is on screen. Claude returns JSON patches (never code); they must pass the same checks as the plan,
 * and problems go back to the model (max 2 retries). Timing, words and captions never change here. `stills` are the
 * frames the notes were written on, by note id.
 */
export async function shotStage(args: {
  project: StyleOf;
  list: ShotList;
  notes: ReviseNote[];
  client?: ModelClient;
  stills?: ReadonlyMap<string, ImageInput>;
}): Promise<StageResult & { summary: string }> {
  const { project, list, notes, stills } = args;
  const nothing = { list, items: [], applied: [], skipped: [], respoken: [], summary: "" };
  if (notes.length === 0) return nothing;
  const text = revisePrompt(list, notes);
  const seen = notes.flatMap((n) => {
    const image = stills?.get(n.id);
    return image ? [{ type: "text" as const, text: `The frame of note ${n.id}:` }, imageBlock(image)] : [];
  });
  let patched: ShotList | undefined;
  let value: Revision;
  try {
    ({ value } = await generateJson({
      client: args.client ?? createAnthropicClient(),
      system: [...systemBlocks({ ...project, ...(list.pace ? { pace: list.pace } : {}), ...(list.world ? { world: list.world } : {}) }), { type: "text", text: drawsWorlds(project.styleSlug) ? `${REVISE_BRIEF}\n\n${REDRAW_BRIEF}` : REVISE_BRIEF }],
      prompt: seen.length ? [...seen, { type: "text", text }] : text,
      schema: RevisionSchema,
      toolName: "submit_revision",
      toolDescription: "Submit the patches for the shots the notes are about, and the notes that cannot be done.",
      maxTokens: drawsWorlds(project.styleSlug) ? 20_000 : 6000,
      check: (revision) => {
        const result = applyRevision(project, list, notes, revision);
        patched = result.list;
        return result.problems;
      },
    }));
  } catch (e) {
    if (!(e instanceof GenerationError)) throw e;
    return { ...nothing, skipped: notes.map((n) => ({ note_id: n.id, reason: NOT_POSSIBLE })) };
  }

  const skipped = value.skipped.map((s) => ({ note_id: s.note_id, reason: s.reason }));
  if (!patched) return { ...nothing, skipped };
  const items: ChangeItem[] = value.changes.map((c) => ({ kind: "shot", text: c.what, shot_ids: [c.shot_id], note_ids: c.note_ids }));
  return { list: patched, items, applied: value.changes.flatMap((c) => c.note_ids), skipped, respoken: [], summary: value.summary };
}
