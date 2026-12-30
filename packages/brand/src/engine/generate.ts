import type { CheckInput, TextChange, VersionCheck } from "@lore/ai";
import { AD_ANGLE_MAX, scriptToText, type Hook, type HookLetter, type ScriptLine } from "@lore/shared";
import { BrandError } from "./errors";
import type { ItemStatus, VideoStore } from "./store";

const MAX_LINES = 80;

export type GenerateDeps = {
  store: VideoStore;
  /** Starts the voice step for an approved script. */
  startVoice(projectId: string, scriptId: string, voiceId: string): Promise<void>;
  /** Starts making an approved spec ad: it has no voice, so it goes straight to the film of the product. */
  startSpecAd(projectId: string): Promise<void>;
  /** The voice to use when neither the brand nor the project chose one. */
  recommendVoice(project: { itemId: string }): Promise<string>;
  /** Checks what a script says about real things and about the client, and repairs what is wrong. */
  check(input: CheckInput): Promise<VersionCheck>;
};

/** What the check changed or found, for the founder to look at before the video is made. */
export type Review = { changes: TextChange[]; warning: string };
export type Generated = { alreadyGenerated: boolean; /** Set when nothing was started yet, because there is something to look at first. */ review?: Review };

export type Edits = {
  lines?: ScriptLine[];
  /** All hooks of another version than the saved one. Its lines and hook come along. */
  hooks?: Hook[];
  hook?: { letter: HookLetter; spoken: string; on_screen: string };
  /** This video's style, when it is not the one it already has. */
  styleVersionId?: string;
  /** This video's voice, when it is not the recommended one. The caller has already made it usable. */
  voiceId?: string;
  /** Every text the founder has already looked at after a check. Those are theirs: not checked or changed again. */
  seen?: string[];
};

type Texts = CheckInput;

/** Runs the check, unless the founder has seen it all already. Null when there is nothing to look at. */
async function reviewOf(deps: GenerateDeps, texts: Texts, seenTexts: readonly string[]): Promise<Review | null> {
  const seen = new Set(seenTexts.map((t) => t.trim()));
  const all = [texts.hook.spoken, texts.hook.on_screen, ...texts.lines.map((l) => l.line)].map((t) => t.trim()).filter(Boolean);
  if (all.every((t) => seen.has(t))) return null;
  const found = await deps.check(texts).catch((e: unknown) => {
    throw new BrandError("The facts could not be checked, so the video was not started. Try again in a minute.", { cause: e });
  });
  const changes = found.changes.filter((c) => !seen.has(c.before.trim()));
  return changes.length > 0 || found.warning ? { changes, warning: found.warning } : null;
}

/** The first step of making a video, and what to call it when it does not start. */
type Start = { what: string; run: () => Promise<void> };

async function adStart({ store, startSpecAd }: GenerateDeps, projectId: string): Promise<Start> {
  await store.setProjectStatus(projectId, "planning");
  return { what: "The ad", run: () => startSpecAd(projectId) };
}

async function voiceStart(deps: GenerateDeps, { itemId, projectId, scriptId, voiceId }: { itemId: string; projectId: string; scriptId: string; voiceId: string | null }): Promise<Start> {
  const voice = voiceId ?? (await deps.recommendVoice({ itemId }));
  await deps.store.setProjectVoice(projectId, voice);
  return { what: "The voice", run: () => deps.startVoice(projectId, scriptId, voice) };
}

/** Past the script: generating again would be a double click. */
const GENERATED: ReadonlySet<ItemStatus> = new Set(["approved", "draft_ready", "rendering", "finished", "scheduled", "posted"]);

/**
 * "Generate video" on a script: checks the facts once, and when something was wrong hands back what it would change and
 * starts nothing. Otherwise saves the founder's edits, stamps the script approved, chooses the hook and the voice,
 * and starts the voice step. Pressing it twice does nothing the second time.
 * For a spec ad the script is what the ad should cover. It has no voice, and goes straight to its designer.
 */
