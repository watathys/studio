import { scriptFromText, type Brand, type BrandItem, type Hook } from "@lore/shared";
import { BrandError } from "./errors";
import { openProject } from "./open-project";
import type { ScriptStore } from "./store";

/** A spec ad has no hook. Its title stands where other videos have theirs, because every video has one that was picked. */
const titleAsHook = (title: string): Hook => ({ letter: "A", formula: "Title", spoken: title, on_screen: "", score: 5 });

/**
 * Puts an approved spec ad in Video generation. No script is written: what is kept as its script is what the ad should
 * cover, for the client to change and approve. What it looks like and the few words in it are up to the designer.
 */
export async function readyAd(store: ScriptStore, { brand, item, actor }: { brand: Brand; item: BrandItem; actor: string }): Promise<void> {
  const projectId = await openProject(store, brand, item, actor);
  if (!projectId) return;
  const hook = titleAsHook(item.title);
  await store.saveDraft(projectId, scriptFromText(item.idea, []), [hook]);
  const moved = await store.transition(item.id, "scripting", { status: "in_review", chosen_hook: hook.letter, hook_spoken: hook.spoken, hook_formula: hook.formula, note: null });
  if (!moved) throw new BrandError("This ad has moved on. Reload the page.");
}
