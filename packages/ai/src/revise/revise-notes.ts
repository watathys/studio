import { createAnthropicClient } from "../clients/anthropic";
import type { ImageInput } from "../planner/types";
import { reviseAd } from "../spec-ad/revise-ad";
import { classifyNotes } from "./classify";
import { globalStage } from "./global-stage";
import { MAX_STILLS, shotStage } from "./revise-shot-list";
import { scriptStage } from "./script-stage";
import { timingStage } from "./timing-stage";
import type { ReviseDeps, ReviseNote, ReviseProject, ReviseResult, StageResult } from "./types";

/** The frames the notes were written on. A frame that cannot be made is left out: the text still says where it was. */
async function stillsFor(notes: ReviseNote[], stillAt: ReviseDeps["stillAt"]): Promise<Map<string, ImageInput>> {
  if (!stillAt) return new Map();
  const pins = notes.filter((n) => n.kind === "pin").slice(0, MAX_STILLS);
  const made = await Promise.all(pins.map(async (n) => [n.id, await stillAt(n).catch(() => null)] as const));
  return new Map(made.flatMap(([id, image]) => (image ? [[id, image] as const] : [])));
}

const summaryOf = (stages: StageResult[], fromShots: string): string => {
  const items = stages.flatMap((s) => s.items);
  if (items.length === 0) return "Nothing was changed.";
  if (fromShots && items.every((i) => i.kind === "shot")) return fromShots;
  return items.map((i) => i.text).join(" ").slice(0, 400);
};

/**
 * Works the user's notes into the version they were written on. Each note is sorted into words, timing, picture or
 * sound, and those are done in that order: new words move the cuts, and moved cuts come before new pictures.
 * Whatever cannot be done is skipped with a reason; the rest still goes through. Nothing is stored.
 */
export async function reviseNotes(project: ReviseProject, notes: ReviseNote[], deps: ReviseDeps = {}): Promise<ReviseResult> {
  if (notes.length === 0) return { list: null, applied: [], skipped: [], items: [], summary: "No notes.", respoken: [], soundRequest: null };
  const client = deps.client ?? createAnthropicClient();
  if (project.list.ad) {
    if (!deps.adTools) throw new Error("a spec ad cannot be revised here: adTools is missing");
    return reviseAd(project.list, notes, deps.adTools, client);
  }
  const classes = await classifyNotes(project.list, notes, client);
  const of = (kind: string) => notes.filter((n) => classes.get(n.id) === kind);

  const script = await scriptStage({ project, list: project.list, notes: of("script"), client, deps });
  const timing = await timingStage({ project, list: script.list, notes: of("timing"), client });
  const pictures = of("shot");
  if (pictures.length) await deps.onProgress?.("Changing the pictures");
  const shots = await shotStage({ project, list: timing.list, notes: pictures, client, stills: await stillsFor(pictures, deps.stillAt) });
  const global = await globalStage({ list: shots.list, notes: of("global"), client });

  const stages = [script, timing, shots, global];
  const applied = stages.flatMap((s) => s.applied);
  return {
    list: applied.length ? global.list : null,
    applied,
    skipped: stages.flatMap((s) => s.skipped),
    items: stages.flatMap((s) => s.items),
    summary: summaryOf(stages, shots.summary),
    respoken: script.respoken,
    soundRequest: global.soundRequest ?? null,
  };
}