export async function generateVideo(deps: GenerateDeps, input: { itemId: string; edits?: Edits }): Promise<Generated> {
  const { store } = deps;
  const loaded = await store.loadItem(input.itemId);
  if (!loaded) throw new BrandError("That video was not found.");
  const { item, brand } = loaded;
  if (GENERATED.has(item.status)) return { alreadyGenerated: true };
  if (item.status !== "in_review" || !item.project_id) throw new BrandError("This script is not ready yet.");

  const brief = await store.loadApprovedBrief(brand.id);
  if (!brief) throw new BrandError("The Brand Brief is not approved.");
  const script = await store.loadScript(item.project_id);
  if (!script) throw new BrandError("This video has no script yet.");
  if (script.approvedAt) throw new BrandError("This script was already approved elsewhere.");

  const hooks = input.edits?.hooks ?? (await store.loadHooks(item.project_id));
  const letter = input.edits?.hook?.letter ?? item.chosen_hook;
  const hook = hooks.find((h) => h.letter === letter);
  if (!hook) throw new BrandError("Pick one of the hooks.");

  const lines = input.edits?.lines ?? script.lines;
  if (lines.length === 0 || lines.length > MAX_LINES || lines.some((l) => !l.line.trim())) throw new BrandError("Every line needs words, and a script needs at least one line.");
  const spoken = input.edits?.hook?.spoken.trim() || hook.spoken;
  const onScreen = input.edits?.hook ? input.edits.hook.on_screen.trim() : hook.on_screen;
  if (!spoken) throw new BrandError("The hook needs words.");

  const isAd = item.purpose === "spec_ad";
  if (!isAd && !input.edits?.styleVersionId && !(await store.loadProjectStyle(item.project_id))) throw new BrandError("Pick a style for this video first.");

  if (isAd && scriptToText(lines).length > AD_ANGLE_MAX) throw new BrandError(`Say what the ad should cover in at most ${AD_ANGLE_MAX} characters.`);

  const founderNote = item.founder_note.trim() || undefined;
  // An ad has no script to check: its words are not written yet, and the designer keeps to the brief.
  const review = isAd ? null : await reviewOf(deps, { brief: brief.body, founderNote, hook: { spoken, on_screen: onScreen }, lines }, input.edits?.seen ?? []);
  if (review) return { alreadyGenerated: false, review };

  // Before the voice is recommended: the recommendation looks at the style.
  if (input.edits?.styleVersionId) await store.setProjectStyle(item.project_id, input.edits.styleVersionId);
  if (input.edits?.lines && !(await store.saveLines(script.scriptId, lines))) throw new BrandError("This script was already approved.");
  if (input.edits?.hooks) await store.saveHooks(item.project_id, input.edits.hooks);
  if (input.edits?.hook) await store.updateHook(item.project_id, hook.letter, { spoken, on_screen: onScreen });
  await store.markHookApproved(item.project_id, hook.letter);

  // The conditional approval is the single door: a double click gets `false` here and stops.
  if (!(await store.approveScript(script.scriptId))) return { alreadyGenerated: true };

  const start = isAd ? await adStart(deps, item.project_id) : await voiceStart(deps, { itemId: item.id, projectId: item.project_id, scriptId: script.scriptId, voiceId: input.edits?.voiceId ?? brand.voice_id });
  await store.transition(item.id, "in_review", {
    status: "approved",
    chosen_hook: hook.letter,
    hook_spoken: spoken,
    hook_formula: hook.formula,
    caption: "", // scripts from before captions were dropped still have one, which nobody can see any more
    note: null,
  });

  try {
    await start.run();
  } catch (e) {
    await store.transition(item.id, "approved", { status: "failed", note: `${start.what} could not be started.` });
    throw new BrandError(`${start.what} could not be started. Find the video in Review, under Generating, and try again.`, { cause: e });
  }
  return { alreadyGenerated: false };
}
