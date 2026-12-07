"use server";

import { revalidatePath } from "next/cache";
import { CreatorApplicationSchema, type CreatorApplication } from "@lore/shared";
import { failResult as fail, UserError, type ActionResult } from "@/lib/action-helpers";
import { getUser } from "@/lib/creators/session";

/** Applies to become a creator. Goes through the user's own client: RLS only lets them insert their own `applied` row. */
export async function applyAction(raw: unknown): Promise<ActionResult> {
  try {
    const parsed = CreatorApplicationSchema.safeParse(raw);
    if (!parsed.success) {
      throw new UserError(parsed.error.issues[0]?.message ?? "Check the form and try again.");
    }
    const input: CreatorApplication = parsed.data;

    const { supabase, user } = await getUser();
    if (!user) throw new UserError("Please sign in again.");

    const { error } = await supabase.from("creator_profiles").insert({ profile_id: user.id, ...input });
    if (error) {
      if (error.code === "23505") {
        throw new UserError(
          error.message.includes("handle") ? "That handle is taken. Pick another." : "You have already applied.",
        );
      }
      throw new Error(error.message);
    }
    revalidatePath("/creators");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
