"use server";

import { revalidatePath } from "next/cache";
import { IdSchema } from "@lore/shared";
import { failResult as fail, UserError, type ActionResult } from "@/lib/action-helpers";
import { brandOrThrow } from "@/lib/brands/context";
import { createAdminClient } from "@/lib/supabase/admin";

/** New videos stop using a clip. The file stays: videos that already show it can still be made again. */
export async function removeClip(brandId: string, clipIdRaw: string): Promise<ActionResult> {
  try {
    const { brand } = await brandOrThrow(brandId);
    const clipId = IdSchema.safeParse(clipIdRaw);
    if (!clipId.success) throw new UserError("That clip was not found.");
    const { data, error } = await createAdminClient().from("site_clips").update({ removed_at: new Date().toISOString() }).eq("id", clipId.data).eq("brand_id", brand.id).is("removed_at", null).select("id");
    if (error) throw new Error(error.message);
    if (!data.length) throw new UserError("That clip was not found.");
    revalidatePath(`/app/brands/${brand.id}/assets`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
