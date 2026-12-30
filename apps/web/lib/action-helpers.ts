import "server-only";
import { GenerationError } from "@lore/ai";
import { BrandError } from "@lore/brand";
import { IdSchema } from "@lore/shared";
import { loadProject } from "@/lib/script/data";
import { createClient } from "@/lib/supabase/server";

export type ActionResult<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string };

/** An error whose message is safe to show to the user. */
export class UserError extends Error {
  override name = "UserError";
}

/** Turns anything thrown in a server action into a result the UI can show. Details stay in the server log. */
export function failResult(error: unknown): { ok: false; error: string } {
  if (error instanceof UserError) return { ok: false, error: error.message };
  if (error instanceof BrandError) {
    // Its message is written for the founder. A cause means something of ours broke too.
    if (error.cause) console.error("[action] failed:", error.cause);
    return { ok: false, error: error.message };
  }
  if (error instanceof GenerationError) {
    console.error("[action] generation failed:", error.message);
    return { ok: false, error: "The model could not produce a valid result. Try again." };
  }
  console.error("[action] failed:", error);
  return { ok: false, error: "Something went wrong. Please try again." };
}

/** Signed-in client for this request. RLS still decides what rows it can touch. */
export async function authed() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new UserError("Please sign in again.");
  return supabase;
}

/** The project, loaded through the user's client so RLS decides access. */
export async function projectOrThrow(supabase: Awaited<ReturnType<typeof authed>>, projectIdRaw: string) {
  const project = await loadProject(supabase, IdSchema.parse(projectIdRaw));
  if (!project) throw new UserError("Project not found.");
  return project;
}
