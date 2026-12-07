"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { DEFAULT_FORMAT, DEFAULT_LENGTH_S, DRAFT_TITLE, IdSchema } from "@lore/shared";
import { authedUser, workspaceIdFor } from "@/lib/brands/context";
import { failResult as fail, UserError, type ActionResult } from "@/lib/action-helpers";
import { removeProjectFiles } from "@/lib/projects/delete-files";

const MAX_PROJECTS_PER_WORKSPACE = 200;

/**
 * "New project": makes an empty draft and goes into it, at the first step. A blank draft the person has not
 * written anything in yet is opened again instead of making another one, so pressing the button twice
 * does not leave a pile of empty projects.
 */
export async function startProject(): Promise<{ error: string } | never> {
  let projectId: string;
  try {
    const { supabase, user } = await authedUser();
    const workspaceId = await workspaceIdFor(supabase, user.id);

    const { data: blank } = await supabase
      .from("projects")
      .select("id")
      .eq("workspace_id", workspaceId)
      .eq("created_by", user.id)
      .eq("status", "draft")
      .eq("idea", "")
      .neq("format", "brand")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (blank) {
      projectId = blank.id;
    } else {
      const count = await supabase.from("projects").select("id", { count: "exact", head: true }).eq("workspace_id", workspaceId);
      if ((count.count ?? 0) >= MAX_PROJECTS_PER_WORKSPACE) throw new UserError("That is the most projects one workspace can have for now.");

      const { data, error } = await supabase
        .from("projects")
        .insert({ workspace_id: workspaceId, created_by: user.id, title: DRAFT_TITLE, format: DEFAULT_FORMAT, idea: "", length_s: DEFAULT_LENGTH_S })
        .select("id")
        .single();
      if (error || !data) throw new Error(`create project: ${error?.message}`);
      projectId = data.id;
    }
  } catch (e) {
    if (e instanceof UserError) return { error: e.message };
    console.error("[projects] could not start a project:", e);
    return { error: "Something went wrong. Please try again." };
  }
  redirect(`/app/projects/${projectId}/idea`);
}

/**
 * Deletes a project for good: its script, hooks, voice, shot lists, videos and jobs go with it (they hang off the
 * project row), and its files are cleaned up after. Only a workspace owner may; the database checks that.
 */
export async function deleteProject(projectIdRaw: string): Promise<ActionResult> {
  try {
    const id = IdSchema.safeParse(projectIdRaw);
    if (!id.success) throw new UserError("That project was not found.");
    const { supabase } = await authedUser();

    const { data, error } = await supabase.from("projects").delete().eq("id", id.data).select("id");
    if (error) throw new Error(error.message);
    if (!data?.length) throw new UserError("That project could not be deleted. It may already be gone, or it is not yours to delete.");

    await removeProjectFiles(id.data);
    revalidatePath("/app/projects");
    revalidatePath("/app");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
