"use server";

import { revalidatePath } from "next/cache";
import { IdeaStepSchema, titleFromIdea } from "@lore/shared";
import { failResult as fail, UserError, type ActionResult } from "@/lib/action-helpers";
import { draftProjectOrThrow } from "@/lib/wizard/guard";

/** Step 1: saves what the video is about. The title is made from the idea. */
export async function saveIdea(projectIdRaw: string, input: unknown): Promise<ActionResult> {
  try {
    const parsed = IdeaStepSchema.safeParse(input);
    if (!parsed.success) throw new UserError(parsed.error.issues[0]?.message ?? "Check the idea and try again.");
    const { supabase, project } = await draftProjectOrThrow(projectIdRaw);

    const { error } = await supabase
      .from("projects")
      .update({ idea: parsed.data.idea, title: titleFromIdea(parsed.data.idea) })
      .eq("id", project.id);
    if (error) throw new Error(error.message);

    revalidatePath(`/app/projects/${project.id}`, "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
