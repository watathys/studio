import { CAPTION_DEFAULTS, CAPTION_LIMITS, MIX, type ChangeItem, type ShotList } from "@lore/shared";
import { z } from "zod";
import { SONNET_MODEL, type ModelClient } from "../clients/anthropic";
import { GenerationError, generateJson } from "../generate-json";
import type { ReviseNote, StageResult } from "./types";

const SFX_RANGE = { min: -30, max: -2 } as const;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round = (v: number, places = 3) => Math.round(v * 10 ** places) / 10 ** places;

const GlobalSchema = z.object({
  /** Louder (+) or quieter (-) music, in dB. */
  music_db: z.number().min(-12).max(12).optional(),
  /** Louder (+) or quieter (-) sound effects, in dB. */
  sfx_db: z.number().min(-12).max(12).optional(),
  captions: z
    .object({
      /** Bigger (+) or smaller (-), in percent of the current size. */
      size_percent: z.number().min(-40).max(60).optional(),
      /** Lower (+) or higher (-) on screen, as a fraction of the screen height (0.1 = a tenth of the way). */
      move_down: z.number().min(-0.3).max(0.3).optional(),
    })
    .optional(),
  /** What the music or the effects should be instead, when a note wants other ones. The sound is then chosen again. */
  new_sound: z.string().trim().min(3).max(300).optional(),
  /** The notes this answers. */
  note_ids: z.array(z.string().min(1)),
  skipped: z.array(z.object({ note_id: z.string().min(1), reason: z.string().trim().min(1).max(300) })).default([]),
});
type Global = z.infer<typeof GlobalSchema>;

const GLOBAL_BRIEF = `# Changing the mix and the captions from the user's notes
The user left notes about the whole video, not one shot. You can change five things. The first four are relative changes from where they are now:
- music_db: the music louder (+) or quieter (-), in dB. "Music too loud" is about -3 to -5; "a bit loud" -2. The music already sits ${-MIX.musicLuMax}-${-MIX.musicLuMin} LU under the voice, so small moves are enough.
- sfx_db: the sound effects louder or quieter, in dB, the same way.
- captions.size_percent: the caption text bigger (+) or smaller (-), as a percent ("too small" +20, "huge" -25).
- captions.move_down: the captions lower (+) or higher (-) on the screen, as a fraction of its height ("cover her face" -0.1, "too close to the bottom" -0.06).
- new_sound: only when a note wants OTHER music or OTHER effects (not louder or quieter): say what they should be, in one or two plain sentences that keep the user's own words ("Calmer music, piano if possible", "No whoosh when the door opens"). All the music and effects are then chosen again to fit it.
Captions always show the voice's exact words; you cannot turn them off, change their text or their timing. A note you cannot do (voice level, a different font, "turn captions off") goes in "skipped" with a short reason.
Return one change that answers all the notes you can do, list their ids in "note_ids", and every other note in "skipped". Every note appears exactly once.`;

