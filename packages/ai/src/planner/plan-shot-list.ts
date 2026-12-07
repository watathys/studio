import { z } from "zod";
import { ShotSchema, type ShotList } from "@lore/shared";
import { createAnthropicClient, OPUS_MODEL } from "../clients/anthropic";
import { generateJson } from "../generate-json";
import { buildAndCheck } from "./check";
import { critiqueRound } from "./critique";
import { planPrompt, systemBlocks } from "./prompt";
import type { PlanOptions, PlanProject, PlanResult, PlanVersion } from "./types";

const SubmissionSchema = z.object({ shots: z.array(ShotSchema).min(1) });

export const MAX_ROUNDS = 2;
const FIRST_NOTE = "First plan, checked against the editing rules.";

/**
 * Plans the whole short: every hook and the body, as a ShotList. Claude Opus writes the shots; the system adds
 * captions (the voice's exact words), the real hook lengths and the placeholder music. The result must pass
 * `validateShotList`; problems go back to the model (max 2 retries).
 *
 * Then the self-review: stills of every shot are rendered (`opts.renderStills`, the worker's 'stills' job), a
 * contact sheet and reference frames go to Claude, which names the 3 weakest shots and a JSON patch for each.
 * Patches are applied and re-checked, at most 2 rounds. Every version is saved with `opts.saveVersion`.
 */
export async function planShotList(project: PlanProject, opts: PlanOptions = {}): Promise<PlanResult> {
  const client = opts.client ?? createAnthropicClient();
  const maxRounds = opts.maxRounds ?? MAX_ROUNDS;
  const versions: PlanVersion[] = [];
  const save = async (list: ShotList, note: string) => {
    const version = opts.saveVersion ? await opts.saveVersion(list, note) : versions.length + 1;
    versions.push({ version, list, note });
    return version;
  };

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
  let version = await save(list, FIRST_NOTE);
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

  const last = versions[versions.length - 1]!;
  return { list: last.list, version: last.version, note: last.note, versions, critiqued };
}
