import { findAvoidedWords, type BrandBrief, type HookLetter, type ScriptLine } from "@lore/shared";
import { BrandError } from "./week";
import type { ApproveStore } from "./store";

const MAX_LINES = 80;

export type ApproveDeps = {
  store: ApproveStore;
  /** Starts the voice step for an approved script. */
  startVoice(projectId: string, scriptId: string, voiceId: string): Promise<void>;
  /** The voice to use when neither the brand nor the project chose one. */
  recommendVoice(project: { itemId: string }): Promise<string>;
};

export type Edits = {
  lines?: ScriptLine[];
  hook?: { letter: HookLetter; spoken: string; on_screen: string };
  caption?: string;
  /** This video's style, when it is not the brand's. */
  styleVersionId?: string;
  /** This video's voice, when it is not the recommended one. The caller has already made it usable. */
  voiceId?: string;
};

/** What a person typed that the brand has asked never to say. Checked again here: the approval is the last gate. */
export function avoidedInEdits(brief: BrandBrief, parts: { lines: readonly ScriptLine[]; spoken: string; onScreen: string; caption: string }): string[] {
  const text: [string, string][] = [
    ...parts.lines.map((l, i): [string, string] => [`Line ${i + 1}`, l.line]),
    ["The hook", `${parts.spoken} ${parts.onScreen}`],
    ["The caption", parts.caption],
  ];
  return text.flatMap(([label, t]) => findAvoidedWords(t, brief.words_to_avoid).map((w) => `${label} uses "${w}", which this brand never says.`));
}

/**
 * Approves one video from the queue: saves the founder's edits, stamps the script approved, chooses the hook and the
 * voice, and starts the voice step. Approving twice does nothing the second time.
 */
export async function approveItem(deps: ApproveDeps, input: { itemId: string; edits?: Edits }): Promise<{ alreadyApproved: boolean }> {
  const { store } = deps;
  const loaded = await store.loadItem(input.itemId);
  if (!loaded) throw new BrandError("That video was not found.");
  const { item, brand } = loaded;
  if (item.status === "approved" || item.status === "rendering" || item.status === "scheduled" || item.status === "posted") return { alreadyApproved: true };
  if (item.status !== "in_review" || !item.project_id) throw new BrandError("This video is not waiting for review.");

  const brief = await store.loadApprovedBrief(brand.id);
  if (!brief) throw new BrandError("The Brand Brief is not approved.");
  const script = await store.loadScript(item.project_id);
  if (!script) throw new BrandError("This video has no script yet.");
  if (script.approvedAt) throw new BrandError("This script was already approved elsewhere.");

  const hooks = await store.loadHooks(item.project_id);
  const letter = input.edits?.hook?.letter ?? item.chosen_hook;
  const hook = hooks.find((h) => h.letter === letter);
  if (!hook) throw new BrandError("Pick one of the five hooks.");

  const lines = input.edits?.lines ?? script.lines;
  if (lines.length === 0 || lines.length > MAX_LINES || lines.some((l) => !l.line.trim())) throw new BrandError("Every line needs words, and a script needs at least one line.");
  const spoken = input.edits?.hook?.spoken.trim() || hook.spoken;
  const onScreen = input.edits?.hook ? input.edits.hook.on_screen.trim() : hook.on_screen;
  if (!spoken) throw new BrandError("The hook needs words.");
  const caption = (input.edits?.caption ?? item.caption).trim();
  if (!caption) throw new BrandError("Write a caption.");

  const problems = avoidedInEdits(brief.body, { lines, spoken, onScreen, caption });
  if (problems.length) throw new BrandError(problems.join(" "));

  // Before the voice is recommended: the recommendation looks at the style.
  if (input.edits?.styleVersionId) await store.setProjectStyle(item.project_id, input.edits.styleVersionId);
  if (input.edits?.lines && !(await store.saveLines(script.scriptId, lines))) throw new BrandError("This script was already approved.");
  if (input.edits?.hook) await store.updateHook(item.project_id, hook.letter, { spoken, on_screen: onScreen });
  await store.markHookApproved(item.project_id, hook.letter);

  // The conditional approval is the single door: a double click gets `false` here and stops.
  if (!(await store.approveScript(script.scriptId))) return { alreadyApproved: true };

  const voiceId = input.edits?.voiceId ?? brand.voice_id ?? (await deps.recommendVoice({ itemId: item.id }));
  await store.setProjectVoice(item.project_id, voiceId);
  await store.transition(item.id, "in_review", {
    status: "approved",
    chosen_hook: hook.letter,
    hook_spoken: spoken,
    hook_formula: hook.formula,
    caption,
    note: null,
  });

  try {
    await deps.startVoice(item.project_id, script.scriptId, voiceId);
  } catch (e) {
    await store.transition(item.id, "approved", { status: "failed", note: "Approved, but the voice could not be started. Try again from the queue." });
    throw new BrandError(`Approved, but the voice could not be started: ${e instanceof Error ? e.message : String(e)}`);
  }
  return { alreadyApproved: false };
}
