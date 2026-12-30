"use server";

import { revalidatePath } from "next/cache";
import { brandAi } from "@lore/brand";
import { handEdits } from "@lore/ai";
import { BrandBriefSchema, BriefCorrectionSchema, BriefJobPayloadSchema, BriefPartSchema, IdSchema, SeenPartsSchema, type BrandBrief } from "@lore/shared";
import { failResult as fail, UserError, type ActionResult } from "@/lib/action-helpers";
import { brandOrThrow } from "@/lib/brands/context";
import { enqueueBrandJob, startCollectingFinds } from "@/lib/brands/jobs";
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

/** What the founder told us when they added the company, from the last brief job, so a brief written again starts from it too. */
async function ownWordsOf(brandId: string): Promise<string | null> {
  const { data, error } = await createAdminClient()
    .from("brand_jobs")
    .select("payload")
    .eq("brand_id", brandId)
    .eq("kind", "brief")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`could not load the last brief job: ${error.message}`);
  return BriefJobPayloadSchema.safeParse(data?.payload ?? {}).data?.own_words ?? null;
}

/** Reads the brand's source again and writes a new draft. Earlier versions are kept. */
export async function writeBriefAgain(brandId: string): Promise<ActionResult> {
  try {
    const { user, brand } = await brandOrThrow(brandId);
    await enqueueBrandJob(brand.id, "brief", { own_words: await ownWordsOf(brand.id) }, user.id);
    paths(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

const bodyOrThrow = (raw: unknown): BrandBrief => {
  const body = BrandBriefSchema.safeParse(raw);
  if (!body.success) throw new UserError(`The brief is not complete: ${body.error.issues[0]?.message ?? "check the fields"}.`);
  return body.data;
};

/** Writes to a draft and nothing else: an approved version never changes. */
async function updateDraft(briefId: string, values: Record<string, unknown>): Promise<void> {
  const r = await createAdminClient().from("brand_briefs").update(values as never).eq("id", briefId).eq("status", "draft").select("id");
  if (r.error) throw new Error(r.error.message);
  if (!r.data.length) throw new UserError("This version is already approved. Use Edit to start a new one.");
}

/** A draft of this brand, and the text it has now. */
async function draftOf(brandId: string, briefId: string) {
  const { user, brief } = await briefOf(brandId, briefId);
  if (brief.status !== "draft") throw new UserError("This version is already approved. Use Edit to start a new one.");
  return { user, id: brief.id, saved: bodyOrThrow(brief.body) };
}

/** Saves what the founder changed by hand, and makes the rest of the brief agree with it. */
export async function saveBrief(brandId: string, briefId: string, bodyRaw: unknown): Promise<ActionResult<{ brief: BrandBrief }>> {
  try {
    const { id, saved } = await draftOf(brandId, briefId);
    const body = await brandAi().reviseBrief({ brief: bodyOrThrow(bodyRaw), before: saved });
    await updateDraft(id, { body });
    paths(brandId);
    return { ok: true, brief: body };
  } catch (e) {
    return fail(e);
  }
}

/** Writes one part of the draft again. Only that part is saved, so changes made by hand stay unsaved until they are. */
export async function refreshBriefPart(brandId: string, briefId: string, bodyRaw: unknown, partRaw: unknown, seenRaw: unknown): Promise<ActionResult<{ brief: BrandBrief }>> {
  try {
    const { id, saved } = await draftOf(brandId, briefId);
    const part = BriefPartSchema.parse(partRaw);
    const brief = await brandAi().rewritePart({ brief: bodyOrThrow(bodyRaw), part, seen: SeenPartsSchema.parse(seenRaw) });
    await updateDraft(id, { body: { ...saved, [part]: brief[part] } });
    paths(brandId);
    return { ok: true, brief };
  } catch (e) {
    return fail(e);
  }
}

/** Puts one part back as it was before it was written again. */
export async function restoreBriefPart(brandId: string, briefId: string, bodyRaw: unknown, partRaw: unknown): Promise<ActionResult> {
  try {
    const { id, saved } = await draftOf(brandId, briefId);
    const part = BriefPartSchema.parse(partRaw);
    await updateDraft(id, { body: { ...saved, [part]: bodyOrThrow(bodyRaw)[part] } });
    paths(brandId);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Rewrites the draft on screen from what the founder says is wrong, and saves it. */
export async function correctBrief(brandId: string, briefId: string, bodyRaw: unknown, correctionRaw: unknown): Promise<ActionResult<{ brief: BrandBrief }>> {
  try {
    const { id, saved } = await draftOf(brandId, briefId);
    const correction = BriefCorrectionSchema.safeParse(correctionRaw);
    if (!correction.success) throw new UserError(correction.error.issues[0]?.message ?? "Tell us what is wrong first.");
    const body = await brandAi().reviseBrief({ brief: bodyOrThrow(bodyRaw), before: saved, correction: correction.data });
    await updateDraft(id, { body });
    paths(brandId);
    return { ok: true, brief: body };
  } catch (e) {
    return fail(e);
  }
}

/** Approves the draft the founder is looking at. Everything the product writes comes from the approved brief. */
export async function approveBrief(brandId: string, briefId: string, bodyRaw: unknown): Promise<ActionResult> {
  try {
    const { user, id, saved } = await draftOf(brandId, briefId);
    const body = bodyOrThrow(bodyRaw);
    // A change that was not saved has not been carried through to the rest of the brief yet.
    if (handEdits(saved, body).length) throw new UserError("Save your changes first, then approve.");
    await updateDraft(id, { body, status: "approved", approved_by: user.id, approved_at: new Date().toISOString() });
    await startCollectingFinds(brandId);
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
    const { data: rows } = await supabase.from("brand_briefs").select("version, status, body, sources, reading_note").eq("brand_id", brand.id).order("version", { ascending: false }).limit(20);
    const list = rows ?? [];
    if (list[0]?.status === "draft") throw new UserError("There is already a draft to edit.");
    const approved = list.find((b) => b.status === "approved");
    if (!approved) throw new UserError("There is no approved brief to edit.");
    const r = await createAdminClient()
      .from("brand_briefs")
      .insert({ brand_id: brand.id, version: (list[0]?.version ?? 0) + 1, body: approved.body as never, sources: approved.sources as never, reading_note: approved.reading_note as never, status: "draft" })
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
