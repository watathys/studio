import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import {
  CatalogIdSchema,
  hookLettersOf,
  MIX,
  PACE_RULES,
  paceOfList,
  ShotListSchema,
  hookPart,
  type MusicTrack,
  type Part,
  type SfxAsset,
  type Shot,
  type ShotList,
} from "@lore/shared";
import { cachedBlock, createAnthropicClient, SONNET_MODEL, type ModelClient } from "../clients/anthropic";
import { generateJson } from "../generate-json";
import { inWindow, punchLineWindows, type PunchWindow } from "./punch-lines";
import { SOUND_RULES } from "./rules";

export type SoundProject = {
  title: string;
  format: "story" | "explainer" | "howto" | "brand";
  idea: string;
  sfx: readonly SfxAsset[];
  music: readonly MusicTrack[];
  /** What the user asked for after watching a draft. It comes before the choices the video would get on its own. */
  request?: string;
};

export type PlanSoundOptions = {
  client?: ModelClient;
  /** Makes a sound the library lacks (generateSfx with a cache). Without it, the planner may only use library sounds. */
  generateSfx?: (description: string) => Promise<SfxAsset>;
};

export type PlanSoundResult = {
  list: ShotList;
  /** Sounds made new for this plan. */
  generated: SfxAsset[];
  /** Effects dropped because a new sound could not be made. */
  skipped: string[];
  /** One line for the shot list version's note. */
  note: string;
};

/** Story formats loop, so the music has to as well. */
export const isLoopFormat = (format: SoundProject["format"]) => format === "story";

const MIN_GAP_S = 0.15;

const STING = /\b(sting(er)?|rimshot|rim shot|drum ?roll|trombone|ba-?dum|dun[ -]?dun|boing|riser|cymbal crash|womp|laugh ?track|applause)\b/i;
const CHORD = /\bchords?\b/i;

const asText = (a: Pick<SfxAsset, "name" | "tags">) => `${a.name} ${a.tags.join(" ")}`;
const isSting = (text: string) => STING.test(text);
const isChord = (text: string) => CHORD.test(text) && !isSting(text.replace(CHORD, ""));

const SubmissionSchema = z.object({
  music: z.object({
    trackId: CatalogIdSchema,
    gainDb: z.number().min(MIX.musicLuMin).max(MIX.musicLuMax).optional(),
  }),
  sfx: z
    .array(
      z.object({
        shotId: z.string().min(1),
        /** Seconds from the start of the shot's part. */
        at: z.number().min(0),
        /** A library id. Use this or `generate`. */
        id: CatalogIdSchema.optional(),
        /** A description of a new sound to make. Use this or `id`. */
        generate: z.string().trim().min(3).max(200).optional(),
        /** The on-screen event, in a few words. */
        why: z.string().trim().min(1).max(160),
      }),
    )
    .max(40),
});
type Submission = z.infer<typeof SubmissionSchema>;

const t = (n: number) => n.toFixed(2);

function shotLine(s: Shot): string {
  const cast = s.cast.map((c) => `${c.char}${c.holds ? ` holding ${c.holds}` : ""}${c.action ? ` (${c.action})` : ""}`).join("; ");
  const text = (s.text ?? []).map((x) => `${x.kind} "${x.words}"`).join(", ");
  return [
    `- ${s.id} ${s.part} ${t(s.start)}-${t(s.end)} s: ${s.set}`,
    cast ? `cast: ${cast}` : "",
    s.props?.length ? `props: ${s.props.map((p) => p.id).join(", ")}` : "",
    text ? `on-screen text: ${text}` : "",
    `camera: ${s.camera.move}, ${s.camera.framing}`,
    s.transition && s.transition !== "cut" ? `transition: ${s.transition}` : "",
  ]
    .filter(Boolean)
    .join(" | ");
}

function spokenText(list: ShotList, part: Part): string {
  return list.captions
    .filter((c) => (c.part ?? "body") === part)
    .map((c) => c.w)
    .join(" ");
}