/** Applies a global edit: the music and sfx gains, and the caption size and position, inside their limits. */
export function applyGlobal(list: ShotList, v: Global): { list: ShotList; items: ChangeItem[] } {
  let next = list;
  const words: string[] = [];
  const dir = (db: number, up: string, down: string) => `${Math.abs(round(db, 1))} dB ${db > 0 ? up : down}`;

  if (v.music_db) {
    const gainDb = round(clamp(list.music.gainDb + v.music_db, MIX.musicLuFloor, MIX.musicLuCeil), 1);
    if (gainDb !== list.music.gainDb) {
      next = { ...next, music: { ...next.music, gainDb } };
      words.push(`Music ${dir(gainDb - list.music.gainDb, "louder", "quieter")}`);
    }
  }
  if (v.sfx_db && list.sfx.length) {
    const sfx = list.sfx.map((e) => ({ ...e, gainDb: round(clamp(e.gainDb + v.sfx_db!, SFX_RANGE.min, SFX_RANGE.max), 1) }));
    if (sfx.some((e, i) => e.gainDb !== list.sfx[i]!.gainDb)) {
      next = { ...next, sfx };
      words.push(`Sound effects ${dir(v.sfx_db, "louder", "quieter")}`);
    }
  }
  const cap = v.captions;
  if (cap && (cap.size_percent || cap.move_down)) {
    const current = { size: list.captionStyle?.size ?? CAPTION_DEFAULTS.size, y: list.captionStyle?.y ?? CAPTION_DEFAULTS.y };
    const size = cap.size_percent ? round(clamp(current.size * (1 + cap.size_percent / 100), CAPTION_LIMITS.size.min, CAPTION_LIMITS.size.max), 4) : current.size;
    const y = cap.move_down ? round(clamp(current.y + cap.move_down, CAPTION_LIMITS.y.min, CAPTION_LIMITS.y.max), 3) : current.y;
    if (size !== current.size || y !== current.y) {
      next = { ...next, captionStyle: { ...(list.captionStyle ?? {}), ...(size !== current.size ? { size } : {}), ...(y !== current.y ? { y } : {}) } };
      if (size !== current.size) words.push(`Captions ${Math.abs(Math.round((size / current.size - 1) * 100))}% ${size > current.size ? "bigger" : "smaller"}`);
      if (y !== current.y) words.push(`Captions moved ${y > current.y ? "down" : "up"}`);
    }
  }
  if (v.new_sound) words.push(`New sound: ${v.new_sound.replace(/\.$/, "")}`);
  const items: ChangeItem[] = words.map((text) => ({ kind: "global", text: `${text}.`, shot_ids: [], note_ids: v.note_ids }));
  return { list: next, items };
}

/** Notes about the whole video: the mix and the captions. Claude says how much; the numbers stay inside their limits. */
export async function globalStage(args: { list: ShotList; notes: ReviseNote[]; client: ModelClient }): Promise<StageResult> {
  const { list, notes, client } = args;
  const result: StageResult = { list, items: [], applied: [], skipped: [], respoken: [] };
  if (notes.length === 0) return result;

  const known = new Set(notes.map((n) => n.id));
  const state = `Now: music ${list.music.gainDb} LU under the voice; ${list.sfx.length} sound effects (${list.sfx.length ? `${list.sfx[0]!.gainDb} dB` : "none"}); captions size ${list.captionStyle?.size ?? CAPTION_DEFAULTS.size}, position ${list.captionStyle?.y ?? CAPTION_DEFAULTS.y} of the screen height.`;
  let applied: ReturnType<typeof applyGlobal> | undefined;
  let value: Global;
  try {
    ({ value } = await generateJson({
      client,
      model: SONNET_MODEL,
      system: [{ type: "text", text: GLOBAL_BRIEF }],
      prompt: [state, "", `Notes (${notes.length}):`, ...notes.map((n) => `- ${n.id}: "${n.text}"`), "", "Change the mix and the captions."].join("\n"),
      schema: GlobalSchema,
      toolName: "submit_global_changes",
      toolDescription: "Submit the mix and caption changes, and the notes that cannot be done.",
      maxTokens: 1500,
      check: (v) => {
        const problems: string[] = [];
        const count = new Map<string, number>();
        for (const id of [...v.note_ids, ...v.skipped.map((s) => s.note_id)]) {
          if (!known.has(id)) problems.push(`There is no note "${id}". Note ids: ${[...known].join(", ")}.`);
          count.set(id, (count.get(id) ?? 0) + 1);
        }
        for (const id of known) {
          const c = count.get(id) ?? 0;
          if (c === 0) problems.push(`Note ${id} is not handled: put it in "note_ids" or in "skipped".`);
          else if (c > 1) problems.push(`Note ${id} appears ${c} times; it belongs in one place.`);
        }
        applied = applyGlobal(list, v);
        if (v.note_ids.length > 0 && applied.items.length === 0) problems.push("That would change nothing (the values are already at their limit, or you gave no change). Give a change that moves, or skip the notes.");
        return problems;
      },
    }));
  } catch (e) {
    if (!(e instanceof GenerationError)) throw e;
    result.skipped.push(...notes.map((n) => ({ note_id: n.id, reason: "We could not turn this into a change to the sound or the captions. Try saying it another way." })));
    return result;
  }
  result.skipped.push(...value.skipped);
  if (applied && applied.items.length) {
    result.list = applied.list;
    result.items = applied.items;
    result.applied = value.note_ids;
    if (value.new_sound) result.soundRequest = value.new_sound;
  }
  return result;
}
