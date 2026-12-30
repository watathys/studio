import type Anthropic from "@anthropic-ai/sdk";
import { checkWorld, mergeWorld, paceFor, WorldObjectSchema, WorldPersonSchema, WorldPlaceSchema, type Pace, type Shot, type ShotList } from "@lore/shared";
import { z } from "zod";
import { OPUS_MODEL, type ModelClient } from "../clients/anthropic";
import { generateJson } from "../generate-json";
import { buildAndCheck } from "./check";
import { applyShotPatch, PatchOpSchema } from "./patch";
import { DRAWING_RULES } from "./design-world";
import { systemBlocks } from "./prompt";
import type { ImageInput, PlanProject, StillSheet } from "./types";

export const WEAKNESSES = ["flat_light", "empty_frame", "too_busy", "too_tight", "same_as_previous", "weak_hook", "wrong_place", "other"] as const;
const MAX_REFERENCE_FRAMES = 6;
const MIN_REFERENCE_FRAMES = 4;

/** Drawings to replace or add: a place or object that does not read as what it should be. */
export const RedrawSchema = z.object({
  places: z.array(WorldPlaceSchema).max(3).optional(),
  objects: z.array(WorldObjectSchema).max(6).optional(),
  people: z.array(WorldPersonSchema).max(4).optional(),
});

export const CritiqueSchema = z.object({
  /** One plain sentence for the user: what the first plan's main weakness was. */
  summary: z.string().trim().min(1).max(300),
  /** The weakest shots, worst first (3 unless the draft is already good). */
  weakest: z
    .array(
      z.object({
        shot_id: z.string().min(1),
        problem: z.enum(WEAKNESSES),
        why: z.string().trim().min(1).max(240),
        patch: z.array(PatchOpSchema).min(1).max(8),
      }),
    )
    .max(3),
  /** Only for a video with its own world: the drawings to do again, each complete. */
  redraw: RedrawSchema.optional(),
});
export type Critique = z.infer<typeof CritiqueSchema>;

const LOOK_FOR: Readonly<Record<Pace, string>> = {
  lively: "- empty_frame: bare set, nobody in the background, no foreground object",
  calm: "- too_busy: more than one thing to look at, people or props the line is not about, or a picture you cannot read in half a second. Take things out; empty space is wanted in this video",
  steady: "- too_busy: more than the line is about, or a picture you cannot read in half a second\n- empty_frame: nothing in the picture but a standing person",
};

const criticBrief = (pace: Pace): string => `# Self-review
You are now the editor looking at the first draft before anyone else sees it. You are given a contact sheet of half-size stills (one per shot), reference frames showing the target look, and the shot list as JSON with the words spoken in each shot.

Find the 3 weakest shots and fix each with a small JSON patch. Judge what you SEE against the reference frames and the rules above. Look for:
- flat_light: flat, grey or noon-looking light, no warm motivated source
${LOOK_FOR[pace]}
- too_tight: face or hero object cropped, or a close shot where wide or medium reads better
- same_as_previous: same place, angle and size as the shot before it
- weak_hook: a hook shot that does not show the twist, or opens on a slow establishing frame
- wrong_place: the set, the clothes or the held object do not match the words spoken in that shot (scientists in a living room, a student with no books, somebody holding a thing the line never mentions). Check this one for every shot, first
- other: anything else that reads wrong (a pop-in, a character not doing what the line names, a face that grins at bad news)

A patch is a list of operations ({"op":"replace"|"add"|"remove","path":"/camera/framing","value":"wide"}) on that one shot. Paths are inside the shot: /set, /light, /crowd, /camera/framing, /camera/move, /camera/intensity, /cast/0/face, /cast/0/pose, /cast/0/holds, /props/-, /text. You cannot change /id, /part, /start or /end. Use only catalog ids. Your patch must not break the rules above (sets, moves and framings must still differ from the neighbours; close shots stay rare). If the draft is already good, return fewer than 3 or none.

Return a one-line summary for the user: the draft's main weakness and what you changed.`;

const REDRAW_BRIEF = `## The drawings
This video has places, objects and people drawn for it, and you now see them for the first time. Look at each one with the sound off: would a stranger name the place and the object at once? If not (parts floating, in the wrong order, too empty, hidden behind people, colours that melt together), draw it again in "redraw": the whole place or object, complete, with the same id. You may also add one that a line clearly misses, and patch the shot to use it. Redraw only what needs it.

${DRAWING_RULES}`;

/** Picks 4-6 reference frames, spread evenly when there are more. */
export function pickReferenceFrames(images: ImageInput[] | undefined): ImageInput[] {
  if (!images || images.length <= MAX_REFERENCE_FRAMES) return images ?? [];
  const n = Math.max(MIN_REFERENCE_FRAMES, Math.min(MAX_REFERENCE_FRAMES, images.length));
  return Array.from({ length: n }, (_, i) => images[Math.round((i * (images.length - 1)) / (n - 1))]!);
}

const b64 = (data: Uint8Array) => Buffer.from(data).toString("base64");
export const imageBlock = (img: ImageInput): Anthropic.ImageBlockParam => ({
  type: "image",
  source: { type: "base64", media_type: img.mediaType, data: b64(img.data) },
});

/** The shot list the critic reads: each shot with the words spoken while it is on screen. */
export function shotDigest(list: ShotList) {
  const wordsIn = (shot: Shot) =>
    list.captions
      .filter((c) => (c.part ?? "body") === shot.part && c.s >= shot.start - 0.001 && c.s < shot.end - 0.001)
      .map((c) => c.w)
      .join(" ");
  return list.shots.map((s) => ({ ...s, says: wordsIn(s) }));
}

