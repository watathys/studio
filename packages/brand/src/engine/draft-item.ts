import { notesOf, PURPOSES, type Brand, type BrandBrief, type BrandItem, type Hook, type ScriptBasis, type ScriptLine, type ScriptStage, type ScriptVersion, type VideoResults } from "@lore/shared";
import type { BrandAi } from "./ai";
import { BrandError } from "./errors";
import { openProject } from "./open-project";
import { readyAd } from "./ready-ad";
import { writeScript, type ResearchDeps } from "./script";
import type { StyleInfo, ScriptStore } from "./store";

/** The best hook by score; on a tie, the earlier letter. */
export function pickHook(hooks: readonly Hook[]): Hook {
  const best = [...hooks].sort((a, b) => b.score - a.score || a.letter.localeCompare(b.letter))[0];
  if (!best) throw new RangeError("no hooks to pick from");
  return best;
}

export type DraftContext = ResearchDeps & {
  store: ScriptStore;
  ai: BrandAi;
  brand: Brand;
  brief: { id: string; body: BrandBrief };
  style: StyleInfo;
  actor: string;
  now: Date;
  /** How earlier videos did, for the writer to learn from. */
  results?: VideoResults;
  onStage?: (itemId: string, stage: ScriptStage) => void;
  log?: (message: string, data?: Record<string, unknown>) => void;
};

/** True when a build-in-public item still needs the founder to say what happened. */
export const needsFounderNote = (item: Pick<BrandItem, "kind" | "founder_note">): boolean =>
  item.kind === "build_in_public" && item.founder_note.trim().length < 10;

/**
 * Writes one approved idea in several ways, each with its hooks. The recommended one is saved as the
 * script; the rest go along in what is returned, for the owner to pick from. Makes the project if the item
 * has none; picks up where an earlier attempt stopped if it has. Leaves the item in review with the best hook chosen.
 * `rewrite` makes a new script version for an item already in review. Returns what the script rests on (null when an
 * earlier attempt had already written it, and for a spec ad, which has no script).
 */
export async function draftItem(ctx: DraftContext, item: BrandItem, opts: { rewrite?: boolean } = {}): Promise<ScriptBasis | null> {
  const { store, brand, brief } = ctx;
  const from = opts.rewrite ? "in_review" : "scripting";

  if (item.purpose === "spec_ad") {
    if (opts.rewrite) throw new BrandError("A spec ad has no script to write again. Change what it should cover instead.");
    await readyAd(store, { brand, item, actor: ctx.actor });
    return null;
  }

  const projectId = await openProject(store, brand, item, ctx.actor);
  if (!projectId) return null;

  let lines: ScriptLine[];
  let hooks: Hook[];
  let basis: ScriptBasis | null = null;
  let written: ScriptVersion[] = [];

  const existing = opts.rewrite ? null : await store.loadDraft(projectId);
  if (existing?.scriptId && existing.hasHooks) {
    [lines, hooks] = await Promise.all([store.loadScriptLines(projectId), store.loadHooks(projectId)]);
  } else {
    const script = await writeScript(ctx, {
      brandName: brand.name,
      brief: brief.body,
      kind: item.kind,
      topic: scriptIdea(item),
      notes: notesOf(item),
      founderNote: item.founder_note.trim() || undefined,
      lengthS: item.length_s,
      results: ctx.results,
      earlierHooks: await store.loadEarlierHooks(brand.id),
      now: ctx.now,
      onStage: (stage) => ctx.onStage?.(item.id, stage),
      log: ctx.log,
    });
    ({ basis, versions: written } = script);
    ({ lines, hooks } = script.versions[0]);
    // Writing takes a while. If the founder approved or dropped the old version meanwhile, that stands.
    const [current] = await store.loadItems(brand.id, [item.id]);
    if (current?.status !== from) throw new BrandError("This video moved on while it was being written, so nothing was changed.");
    await store.saveDraft(projectId, lines, hooks);
  }

  const chosen = pickHook(hooks);
  const moved = await store.transition(item.id, from, {
    status: "in_review",
    chosen_hook: chosen.letter,
    hook_spoken: chosen.spoken,
    hook_formula: chosen.formula,
    note: null,
  });
  if (!moved) throw new Error("This item changed while it was being written.");
  return basis && { ...basis, versions: written };
}

/** What the script is written from: the idea, with the hook draft as the angle the founder liked. */
function scriptIdea(item: BrandItem): string {
  const draft = notesOf(item);
  const plan = draft.plan ? `\nThe plan for it: ${draft.plan}` : "";
  const opening = draft.opening ? `\nOpen on this scene, what the viewer sees first: ${draft.opening}` : "";
  const angle = draft.spoken ? `\nThe idea's draft hook, for the angle only (write better ones): "${draft.spoken}"` : "";
  const purpose = item.purpose ? `\nWhat this video is for: ${PURPOSES[item.purpose].brief}` : "";
  return `${item.title}\n${item.idea}${plan}${purpose}${opening}${angle}`;
}
