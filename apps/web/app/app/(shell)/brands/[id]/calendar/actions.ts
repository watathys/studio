"use server";

import { revalidatePath } from "next/cache";
import { loadAccount, markPosted, postNow, PublishError, scheduleVideo, TikTokAdapter, tokenRefresher, unscheduleVideo, type CreatorInfo } from "@lore/brand";
import { ScheduleSchema, type Schedule } from "@lore/shared";
import { getSocialEnv } from "@lore/shared/env";
import { failResult as fail, UserError, type ActionResult } from "@/lib/action-helpers";
import { brandOrThrow, itemOrThrow } from "@/lib/brands/context";
import { brandDeps } from "@/lib/brands/deps";
import { createAdminClient } from "@/lib/supabase/admin";

type Item = Awaited<ReturnType<typeof itemOrThrow>>["item"];

/** Runs one change to a video the user may touch, then refreshes everything about the brand. */
async function change(brandId: string, itemId: string, work: (item: Item) => Promise<unknown>): Promise<ActionResult> {
  try {
    const { brand, item } = await itemOrThrow(brandId, itemId);
    await work(item);
    revalidatePath(`/app/brands/${brand.id}`, "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Puts a finished video on a day, or moves it. */
export async function putOnDay(brandId: string, itemId: string, schedule: Schedule): Promise<ActionResult> {
  return change(brandId, itemId, (item) => scheduleVideo(brandDeps().stores.schedule, { brandId: item.brand_id, itemId: item.id, schedule }));
}

/** "Post now": goes out with the next pass, within five minutes. */
export async function postItNow(brandId: string, itemId: string, postsRaw: Schedule["posts"]): Promise<ActionResult> {
  return change(brandId, itemId, (item) => {
    const posts = ScheduleSchema.shape.posts.safeParse(postsRaw);
    if (!posts.success) throw new UserError("Choose where to post it.");
    return postNow(brandDeps().stores.schedule, { brandId: item.brand_id, itemId: item.id, posts: posts.data });
  });
}

export async function takeOffCalendar(brandId: string, itemId: string): Promise<ActionResult> {
  return change(brandId, itemId, (item) => unscheduleVideo(brandDeps().stores.schedule, item.id));
}

/** For a video the founder posted by hand. */
export async function markAsPosted(brandId: string, itemId: string): Promise<ActionResult> {
  return change(brandId, itemId, (item) => markPosted(brandDeps().stores.schedule, item.id));
}

/** What TikTok lets this brand's account choose right now. TikTok wants it asked for every post. */
export async function tiktokChoices(brandId: string): Promise<ActionResult<{ info: CreatorInfo }>> {
  try {
    const { supabase, brand } = await brandOrThrow(brandId);
    const { data: link, error } = await supabase.from("brand_accounts").select("social_account_id").eq("brand_id", brand.id).eq("platform", "tiktok").maybeSingle();
    if (error) throw new Error(`account query failed: ${error.message}`);
    const account = link && (await loadAccount(createAdminClient(), link.social_account_id, tokenRefresher(getSocialEnv())));
    if (!account) throw new UserError("Connect TikTok again in Settings first.");
    return { ok: true, info: await new TikTokAdapter().creatorInfo(account) };
  } catch (e) {
    return fail(e instanceof PublishError ? new UserError(e.message) : e);
  }
}
