import { FORMAT_OF_KIND, type Brand, type BrandBrief, type BrandItem, type Hook, type ScriptLine } from "@lore/shared";
import type { BrandAi } from "./ai";
import type { StyleInfo, WeekStore } from "./store";

/** The best of five hooks by score; on a tie, the earlier letter (A and B always use the lead formulas). */
export function pickHook(hooks: readonly Hook[]): Hook {
  const best = [...hooks].sort((a, b) => b.score - a.score || a.letter.localeCompare(b.letter))[0];
  if (!best) throw new RangeError("no hooks to pick from");
  return best;
}

export type DraftContext = {
  store: WeekStore;
  ai: BrandAi;
  brand: Brand;
  brief: { id: string; body: BrandBrief };
  style: StyleInfo;
  actor: string;
};

/** True when a build-in-public item still needs the founder to say what happened. */
export const needsFounderNote = (item: Pick<BrandItem, "kind" | "founder_note">): boolean =>
  item.kind === "build_in_public" && item.founder_note.trim().length < 10;

/**
 * Writes the script, five hooks and caption for one calendar item, in the brand's voice. Makes the project if the item
 * has none; picks up where an earlier attempt stopped if it has. Leaves the item in review with the best hook chosen.
 * `rewrite` makes a new script version for an item already in review.
 */
export async function draftItem(ctx: DraftContext, item: BrandItem, opts: { rewrite?: boolean } = {}): Promise<void> {
  const { store, ai, brand, brief, style } = ctx;
  const from = opts.rewrite ? "in_review" : "idea";

  let projectId = item.project_id;
  if (!projectId) {
    projectId = await store.createProject({
      workspaceId: brand.workspace_id,
      createdBy: ctx.actor,
      title: item.title,
      format: FORMAT_OF_KIND[item.kind],
      idea: item.idea,
      styleVersionId: brand.style_version_id,
      lengthS: item.length_s,
      voiceId: brand.voice_id,
    });
    if (!(await store.linkProject(item.id, projectId))) {
      await store.deleteProject(projectId); // lost the race to another run: leave theirs
      return;
    }
  }

  const brandCtx = { brief: brief.body, kind: item.kind, founderNote: item.founder_note.trim() || undefined } as const;
  let lines: ScriptLine[];
  let hooks: Hook[];

  const existing = opts.rewrite ? null : await store.loadDraft(projectId);
  if (existing?.scriptId && existing.hasHooks) {
    [lines, hooks] = await Promise.all([store.loadScriptLines(projectId), store.loadHooks(projectId)]);
  } else {
    const script = await ai.script(
      {
        idea: scriptIdea(item),
        format: FORMAT_OF_KIND[item.kind],
        lengthS: item.length_s,
        styleSlug: style.slug,
        audience: brief.body.who_its_for,
      },
      { styleGuide: style.guide, brand: brandCtx },
    );
    lines = script.lines;
    hooks = await ai.hooks(lines, { styleSlug: style.slug, styleGuide: style.guide, brand: brandCtx });
    await store.saveDraft(projectId, lines, hooks);
  }

  const chosen = pickHook(hooks);
  const caption = await ai.caption({ brief: brief.body, kind: item.kind, title: item.title, hookSpoken: chosen.spoken, lines });
  const moved = await store.transition(item.id, from, {
    status: "in_review",
    chosen_hook: chosen.letter,
    hook_spoken: chosen.spoken,
    hook_formula: chosen.formula,
    caption,
    note: null,
  });
  if (!moved) throw new Error("This item changed while it was being written.");
}

/** What the script is written from: the calendar idea, with the hook draft as the angle the founder liked. */
function scriptIdea(item: BrandItem): string {
  const draft = item.hook_draft as { spoken?: string; opening?: string } | null;
  const opening = draft?.opening ? `\nOpen on this scene, what the viewer sees first: ${draft.opening}` : "";
  const angle = draft?.spoken ? `\nThe calendar's draft hook, for the angle only (the real hooks are written later): "${draft.spoken}"` : "";
  return `${item.title}\n${item.idea}${opening}${angle}`;
}
