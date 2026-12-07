"use server";

import { revalidatePath } from "next/cache";
import { IdSchema } from "@lore/shared";
import { failResult as fail, UserError, type ActionResult } from "@/lib/action-helpers";
import { brandOrThrow } from "@/lib/brands/context";
import { enqueueBrandJob } from "@/lib/brands/jobs";
import { createAdminClient } from "@/lib/supabase/admin";

const paths = (brandId: string) => {
  revalidatePath(`/app/brands/${brandId}`);
  revalidatePath(`/app/brands/${brandId}/calendar`);
  revalidatePath(`/app/brands/${brandId}/queue`);
};

async function requireApprovedBrief(supabase: Awaited<ReturnType<typeof brandOrThrow>>["supabase"], brandId: string) {
  const { data } = await supabase.from("brand_briefs").select("id").eq("brand_id", brandId).eq("status", "approved").limit(1).maybeSingle();
  if (!data) throw new UserError("Approve the Brand Brief first. Everything is written from it.");
}

/** Plans the next 30 days. Open ideas are replaced; anything already being made or posted stays. */
export async function planCalendar(brandId: string): Promise<ActionResult> {
  try {
    const { supabase, user, brand } = await brandOrThrow(brandId);
    await requireApprovedBrief(supabase, brand.id);
    await enqueueBrandJob(brand.id, "calendar", {}, user.id);
    paths(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** "Make this week": a project for every idea due in the next seven days, left in the approval queue. */
export async function makeThisWeek(brandId: string): Promise<ActionResult> {
  try {
    const { supabase, user, brand } = await brandOrThrow(brandId);
    await requireApprovedBrief(supabase, brand.id);
    await enqueueBrandJob(brand.id, "week", { days: 7 }, user.id);
    paths(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Makes one idea now (instead of waiting for its week). */
export async function makeOne(brandId: string, itemId: string): Promise<ActionResult> {
  try {
    const { supabase, user, brand } = await brandOrThrow(brandId);
    await requireApprovedBrief(supabase, brand.id);
    const id = IdSchema.parse(itemId);
    await enqueueBrandJob(brand.id, "week", { itemIds: [id] }, user.id);
    paths(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

const MAX_NOTE = 2000;

/** Build-in-public clips are written from what really happened. This is where the founder says it. */
export async function saveFounderNote(brandId: string, itemId: string, note: string): Promise<ActionResult> {
  try {
    const { supabase, brand } = await brandOrThrow(brandId);
    const id = IdSchema.parse(itemId);
    const text = note.trim();
    if (text.length > MAX_NOTE) throw new UserError(`Keep it under ${MAX_NOTE} characters.`);
    const mine = await supabase.from("brand_items").select("id").eq("id", id).eq("brand_id", brand.id).maybeSingle();
    if (!mine.data) throw new UserError("That idea was not found.");
    // Only before it is written: after that, "Write it again" in the queue uses the note.
    const r = await createAdminClient().from("brand_items").update({ founder_note: text }).eq("id", id).in("status", ["idea", "in_review"]).select("id");
    if (r.error) throw new Error(r.error.message);
    if (!r.data.length) throw new UserError("This one is already approved, so the note can no longer change it.");
    paths(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Drops an idea from the calendar (and back again). Nothing is deleted. */
export async function setSkipped(brandId: string, itemId: string, skip: boolean): Promise<ActionResult> {
  try {
    const { supabase, brand } = await brandOrThrow(brandId);
    const id = IdSchema.parse(itemId);
    const mine = await supabase.from("brand_items").select("id, project_id").eq("id", id).eq("brand_id", brand.id).maybeSingle();
    if (!mine.data) throw new UserError("That idea was not found.");
    const admin = createAdminClient();
    const r = skip
      ? await admin.from("brand_items").update({ status: "skipped" }).eq("id", id).in("status", ["idea", "in_review"]).select("id")
      : await admin.from("brand_items").update({ status: mine.data.project_id ? "in_review" : "idea" }).eq("id", id).eq("status", "skipped").select("id");
    if (r.error) throw new Error(r.error.message);
    if (!r.data.length) throw new UserError(skip ? "This one is already approved and can no longer be dropped here." : "This one is not dropped.");
    paths(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