export function soundSystem(project: SoundProject): Anthropic.TextBlockParam[] {
  const sfx = project.sfx.map((a) => `- ${a.id}: ${a.name} [${a.tags.join(", ")}] ${a.duration.toFixed(1)} s`).join("\n");
  const music = project.music
    .map((m) => `- ${m.id}: ${m.mood}, ${m.bpm} bpm, ${m.loopable ? "loopable" : "NOT loopable"}`)
    .join("\n");
  return [
    cachedBlock(SOUND_RULES),
    cachedBlock(`# Sound library\nUse only these ids.\n\n## Sound effects\n${sfx || "(empty: ask for new sounds with \"generate\")"}\n\n## Music beds\n${music}`),
  ];
}

export function soundPrompt(project: SoundProject, list: ShotList, windows: readonly PunchWindow[]): string {
  const parts: Part[] = [...hookLettersOf(list).map(hookPart), "body"];
  const pace = paceOfList(list);
  const calm = pace === "calm";
  const { maxSfx } = PACE_RULES[pace];
  return [
    `Project: ${project.title} (${project.format}${isLoopFormat(project.format) ? ", loops" : ""})`,
    `Idea: ${project.idea}`,
    "",
    "## Punch lines (no stings inside these windows)",
    windows.length
      ? windows.map((w) => `- ${w.part} ${t(w.start)}-${t(w.end)} s: "${w.text}"`).join("\n")
      : "(none found)",
    "",
    "## What is said",
    ...parts.map((p) => `${p}: ${spokenText(list, p)}`),
    "",
    "## Shots (times are seconds from the start of the part)",
    ...list.shots.map(shotLine),
    "",
    ...(calm ? [`This is a peaceful video. At most ${maxSfx.body} effects in the body and ${maxSfx.hook} in each hook, all soft and real (a page, a cup, a lamp). No whooshes, hits, buzzes or success chimes, and calm music.`, ""] : []),
    ...(pace === "steady" ? [`This is an easy-going video. At most ${maxSfx.body} effects in the body and ${maxSfx.hook} in each hook, real sounds of what is on screen, and music that carries it along without pushing.`, ""] : []),
    ...(project.request ? [`The user watched the draft and asked for this: "${project.request}". The music now is "${list.music.trackId}". Follow the request; keep what it does not mention close to how it was.`, ""] : []),
    "Choose the music and the sound effects now.",
  ].join("\n");
}

/** Everything the zod schema cannot say: the ids exist, the times fit, the rules hold. */
export function checkSound(sub: Submission, project: SoundProject, list: ShotList, windows: readonly PunchWindow[], canGenerate: boolean): string[] {
  const problems: string[] = [];
  const { maxSfx } = PACE_RULES[paceOfList(list)];
  const shots = new Map(list.shots.map((s) => [s.id, s]));
  const sfx = new Map(project.sfx.map((a) => [a.id, a]));
  const track = project.music.find((m) => m.id === sub.music.trackId);

  if (!track) problems.push(`music.trackId "${sub.music.trackId}" is not in the library`);
  else if (isLoopFormat(project.format) && !track.loopable) problems.push(`music "${track.id}" is not loopable, and this format loops: pick a loopable track`);

  const perPart = new Map<Part, number>();
  const chordsOn = new Map<PunchWindow, number>();
  sub.sfx.forEach((e, i) => {
    const where = `sfx[${i}] (${e.shotId} at ${e.at})`;
    if (Boolean(e.id) === Boolean(e.generate)) return void problems.push(`${where}: give exactly one of "id" or "generate"`);
    const shot = shots.get(e.shotId);
    if (!shot) return void problems.push(`${where}: no shot called "${e.shotId}"`);
    if (e.at < shot.start - 0.05 || e.at >= shot.end) problems.push(`${where}: "at" must fall inside the shot (${t(shot.start)}-${t(shot.end)} s)`);

    let text: string;
    if (e.id) {
      const asset = sfx.get(e.id);
      if (!asset) return void problems.push(`${where}: sound "${e.id}" is not in the library`);
      text = asText(asset);
    } else {
      if (!canGenerate) return void problems.push(`${where}: new sounds cannot be made right now; pick a library sound or leave it out`);
      text = e.generate!;
    }

    const punch = inWindow(windows, shot.part, e.at);
    if (punch && isSting(text)) problems.push(`${where}: a sting on the punch line "${punch.text}" (no stings; a real on-screen sound or one soft chord only)`);
    if (punch && isChord(text)) chordsOn.set(punch, (chordsOn.get(punch) ?? 0) + 1);
    perPart.set(shot.part, (perPart.get(shot.part) ?? 0) + 1);
  });

  for (const [punch, n] of chordsOn) if (n > 1) problems.push(`${n} chords on the punch line "${punch.text}" (a soft chord at most)`);
  for (const [part, n] of perPart) {
    const max = part === "body" ? maxSfx.body : maxSfx.hook;
    if (n > max) problems.push(`${part} has ${n} effects; at most ${max}. Keep only the ones that matter`);
  }

  // Two effects on top of each other in the same part.
  const timed = sub.sfx.flatMap((e) => (shots.get(e.shotId) ? [{ part: shots.get(e.shotId)!.part, at: e.at, key: e.id ?? e.generate ?? "" }] : []));
  timed.forEach((a, i) =>
    timed.slice(i + 1).forEach((b) => {
      if (a.part === b.part && a.key === b.key && Math.abs(a.at - b.at) < MIN_GAP_S) problems.push(`the same sound twice at ${t(a.at)} s in ${a.part}`);
    }),
  );
  return problems;
}

