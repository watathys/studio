import { z } from "zod";
import { drawingKey, PlannedShotSchema, splitWorld, type NewDrawing, type ShotList } from "@lore/shared";
import { createAnthropicClient, OPUS_MODEL } from "../clients/anthropic";
import { generateJson } from "../generate-json";
import { buildAndCheck } from "./check";
import { critiqueRound } from "./critique";
import { castVideo, type Casting } from "./cast-world";
import { designWorld, type WorldDesign } from "./design-world";
import { planPrompt, systemBlocks } from "./prompt";
import type { PlanOptions, PlanProject, PlanResult, PlanVersion } from "./types";

const SubmissionSchema = z.object({ shots: z.array(PlannedShotSchema).min(1) });

export const MAX_ROUNDS = 2;
const FIRST_NOTE = "First plan, checked against the editing rules.";

/**
 * What the library learns from a finished plan: which of its drawings were used, and what is new. Only what is really
 * seen in the video counts. Something the self-review added later was never judged, so it stays with this company.
 */
export function harvest(list: ShotList, casting: Casting, design: WorldDesign): { used: string[]; fresh: NewDrawing[] } {
  if (!list.world) return { used: [], fresh: [] };
  const seen = new Set(list.shots.flatMap((s) => [s.set, ...s.cast.flatMap((c) => [c.char, ...(c.holds ? [c.holds] : [])]), ...(s.props ?? []).map((p) => p.id)]));
  const known = new Map(Object.entries(casting.reused?.names ?? {}).map(([id, name]) => [name, id]));
  const before = new Map((casting.reused ? splitWorld(casting.reused.world) : []).map((d) => [d.item.id, drawingKey(d)]));
  const designed = new Map((design.world ? splitWorld(design.world) : []).map((d) => [d.item.id, d]));
  const [hidden, used, fresh] = [new Set(design.privateIds), [] as string[], [] as NewDrawing[]];
  for (const drawing of splitWorld(list.world)) {
    const { id } = drawing.item;
    if (!seen.has(id)) continue;
    const from = known.get(id);
    if (from && before.get(id) === drawingKey(drawing)) { used.push(from); continue; }
    if (before.get(id) === drawingKey(drawing)) continue; // came along with a reused place
    const parts = [id, ...(drawing.kind === "place" ? drawing.objects.map((o) => o.id) : [])];
    fresh.push({ drawing, private: !!from || parts.some((p) => hidden.has(p) || !designed.has(p)) });
  }
  return { used, fresh };
}

/**
 * First the casting (cast-world.ts): the pace this topic wants, and which earlier drawings it can use again. Then it
 * designs what is missing of the video's own world (design-world.ts): the places, objects and people THIS script needs,
 * drawn as data. Then it plans the whole short: every hook and the body, as a ShotList. Claude Opus writes the shots; the system adds
 * captions (the voice's exact words), the real hook lengths and the placeholder music. The result must pass
 * `validateShotList`; problems go back to the model (max 2 retries).
 *
 * Then the self-review: stills of every shot are rendered (`opts.renderStills`, the worker's 'stills' job), a
 * contact sheet and reference frames go to Claude, which names the 3 weakest shots and a JSON patch for each.
 * Patches are applied and re-checked, at most 2 rounds. Every version is saved with `opts.saveVersion`.
 */
export async function planShotList(asked: PlanProject, opts: PlanOptions = {}): Promise<PlanResult> {
  const client = opts.client ?? createAnthropicClient();
  const maxRounds = opts.maxRounds ?? MAX_ROUNDS;
  const versions: PlanVersion[] = [];
  const save = async (list: ShotList, note: string) => {
    const version = opts.saveVersion ? await opts.saveVersion(list, note) : versions.length + 1;
    versions.push({ version, list, note });
    return version;
  };

  const casting = await castVideo(asked, client, opts.library);
  const design = await designWorld(asked, client, casting);
  const project: PlanProject = { ...asked, ...(casting.pace ? { pace: casting.pace } : {}), ...(casting.camera ? { camera: casting.camera } : {}), ...(design.world ? { world: design.world } : {}) };
  const firstNote = [FIRST_NOTE, ...casting.notes, design.note].filter(Boolean).join(" ").slice(0, 1000);

  let latest: ShotList | undefined;
  await generateJson({
    client,
    model: OPUS_MODEL,
    system: systemBlocks(project),
    prompt: planPrompt(project),
    schema: SubmissionSchema,
    toolName: "submit_shots",
    toolDescription: "Submit the shots of every listed hook (hook_A, hook_B...) and of the body.",
    maxTokens: 16_000,
    check: ({ shots }) => {
      const built = buildAndCheck(shots, project);
      if (built.problems.length === 0) latest = built.list;
      return built.problems;
    },
  });
  if (!latest) throw new Error("planner returned no valid shot list");

  let list = latest;
  let version = await save(list, firstNote);
  let critiqued = false;

  for (let round = 1; round <= maxRounds && opts.renderStills; round++) {
    const sheets = await opts.renderStills(version, list);
    if (!sheets || sheets.length === 0) break;
    critiqued = true;
    const result = await critiqueRound(project, list, sheets, client, round);
    if (!("list" in result)) {
      // Nothing to apply: add what the review found to the latest version's note, and stop (a second look would see the same stills).
      const note = `${versions[versions.length - 1]!.note} ${result.note}`.slice(0, 1000);
      versions[versions.length - 1] = { ...versions[versions.length - 1]!, note };
      await opts.annotate?.(version, note);
      break;
    }
    list = result.list;
    version = await save(list, result.note);
  }

  if (opts.library) {
    const { used, fresh } = harvest(list, casting, design);
    // The video is finished; a library that cannot take it is no reason to fail it.
    await opts.library.keep(used, fresh).catch((error: unknown) => console.error("could not save the drawings:", error));
  }
  const last = versions[versions.length - 1]!;
  return { list: last.list, version: last.version, note: last.note, versions, critiqued };
}
