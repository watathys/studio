import "server-only";
import { linesToBody, type DraftHook } from "@lore/shared";
import type { ProjectContext } from "@/lib/script/data";
import type { WizardState } from "./state";

/** Props for the script editor: what is saved so far. */
export function loadScriptEditorProps(project: ProjectContext, state: WizardState) {
  const hooks: DraftHook[] = state.hooks.map((h) => ({ letter: h.letter, formula: h.formula, spoken: h.spoken, on_screen: h.on_screen }));
  return {
    projectId: project.id,
    initialBody: state.script ? linesToBody(state.script.lines) : "",
    initialHooks: hooks,
  };
}
