import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Hook } from "@lore/shared";
import { loadHooks, loadLatestScript, type ProjectContext, type ScriptState } from "@/lib/script/data";
import type { WizardStepId } from "./steps";

type Client = SupabaseClient<Database>;

export type WizardState = {
  script: ScriptState | null;
  hooks: Hook[];
  /** Generate was pressed: the script is locked and the pipeline is running or done. */
  started: boolean;
  hasScript: boolean;
  hasStyle: boolean;
};

export async function loadWizardState(supabase: Client, project: ProjectContext): Promise<WizardState> {
  const [script, hooks] = await Promise.all([loadLatestScript(supabase, project.id), loadHooks(supabase, project.id)]);
  return {
    script,
    hooks,
    started: Boolean(script?.approvedAt),
    hasScript: Boolean(script && script.lines.length > 0 && hooks.length > 0),
    hasStyle: Boolean(project.styleVersionId),
  };
}

/** Where a person who opens a draft project lands: the first step that is not done yet. */
export function resumeStep(project: Pick<ProjectContext, "idea">, state: WizardState): WizardStepId {
  if (!project.idea.trim()) return "idea";
  if (!state.hasScript) return "script";
  if (!state.hasStyle) return "style";
  return "voice";
}
