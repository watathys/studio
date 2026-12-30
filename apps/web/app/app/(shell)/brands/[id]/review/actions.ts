"use server";

import { revalidatePath } from "next/cache";
import { makeFinal, requestChanges, retryVideo } from "@lore/brand";
import { CircleNoteSchema, IdSchema, isWholeFrame, MAX_REVISION_ROUNDS, NoteTextSchema, type CircleNoteInput, type ReviewNote } from "@lore/shared";
import { failResult as fail, UserError, type ActionResult } from "@/lib/action-helpers";
import { itemOrThrow } from "@/lib/brands/context";
import { retryDeps, reviewDeps } from "@/lib/brands/deps";
import { locateOnRender } from "@/lib/review/locate";

const refresh = (brandId: string) => revalidatePath(`/app/brands/${brandId}`, "layout");

/** "Regenerate": makes the video again with the founder's notes. Two rounds at most (the engine counts). */
export async function regenerate(brandId: string, itemId: string): Promise<ActionResult> {
  try {
    const { brand, item } = await itemOrThrow(brandId, itemId);
    await requestChanges(reviewDeps(), item.id);
    refresh(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** "Make the final": the full-size video, from the version in Review. It lands on the Calendar. */
export async function finish(brandId: string, itemId: string): Promise<ActionResult> {
  try {
    const { brand, item } = await itemOrThrow(brandId, itemId);
    await makeFinal(reviewDeps(), item.id);
    refresh(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** "Try again" on a video that could not be made: carries on from the last step that worked. */
export async function tryAgain(brandId: string, itemId: string): Promise<ActionResult> {
  try {
    const { brand, item } = await itemOrThrow(brandId, itemId);
    await retryVideo(retryDeps(), item.id);
    refresh(brand.id);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

/** The video, only while it waits in Review: notes on a version that is being replaced would be lost. */
async function videoInReview(brandId: string, itemId: string) {
  const ctx = await itemOrThrow(brandId, itemId);
  if (ctx.item.status !== "draft_ready" || !ctx.item.project_id) throw new UserError("This video is not in Review any more. Reload the page.");
  return { ...ctx, projectId: ctx.item.project_id };
}

/** Saves a circle with its note. Which shot and which thing it is about is worked out here, from the video's own plan. */
export async function addNote(brandId: string, itemId: string, at: CircleNoteInput, textRaw: string): Promise<ActionResult<{ note: ReviewNote }>> {
  try {
    const circle = CircleNoteSchema.safeParse(at);
    if (!circle.success) throw new UserError("Draw the circle again.");
    const text = NoteTextSchema.safeParse(textRaw);
    if (!text.success) throw new UserError(text.error.issues[0]?.message ?? "Write what should change.");
    const { supabase, item, projectId } = await videoInReview(brandId, itemId);
    if (item.revision_rounds >= MAX_REVISION_ROUNDS) throw new UserError("Both rounds of changes are used. Make the final now.");

    const { render, frame, x, y, w, h } = circle.data;
    const { data: mine } = await supabase.from("renders").select("id").eq("id", render).eq("project_id", projectId).maybeSingle();
    const hit = mine && (await locateOnRender(supabase, render, frame, x, y));
    if (!hit) throw new UserError("That video is not available any more. Reload the page.");

    const objectId = isWholeFrame({ w, h }) ? null : (hit.object?.id ?? null);
    const { data, error } = await supabase
      .from("revision_notes")
      .insert({ render_id: render, frame, x, y, w, h, shot_id: hit.shotId, object_id: objectId, note: text.data, kind: "pin" })
      .select("id, status, created_at")
      .single();
    if (error || !data) throw new Error(`save note failed: ${error?.message}`);
    const note: ReviewNote = { id: data.id, renderId: render, hook: hit.hook, frame, x, y, w, h, shotId: hit.shotId, objectId, note: text.data, kind: "pin", status: data.status, createdAt: data.created_at };
    return { ok: true, note };
  } catch (e) {
    return fail(e);
  }
}

export async function removeNote(brandId: string, itemId: string, noteId: string): Promise<ActionResult> {
  try {
    const { supabase, projectId } = await videoInReview(brandId, itemId);
    const { data: renders } = await supabase.from("renders").select("id").eq("project_id", projectId);
    const { error } = await supabase.from("revision_notes").delete().eq("id", IdSchema.parse(noteId)).in("render_id", (renders ?? []).map((r) => r.id)).eq("status", "open");
    if (error) throw new Error(`delete note failed: ${error.message}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