export function critiqueContent(project: PlanProject, list: ShotList, sheets: StillSheet[]): Anthropic.ContentBlockParam[] {
  const refs = pickReferenceFrames(project.referenceImages);
  const content: Anthropic.ContentBlockParam[] = [];
  if (refs.length) {
    content.push({ type: "text", text: `Reference frames: the look this style should have (${refs.length}).` });
    refs.forEach((r) => content.push(imageBlock(r)));
  }
  sheets.forEach((sheet, i) => {
    content.push({
      type: "text",
      text: `Contact sheet ${i + 1} of ${sheets.length}: ${sheet.columns} tiles per row, left to right then top to bottom. Tiles: ${sheet.tiles.map((t) => `${t.shot_id} (${t.part})`).join(", ")}.`,
    });
    content.push(imageBlock(sheet.image));
  });
  content.push({
    type: "text",
    text: `Shot list (the hooks first, then the body):\n${JSON.stringify(shotDigest(list))}\n\nName the 3 weakest shots and patch each.${list.world ? `\n\nThe drawings of this video's own places, objects and people:\n${JSON.stringify(list.world)}` : ""}`,
  });
  return content;
}

export type RoundResult = { list: ShotList; note: string; fixed: string[] } | { note: string; fixed: [] };

/**
 * One self-review round: send the contact sheets, get the weakest shots and patches back, apply them. The
 * patched list must pass the same checks as the plan; if it does not, the problems go back to the model
 * (max 2 retries). A round that still cannot be applied is dropped, never fatal.
 */
export async function critiqueRound(
  asked: PlanProject,
  list: ShotList,
  sheets: StillSheet[],
  client: ModelClient,
  round: number,
): Promise<RoundResult> {
  const project: PlanProject = list.world ? { ...asked, world: list.world } : asked;
  let patched: ShotList | undefined;
  let critique: Critique;
  try {
    ({ value: critique } = await generateJson({
      client,
      model: OPUS_MODEL,
      system: [...systemBlocks(project), { type: "text", text: `${criticBrief(paceFor(project.styleSlug, project.pace))}${list.world ? `\n\n${REDRAW_BRIEF}` : ""}` }],
      prompt: critiqueContent(project, list, sheets),
      schema: CritiqueSchema,
      toolName: "submit_review",
      toolDescription: "Submit the summary and the patches for the weakest shots.",
      maxTokens: list.world ? 20_000 : 6000,
      check: (value) => {
        const result = applyCritique(project, list, value);
        patched = result.list;
        return result.problems;
      },
    }));
  } catch (error) {
    return { note: `Self-review round ${round} could not be applied (${error instanceof Error ? error.message.split("\n")[0] : "error"}); kept the previous draft.`, fixed: [] };
  }

  const redrawn = [...(critique.redraw?.places ?? []), ...(critique.redraw?.objects ?? []), ...(critique.redraw?.people ?? [])].map((d) => d.id);
  if (!patched || (critique.weakest.length === 0 && redrawn.length === 0)) {
    return { note: `Self-review round ${round}: ${critique.summary} Nothing needed fixing.`.slice(0, 1000), fixed: [] };
  }
  const fixed = critique.weakest.map((w) => w.shot_id);
  const again = redrawn.length ? ` Drew again: ${redrawn.join(", ")}.` : "";
  const detail = critique.weakest.map((w) => `${w.shot_id} (${w.problem.replace(/_/g, " ")})`).join(", ");
  return { list: patched, fixed, note: `Self-review round ${round}: ${critique.summary} ${detail ? `Fixed ${detail}.` : ""}${again}`.slice(0, 1000) };
}

/** Applies every patch of a critique to the list and checks the result. Pure. */
export function applyCritique(project: PlanProject, list: ShotList, critique: Critique): { list?: ShotList; problems: string[] } {
  const problems: string[] = [];
  const byId = new Map(list.shots.map((s) => [s.id, s]));
  const seen = new Set<string>();
  const replaced = new Map<string, Shot>();
  for (const w of critique.weakest) {
    const shot = byId.get(w.shot_id);
    if (!shot) {
      problems.push(`There is no shot "${w.shot_id}". Shot ids: ${list.shots.map((s) => s.id).join(", ")}.`);
      continue;
    }
    if (seen.has(w.shot_id)) {
      problems.push(`Shot ${w.shot_id} appears twice; name each weak shot once.`);
      continue;
    }
    seen.add(w.shot_id);
    const result = applyShotPatch(shot, w.patch);
    if ("problems" in result) problems.push(...result.problems);
    else replaced.set(w.shot_id, result.shot);
  }
  if (problems.length) return { problems };
  if (critique.weakest.length === 0 && !critique.redraw) return { problems: [] };

  if (critique.redraw && !list.world) return { problems: ['This video has no drawings of its own: leave "redraw" out.'] };
  const world = critique.redraw ? mergeWorld(list.world, critique.redraw) : list.world;
  const drawing = critique.redraw && world ? checkWorld(world, project.pack.catalog) : [];
  if (drawing.length) return { problems: ["The new drawings cannot be used:", ...drawing.slice(0, 30)] };

  const next = buildAndCheck(list.shots.map((s) => replaced.get(s.id) ?? s), world ? { ...project, world } : project);
  if (next.problems.length) return { problems: ["The patched shot list breaks the rules:", ...next.problems] };
  return { list: next.list, problems: [] };
}
