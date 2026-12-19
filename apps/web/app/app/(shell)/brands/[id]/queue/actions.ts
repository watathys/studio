"use server";

import { revalidatePath } from "next/cache";
import { ensureVoiceUsable, VoiceUnavailableError } from "@lore/ai";
import { approveItem, rewriteItem, zonedInstant, BrandError } from "@lore/brand";
import { IdSchema, PostTimeSchema, QueueEditsSchema, type QueueEdits } from "@lore/shared";
import { failResult as fail, UserError, type ActionResult } from "@/lib/action-helpers";
import { brandOrThrow } from "@/lib/brands/context";
import { brandDeps, recommendVoiceFor, startVoice } from "@/lib/brands/deps";
import { latestStyleVersion } from "@/lib/brands/styles";
import { createAdminClient } from "@/lib/supabase/admin";

const paths = (brandId: string) => {
  revalidatePath(`/app/brands/${brandId}`);
  revalidatePath(`/app/brands/${brandId}/queue`);
  revalidatePath(`/app/brands/${brandId}/calendar`);
};

/** The item, only if it is in this brand and the user can see the brand. */
async function itemOf(brandId: string, itemIdRaw: string) {
  const ctx = await brandOrThrow(brandId);
  const id = IdSchema.safeParse(itemIdRaw);
  if (!id.success) throw new UserError("That video was not found.");
  const { data } = await ctx.supabase.from("brand_items").select("id, status, publish_token, final_render_id, scheduled_for").eq("id", id.data).eq("brand_id", ctx.brand.id).maybeSingle();
  if (!data) throw new UserError("That video was not found.");
  return { ...ctx, item: data };
}

const messageOf = (e: unknown) => (e instanceof BrandError ? new UserError(e.message) : e);

/** A library voice is added to the account before it is used, so the voice step never meets a voice it cannot read. */
async function usableVoice(voice: NonNullable<QueueEdits["voice"]>): Promise<string> {
  try {
    await ensureVoiceUsable({ id: voice.id, publicOwnerId: voice.publicOwnerId, name: voice.name });
    return voice.id;
  } catch (e) {
    if (e instanceof VoiceUnavailableError) throw new UserError(e.message);
    throw e;
  }
}

/**
 * Approves one video with the edits the founder made, in the style and voice they chose for it (the brand's style and
 * the recommended voice when they chose none). The voice step starts, then the rest runs by itself.
 */
export async function approveQueueItem(brandId: string, itemId: string, editsRaw: unknown): Promise<ActionResult> {
  try {
    const { brand, item } = await itemOf(brandId, itemId);
    const edits = QueueEditsSchema.safeParse(editsRaw ?? {});
    if (!edits.success) throw new UserError("Something in your edits is too long or empty.");
    const { style_id, voice, ...rest } = edits.data;
    const styleVersionId = style_id ? await latestStyleVersion(style_id) : undefined;
    const voiceId = voice ? await usableVoice(voice) : undefined;
    const { stores } = brandDeps();
    try {
      await approveItem(
        { store: stores.approve, startVoice, recommendVoice: ({ itemId: id }) => recommendVoiceFor(id) },
        { itemId: item.id, edits: { ...rest, styleVersionId, voiceId } },
      );
    } catch (e) {
      throw messageOf(e);
    }
    paths(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Writes this video again from scratch, in the same brief. The old script stays as an earlier version. */
export async function rewriteQueueItem(brandId: string, itemId: string): Promise<ActionResult> {
  try {
    const { brand, user, item } = await itemOf(brandId, itemId);
    const { stores, ai } = brandDeps();
    try {
      await rewriteItem({ store: stores.week, ai }, { brandId: brand.id, itemId: item.id, actor: user.id });
    } catch (e) {
      throw messageOf(e);
    }
    paths(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export type Resolution = "approve_flagged" | "rerender" | "retry_post" | "post_now";

/** What a founder can do with a video that stopped and is waiting for a person. Every change only applies if the video is still where the page last saw it. */
export async function resolveItem(brandId: string, itemId: string, choice: Resolution): Promise<ActionResult> {
  try {
    const { brand, item } = await itemOf(brandId, itemId);
    const admin = createAdminClient();
    const update = async (from: string[], patch: Record<string, unknown>) => {
      const r = await admin.from("brand_items").update(patch as never).eq("id", item.id).in("status", from as never).select("id");
      if (r.error) throw new Error(r.error.message);
      if (!r.data.length) throw new UserError("This video moved on while you were looking. Reload the page.");
    };

    switch (choice) {
      case "approve_flagged":
        if (!item.final_render_id) throw new UserError("There is no finished video to approve.");
        await update(["needs_attention"], { status: "scheduled", note: null, attempts: 0 });
        break;
      case "post_now":
        if (!brand.auto_post) throw new UserError("Turn on auto-post in Settings first. Posting is done by the scheduler, within five minutes.");
        if (!item.final_render_id) throw new UserError("There is no finished video to post.");
        await update(["scheduled", "needs_attention", "failed"], { status: "scheduled", scheduled_for: new Date().toISOString(), note: null, attempts: 0 });
        break;
      case "retry_post":
        if (!item.final_render_id) throw new UserError("There is no finished video to post.");
        // The resume token stays, so a half-made post is finished rather than made twice.
        await update(["failed", "needs_attention"], { status: "scheduled", note: null, attempts: 0 });
        break;
      case "rerender":
        // A video that may already be on Instagram is never rendered again: that could post it twice.
        if (item.publish_token) throw new UserError("This one may already be on Instagram. Check the account, then use Try posting again.");
        await update(["needs_attention", "failed"], { status: "approved", note: null, attempts: 0, final_started_at: null, final_render_id: null });
        break;
    }
    paths(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Moves a video to another day and time (in the brand's time zone). */
export async function rescheduleItem(brandId: string, itemId: string, date: string, time: string): Promise<ActionResult> {
  try {
    const { brand, item } = await itemOf(brandId, itemId);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !PostTimeSchema.safeParse(time).success) throw new UserError("Pick a day and a time.");
    const when = zonedInstant(date, time, brand.timezone);
    if (Number.isNaN(when.getTime())) throw new UserError("That day does not exist.");
    if (when.getTime() < Date.now() - 60_000) throw new UserError("Pick a time that has not passed.");
    const r = await createAdminClient()
      .from("brand_items")
      .update({ scheduled_for: when.toISOString() })
      .eq("id", item.id)
      .in("status", ["idea", "in_review", "approved", "rendering", "scheduled", "needs_attention", "failed"])
      .select("id");
    if (r.error) throw new Error(r.error.message);
    if (!r.data.length) throw new UserError("This one is already posted or being posted.");
    paths(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
