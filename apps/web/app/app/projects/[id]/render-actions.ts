"use server";

import { revalidatePath } from "next/cache";
import { tasks } from "@trigger.dev/sdk";
import { ResolutionSchema, HOOK_LETTERS } from "@lore/shared";
import { getTriggerEnv } from "@lore/shared/env";
import { authed, failResult as fail, projectOrThrow, UserError, type ActionResult } from "@/lib/action-helpers";
import { assertNotBrandProject } from "@/lib/brands/guard";

/** Runs the pipeline again from the sound step (the plan is kept). For a failed render, or a new mix. */
export async function rerunPipeline(projectIdRaw: string): Promise<ActionResult> {
  try {
    const supabase = await authed();
    const project = await projectOrThrow(supabase, projectIdRaw);
    await assertNotBrandProject(project.id);
    getTriggerEnv();
    await tasks.trigger("pipeline", { projectId: project.id });
    revalidatePath(`/app/projects/${project.id}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Renders the finals: 1080 x 1920, or 1440 x 2560 on Pro and Agency. `hooks` defaults to every hook the video has. */
export async function renderFinal(projectIdRaw: string, resolutionRaw: string, hooksRaw?: string[]): Promise<ActionResult> {
  try {
    const supabase = await authed();
    const project = await projectOrThrow(supabase, projectIdRaw);
    await assertNotBrandProject(project.id);
    const resolution = ResolutionSchema.parse(resolutionRaw);
    if (resolution === "540x960") throw new UserError("A final is 1080 x 1920 or larger.");
    if (resolution === "1440x2560") {
      const { data: profile } = await supabase.from("profiles").select("plan").maybeSingle();
      if (profile?.plan !== "pro" && profile?.plan !== "agency") throw new UserError("1440 x 2560 is a Pro option.");
    }
    const hooks = hooksRaw?.length ? HOOK_LETTERS.filter((l) => hooksRaw.includes(l)) : undefined;
    getTriggerEnv();
    await tasks.trigger("final", { projectId: project.id, resolution, ...(hooks ? { hooks } : {}) });
    revalidatePath(`/app/projects/${project.id}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
