"use server";

import { revalidatePath } from "next/cache";
import { ensureVoiceUsable, VoiceUnavailableError } from "@lore/ai";
import { generateVideo, type Review } from "@lore/brand";
import { ScriptEditsSchema, type ScriptEdits } from "@lore/shared";
import { failResult as fail, UserError, type ActionResult } from "@/lib/action-helpers";
import { brandOrThrow, itemOrThrow } from "@/lib/brands/context";
import { brandDeps, generateDeps } from "@/lib/brands/deps";
import { enqueueBrandJob, startWriting } from "@/lib/brands/jobs";
import { latestStyleVersion } from "@/lib/brands/styles";
import { createAdminClient } from "@/lib/supabase/admin";

const refresh = (brandId: string) => revalidatePath(`/app/brands/${brandId}`, "layout");

/** A library voice is added to the account before it is used, so the voice step never meets a voice it cannot read. */
async function usableVoice(voice: NonNullable<ScriptEdits["voice"]>): Promise<string> {
  try {
    await ensureVoiceUsable({ id: voice.id, publicOwnerId: voice.publicOwnerId, name: voice.name });
    return voice.id;
  } catch (e) {
    if (e instanceof VoiceUnavailableError) throw new UserError(e.message);
    throw e;
  }
}

/** The next video starts with this style. The video is already being made, so failing here only costs them a click. */
async function rememberStyle(brandId: string, styleVersionId: string): Promise<void> {
  const { error } = await createAdminClient().from("brands").update({ style_version_id: styleVersionId }).eq("id", brandId);
  if (error) console.error("[brands] could not remember the style:", error.message);
}

/**
 * "Generate video": checks the facts first. When something was wrong nothing starts, and what it would change comes
 * back for the founder to look at. Otherwise it saves their edits and starts making the video, in the style and voice they chose for it
 * (the recommended voice when they chose none). Their next video starts with the same style. It moves to Review, under Generating.
 */
export async function generateOne(brandId: string, itemId: string, editsRaw: unknown): Promise<ActionResult<{ review?: Review }>> {
  try {
    const { brand, item } = await itemOrThrow(brandId, itemId);
    const edits = ScriptEditsSchema.safeParse(editsRaw ?? {});
    if (!edits.success) throw new UserError("Something in your edits is too long or empty.");
    const { style_id, voice, ...rest } = edits.data;
    const styleVersionId = style_id ? await latestStyleVersion(style_id) : undefined;
    const voiceId = voice ? await usableVoice(voice) : undefined;
    const { review } = await generateVideo(generateDeps(), { itemId: item.id, edits: { ...rest, styleVersionId, voiceId } });
    if (review) return { ok: true, review };
    if (styleVersionId) await rememberStyle(brand.id, styleVersionId);
    refresh(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Writes this script again from scratch. It takes a while, so it is a job. The old one stays as an earlier version. */
export async function rewriteScript(brandId: string, itemId: string): Promise<ActionResult> {
  try {
    const { brand, user, item } = await itemOrThrow(brandId, itemId);
    if (item.status !== "in_review") throw new UserError("This script has moved on. Reload the page.");
    await enqueueBrandJob(brand.id, "script", { itemId: item.id }, user.id);
    refresh(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** "Try again" on a script that could not be written. */
export async function retryScript(brandId: string, itemId: string): Promise<ActionResult> {
  try {
    const { brand, user, item } = await itemOrThrow(brandId, itemId);
    if (!(await brandDeps().stores.ideas.transition(item.id, "scripting", { status: "scripting", note: null }))) throw new UserError("This script has moved on. Reload the page.");
    await startWriting(brand.id, user.id);
    refresh(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Starts writing again for every approved idea, after a run that failed as a whole. */
export async function writeWaiting(brandId: string): Promise<ActionResult> {
  try {
    const { brand, user } = await brandOrThrow(brandId);
    await startWriting(brand.id, user.id);
    refresh(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Takes an idea off after all. What was written stays, in case it is put back. */
export async function dropScript(brandId: string, itemId: string): Promise<ActionResult> {
  try {
    const { brand, item } = await itemOrThrow(brandId, itemId);
    const { transition } = brandDeps().stores.ideas;
    const dropped = (await transition(item.id, "in_review", { status: "skipped", note: null })) || (await transition(item.id, "scripting", { status: "skipped", note: null }));
    if (!dropped) throw new UserError("This one has moved on. Reload the page.");
    refresh(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
