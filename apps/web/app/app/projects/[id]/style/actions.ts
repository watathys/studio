"use server";

import { revalidatePath } from "next/cache";
import { IdSchema } from "@lore/shared";
import { failResult as fail, UserError, type ActionResult } from "@/lib/action-helpers";
import { listStyleCards } from "@/lib/projects/data";
import { draftProjectOrThrow } from "@/lib/wizard/guard";

/** Step 3: saves the chosen style (its newest published version) on the project. */
export async function chooseStyle(projectIdRaw: string, versionIdRaw: string): Promise<ActionResult> {
  try {
    const versionId = IdSchema.safeParse(versionIdRaw);
    if (!versionId.success) throw new UserError("Pick one of the listed styles.");
    const { supabase, project } = await draftProjectOrThrow(projectIdRaw);

    // Only a live style with a published version can be picked (RLS checks this again on update).
    if (!(await listStyleCards()).some((s) => s.versionId === versionId.data)) throw new UserError("Pick one of the listed styles.");

    const { error } = await supabase.from("projects").update({ style_version_id: versionId.data }).eq("id", project.id);
    if (error) throw new Error(error.message);
    revalidatePath(`/app/projects/${project.id}`, "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