/**
 * Chooses the sound for a ShotList (Claude Sonnet): SFX ids for on-screen events and one music track by mood.
 * Stings never land on punch lines. Sounds the library lacks are made with `opts.generateSfx` and used by id.
 * The returned list replaces `music` and `sfx`; everything else is untouched. The submission must pass its
 * zod schema and the checks above (max 2 retries, problems fed back).
 */
export async function planSound(list: ShotList, project: SoundProject, opts: PlanSoundOptions = {}): Promise<PlanSoundResult> {
  if (project.music.length === 0) throw new Error("There are no music tracks in the library. Run the sound seed first.");
  const client = opts.client ?? createAnthropicClient();
  const windows = punchLineWindows(list.captions);

  const { value } = await generateJson({
    client,
    model: SONNET_MODEL,
    system: soundSystem(project),
    prompt: soundPrompt(project, list, windows),
    schema: SubmissionSchema,
    toolName: "submit_sound",
    toolDescription: "Submit the music track and the sound effects for the short.",
    maxTokens: 6000,
    check: (sub) => checkSound(sub, project, list, windows, Boolean(opts.generateSfx)),
  });

  // Make the new sounds (one per distinct description). A failure drops that effect, not the whole plan.
  const library = new Map(project.sfx.map((a) => [a.id, a]));
  const made = new Map<string, SfxAsset | null>();
  const skipped: string[] = [];
  for (const e of value.sfx) {
    if (!e.generate || made.has(e.generate)) continue;
    try {
      made.set(e.generate, await opts.generateSfx!(e.generate));
    } catch (error) {
      made.set(e.generate, null);
      skipped.push(`${e.generate}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  const shots = new Map(list.shots.map((s) => [s.id, s]));
  const sfx: ShotList["sfx"] = [];
  for (const e of value.sfx) {
    const asset = e.id ? library.get(e.id) : made.get(e.generate!);
    if (!asset) continue;
    const gainDb = isChord(asText(asset)) ? MIX.chordMaxDb : MIX.sfxDb;
    sfx.push({ id: asset.id, at: Math.round(e.at * 1000) / 1000, gainDb, part: shots.get(e.shotId)!.part });
  }
  sfx.sort((a, b) => (a.part === b.part ? a.at - b.at : String(a.part).localeCompare(String(b.part))));

  const next = ShotListSchema.parse({
    ...list,
    music: { trackId: value.music.trackId, gainDb: value.music.gainDb ?? MIX.musicLuDefault },
    sfx,
  });
  const generated = [...new Set([...made.values()].filter((a): a is SfxAsset => a !== null))];
  const note = `Sound: music "${next.music.trackId}", ${sfx.length} effects${generated.length ? ` (${generated.length} newly generated)` : ""}${skipped.length ? `, ${skipped.length} dropped` : ""}.`;
  return { list: next, generated, skipped, note };
}
