import "server-only";
import { notFound, redirect } from "next/navigation";
import { IdSchema } from "@lore/shared";
import { authed, projectOrThrow, UserError } from "@/lib/action-helpers";
import { assertNotBrandProject } from "@/lib/brands/guard";
import { loadLatestScript, loadProject } from "@/lib/script/data";
import { createClient } from "@/lib/supabase/server";
import { loadWizardState } from "./state";

/** For a wizard page: the project and where it is up to. A video that is already being made goes to its results page. */
export async function loadWizardPage(rawId: string) {
  const parsed = IdSchema.safeParse(rawId);
  if (!parsed.success) notFound();
  const supabase = await createClient();
  const project = await loadProject(supabase, parsed.data);
  if (!project) notFound();
  const state = await loadWizardState(supabase, project);
  if (state.started) redirect(`/app/projects/${project.id}`);
  return { supabase, project, state };
}

/** For a wizard action: the signed-in client and the project, only while the video has not been started. */
export async function draftProjectOrThrow(projectIdRaw: string) {
  const supabase = await authed();
  const project = await projectOrThrow(supabase, projectIdRaw);
  await assertNotBrandProject(project.id);
  const script = await loadLatestScript(supabase, project.id);
  if (script?.approvedAt) throw new UserError("This video is already being made, so it can no longer be changed.");
  return { supabase, project, script };
}
