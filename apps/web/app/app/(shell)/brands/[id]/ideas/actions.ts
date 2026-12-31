"use server";

import { revalidatePath } from "next/cache";
import { approveIdea, parseResultsCsv, readyAd, rejectIdea, restoreIdea, saveIdea } from "@lore/brand";
import { CalendarJobPayloadSchema, IdeasRequestSchema, ResultsFileSchema, VideoResultsSchema, type Brand, type BrandItem, type IdeasRequest, type ResultsFile, type VideoResults } from "@lore/shared";
import { failResult as fail, UserError, type ActionResult } from "@/lib/action-helpers";
import { brandOrThrow, itemOrThrow } from "@/lib/brands/context";
import { brandDeps } from "@/lib/brands/deps";
import { enqueueBrandJob, startCollectingFinds, startWriting } from "@/lib/brands/jobs";
import { createAdminClient } from "@/lib/supabase/admin";

const MAX_NOTE = 2000;
/** The rule in the database that lists the states an idea can have. */
const STATUS_CHECK = "brand_items_status_check";

/** The ideas, the scripts and the counts next to every tab. */
const refresh = (brandId: string) => revalidatePath(`/app/brands/${brandId}`, "layout");

/** Writes a new batch of ideas for one purpose and adds it to the ones already there. */
export async function getIdeas(brandId: string, request: IdeasRequest): Promise<ActionResult> {
  try {
    const { supabase, user, brand } = await brandOrThrow(brandId);
    const asked = IdeasRequestSchema.safeParse(request);
    if (!asked.success) throw new UserError(asked.error.issues[0]?.message ?? "Pick what the videos are for.");
    const { data } = await supabase.from("brand_briefs").select("id").eq("brand_id", brand.id).eq("status", "approved").limit(1).maybeSingle();
    if (!data) throw new UserError("Approve the Brand Brief first. The ideas are written from it.");
    await enqueueBrandJob(brand.id, "calendar", asked.data, user.id);
    await startCollectingFinds(brand.id); // for the ideas after these; does nothing while the list is fresh
    refresh(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** "Try again" after writing ideas failed: the same request once more. */
export async function getIdeasAgain(brandId: string): Promise<ActionResult> {
  try {
    const { supabase, user, brand } = await brandOrThrow(brandId);
    const { data, error } = await supabase.from("brand_jobs").select("payload").eq("brand_id", brand.id).eq("kind", "calendar").order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (error) throw new Error(`could not load the last request: ${error.message}`);
    await enqueueBrandJob(brand.id, "calendar", CalendarJobPayloadSchema.parse(data?.payload ?? {}) ?? {}, user.id);
    refresh(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/**
 * Approves an idea: it moves to Video generation and its script gets written, unless it is a spec ad. A build-in-public clip is written from
 * `founderNote`, what really happened, so it comes along.
 */
export async function approveOne(brandId: string, itemId: string, founderNote?: string): Promise<ActionResult> {
  try {
    const { user, brand, item } = await itemOrThrow(brandId, itemId);
    if (founderNote !== undefined) await saveNote(item.id, founderNote);
    await approveIdea(brandDeps().stores.ideas, item.id);
    const isReady = item.purpose === "spec_ad" && (await madeReady(brand, item, user.id));
    refresh(brand.id);
    if (isReady) return { ok: true };
    // The idea is approved either way: a run that could not start shows on the page, with a way to start it again.
    await startWriting(brand.id, user.id).catch((e: unknown) => console.error("[brands] could not start writing:", e));
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** Nothing has to be written for a spec ad, so it is ready at once. When that fails, the run that writes scripts does it. */
async function madeReady(brand: Brand, item: BrandItem, actor: string): Promise<boolean> {
  try {
    await readyAd(brandDeps().stores.scripts, { brand, item, actor });
    return true;
  } catch (e) {
    console.error("[brands] could not make the ad ready:", e);
    return false;
  }
}

async function saveNote(itemId: string, note: string): Promise<void> {
  const text = note.trim();
  if (text.length > MAX_NOTE) throw new UserError(`Keep it under ${MAX_NOTE} characters.`);
  const { error } = await createAdminClient().from("brand_items").update({ founder_note: text }).eq("id", itemId).in("status", ["idea", "saved"]);
  if (error) throw new Error(`could not save the note: ${error.message}`);
}

export async function rejectOne(brandId: string, itemId: string): Promise<ActionResult> {
  try {
    const { brand, item } = await itemOrThrow(brandId, itemId);
    await rejectIdea(brandDeps().stores.ideas, item.id);
    refresh(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** "Save for later". What was already typed in the founder's note is kept with it. */
export async function saveOne(brandId: string, itemId: string, founderNote?: string): Promise<ActionResult> {
  try {
    const { brand, item } = await itemOrThrow(brandId, itemId);
    if (founderNote !== undefined) await saveNote(item.id, founderNote);
    await saveIdea(brandDeps().stores.ideas, item.id).catch((e: unknown) => {
      if (e instanceof Error && e.message.includes(STATUS_CHECK)) throw new UserError("The database needs its latest update before ideas can be saved. Run the newest file in supabase/migrations.");
      throw e;
    });
    refresh(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** "Undo" after a rejection or after saving for later: the idea goes back to where it was. */
export async function undoDecision(brandId: string, itemId: string, wasSaved: boolean): Promise<ActionResult> {
  try {
    const { brand, item } = await itemOrThrow(brandId, itemId);
    await restoreIdea(brandDeps().stores.ideas, item.id, wasSaved === true ? "saved" : "idea");
    refresh(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

function resultsFrom(raw: ResultsFile): VideoResults {
  const file = ResultsFileSchema.safeParse(raw);
  if (!file.success) throw new UserError(file.error.issues[0]?.message ?? "That file could not be read.");
  let videos: VideoResults["videos"];
  try {
    ({ videos } = parseResultsCsv(file.data.csv));
  } catch (e) {
    throw new UserError(e instanceof Error ? e.message : "That file could not be read.");
  }
  const parsed = VideoResultsSchema.safeParse({ channel: file.data.channel, videos });
  if (!parsed.success) throw new UserError(videos.length === 0 ? "No video in that file has both a title and views." : `That file could not be used: ${parsed.error.issues[0]?.message ?? "check its columns"}.`);
  return parsed.data;
}


/** Keeps the results of videos posted elsewhere, for the writer to learn from until this brand has posts of its own. */
export async function saveResults(brandId: string, file: ResultsFile): Promise<ActionResult> {
  try {
    const { brand } = await brandOrThrow(brandId);
    const { error } = await createAdminClient().from("brands").update({ past_results: resultsFrom(file) }).eq("id", brand.id);
    if (error) throw new Error(`could not save the results: ${error.message}`);
    refresh(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
