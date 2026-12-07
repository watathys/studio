"use server";

import { revalidatePath } from "next/cache";
import { BrandBriefSchema, IdSchema } from "@lore/shared";
import { failResult as fail, UserError, type ActionResult } from "@/lib/action-helpers";
import { brandOrThrow } from "@/lib/brands/context";
import { enqueueBrandJob } from "@/lib/brands/jobs";
import { createAdminClient } from "@/lib/supabase/admin";

const paths = (brandId: string) => {
  revalidatePath(`/app/brands/${brandId}`);
  revalidatePath(`/app/brands/${brandId}/brief`);
};

/** The brief row, only if it belongs to this brand (the user's own client, so RLS also applies). */
async function briefOf(brandId: string, briefIdRaw: string) {
  const { supabase, user, brand } = await brandOrThrow(brandId);
  const id = IdSchema.safeParse(briefIdRaw);
  if (!id.success) throw new UserError("That brief was not found.");
  const { data } = await supabase.from("brand_briefs").select("id, brand_id, version, status, body").eq("id", id.data).eq("brand_id", brand.id).maybeSingle();
  if (!data) throw new UserError("That brief was not found.");
  return { user, brand, brief: data };
}

/** Reads the brand's source again and writes a new draft. Earlier versions are kept. */
export async function writeBriefAgain(brandId: string): Promise<ActionResult> {
  try {
    const { user, brand } = await brandOrThrow(brandId);
    await enqueueBrandJob(brand.id, "brief", {}, user.id);
    paths(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Saves the founder's edits to a draft. An approved brief is never edited: use "Edit" to make a new draft from it. */
export async function saveBrief(brandId: string, briefId: string, bodyRaw: unknown): Promise<ActionResult> {
  try {
    const { brief } = await briefOf(brandId, briefId);
    const body = BrandBriefSchema.safeParse(bodyRaw);
    if (!body.success) throw new UserError(`The brief is not complete: ${body.error.issues[0]?.message ?? "check the fields"}.`);
    const r = await createAdminClient().from("brand_briefs").update({ body: body.data as never }).eq("id", brief.id).eq("status", "draft").select("id");
    if (r.error) throw new Error(r.error.message);
    if (!r.data.length) throw new UserError("This version is already approved. Use Edit to start a new one.");
    paths(brandId);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Approves a draft, with the edits the founder is looking at. Everything the product writes comes from the approved brief. */
export async function approveBrief(brandId: string, briefId: string, bodyRaw: unknown): Promise<ActionResult> {
  try {
    const { user, brief } = await briefOf(brandId, briefId);
    const body = BrandBriefSchema.safeParse(bodyRaw);
    if (!body.success) throw new UserError(`The brief is not complete: ${body.error.issues[0]?.message ?? "check the fields"}.`);
    if (body.data.pillars.length !== 3) throw new UserError("A brief needs exactly three content pillars.");
    const admin = createAdminClient();
    const r = await admin
      .from("brand_briefs")
      .update({ body: body.data as never, status: "approved", approved_by: user.id, approved_at: new Date().toISOString() })
      .eq("id", brief.id)
      .eq("status", "draft")
      .select("id");
    if (r.error) throw new Error(r.error.message);
    if (!r.data.length) throw new UserError("This version was already approved.");
    paths(brandId);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Starts a new draft from the approved brief, to change something. The approved one stays in force until the draft is approved. */
export async function editApprovedBrief(brandId: string): Promise<ActionResult> {
  try {
    const { supabase, brand } = await brandOrThrow(brandId);
    const { data: rows } = await supabase.from("brand_briefs").select("version, status, body, sources").eq("brand_id", brand.id).order("version", { ascending: false }).limit(20);
    const list = rows ?? [];
    if (list[0]?.status === "draft") throw new UserError("There is already a draft to edit.");
    const approved = list.find((b) => b.status === "approved");
    if (!approved) throw new UserError("There is no approved brief to edit.");
    const r = await createAdminClient()
      .from("brand_briefs")
      .insert({ brand_id: brand.id, version: (list[0]?.version ?? 0) + 1, body: approved.body as never, sources: approved.sources as never, status: "draft" })
      .select("id");
    if (r.error) {
      if (r.error.code === "23505") throw new UserError("There is already a draft to edit.");
      throw new Error(r.error.message);
    }
    paths(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
