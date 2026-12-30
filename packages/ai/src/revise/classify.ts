import { NoteClassSchema, type NoteClass, type ShotList } from "@lore/shared";
import { z } from "zod";
import { SONNET_MODEL, type ModelClient } from "../clients/anthropic";
import { generateJson } from "../generate-json";
import { shotOf, partWords, noteTime } from "./context";
import type { Classified, ReviseNote } from "./types";

const ClassificationSchema = z.object({
  notes: z.array(z.object({ note_id: z.string().min(1), class: NoteClassSchema, why: z.string().trim().min(1).max(200) })).min(1).max(200),
});

export const CLASSIFY_BRIEF = `# Sorting review notes
The user watched a draft of a short animated video and left notes. Put each note in exactly one class:

- shot: change what is on screen in a shot: who or what is there, their face or pose, the set, the light, the crowd, props, the camera's framing or move, on-screen text. ("Make her look worried", "the sign is too small", "wrong shop", "closer on the stamp".)
- script: change the words that are spoken, or how the voice says them: different wording, a fact, a name, a number, the tone of delivery of a line ("say this more excitedly"). A note on how fast the voice talks or where it pauses is script too.
- timing: change WHEN the picture cuts: cut earlier or later, stay longer on something, a shot that goes by too fast. It moves a cut; it does not change the picture or the words.
- global: something about the whole video, not one shot: the music or sound effects are too loud, too quiet or simply wrong ("different music", "that sound is annoying"), the captions are too small, too big or sit in the wrong place.

If a note could be two classes, pick the one that is the real complaint. Return one entry per note id, each once, with a short reason.`;

/** What the classifier is told about a note: the note, where it is, and the words being said there. */
export function classifyPrompt(list: ShotList, notes: ReviseNote[]): string {
  const lines = notes.map((n) => {
    const shot = shotOf(list, n.shotId);
    if (!shot) return `- ${n.id}: (shot ${n.shotId}) "${n.text}"`;
    const t = noteTime(list, n, shot);
    const near = partWords(list, shot.part).filter((w) => w.s <= t + 0.5 && w.e >= t - 1.0).map((w) => w.w).join(" ");
    return `- ${n.id}: shot ${shot.id} (${shot.part}, ${shot.start.toFixed(1)}-${shot.end.toFixed(1)} s), ${n.kind === "pin" ? `pin${n.object ? ` on "${n.object}"` : ""}` : "whole shot"}, words around it: "${near}": "${n.text}"`;
  });
  return `Notes (${notes.length}):\n${lines.join("\n")}\n\nClassify each one.`;
}

/**
 * Sorts every note into shot, script, timing or global (Claude Sonnet). A "Remake this shot" note is always a shot
 * note, so it is not sent. A note the model leaves out, or gives twice, is sent back for fixing (max 2 retries).
 */
export async function classifyNotes(list: ShotList, notes: ReviseNote[], client: ModelClient): Promise<Classified> {
  const out: Classified = new Map();
  const toAsk: ReviseNote[] = [];
  for (const n of notes) (n.kind === "shot" ? out.set(n.id, "shot") : toAsk.push(n));
  if (toAsk.length === 0) return out;

  const ids = new Set(toAsk.map((n) => n.id));
  const { value } = await generateJson({
    client,
    model: SONNET_MODEL,
    system: [{ type: "text", text: CLASSIFY_BRIEF }],
    prompt: classifyPrompt(list, toAsk),
    schema: ClassificationSchema,
    toolName: "submit_classes",
    toolDescription: "Submit the class of every note.",
    maxTokens: 3000,
    check: (v) => {
      const problems: string[] = [];
      const seen = new Map<string, number>();
      for (const c of v.notes) {
        if (!ids.has(c.note_id)) problems.push(`There is no note "${c.note_id}". Note ids: ${[...ids].join(", ")}.`);
        seen.set(c.note_id, (seen.get(c.note_id) ?? 0) + 1);
      }
      for (const id of ids) {
        const n = seen.get(id) ?? 0;
        if (n === 0) problems.push(`Note ${id} has no class.`);
        else if (n > 1) problems.push(`Note ${id} is listed ${n} times; give it one class.`);
      }
      return problems;
    },
  });
  for (const c of value.notes) out.set(c.note_id, c.class satisfies NoteClass);
  return out;
}
