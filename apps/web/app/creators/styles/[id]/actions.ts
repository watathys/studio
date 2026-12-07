"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import {
  CREATOR_PROOFS_BUCKET,
  IdSchema,
  MAX_PROOF_BYTES,
  ViewProofInputSchema,
} from "@lore/shared";
import { failResult as fail, UserError, type ActionResult } from "@/lib/action-helpers";
import { getUser, loadCreator } from "@/lib/creators/session";
import { storedSize } from "@/lib/creators/storage";
import { createAdminClient } from "@/lib/supabase/admin";

const EXTENSIONS: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

/** The signed-in approved creator who owns this style. */
async function ownStyle(styleIdRaw: string) {
  const styleId = IdSchema.parse(styleIdRaw);
  const { supabase, user } = await getUser();
  if (!user) throw new UserError("Please sign in again.");
  const creator = await loadCreator(supabase, user.id);
  if (!creator || creator.status !== "approved") throw new UserError("Your application has not been approved yet.");
  const admin = createAdminClient();
  const { data: style, error } = await admin.from("styles").select("id, creator_id").eq("id", styleId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!style || style.creator_id !== user.id) throw new UserError("Style not found.");
  return { admin, user, styleId };
}

/** Optional first step of a views claim: an upload link for one screenshot (png, jpg or webp) in the creator's folder. */
export async function startProofScreenshotAction(
  styleIdRaw: string,
  contentType: string,
  bytes: number,
): Promise<ActionResult<{ path: string; token: string }>> {
  try {
    const { admin, user } = await ownStyle(styleIdRaw);
    const ext = EXTENSIONS[contentType];
    if (!ext) throw new UserError("Use a PNG, JPG or WebP screenshot.");
    if (!Number.isInteger(bytes) || bytes < 1 || bytes > MAX_PROOF_BYTES) {
      throw new UserError(`The screenshot must be under ${MAX_PROOF_BYTES / 1024 / 1024} MB.`);
    }
    const path = `${user.id}/${randomUUID()}/shot.${ext}`;
    const { data, error } = await admin.storage.from(CREATOR_PROOFS_BUCKET).createSignedUploadUrl(path);
    if (error || !data) throw new Error(error?.message ?? "could not sign the upload");
    return { ok: true, path, token: data.token };
  } catch (e) {
    return fail(e);
  }
}

/**
 * Sends a views claim for the reviewer to check. Nothing is shown on the public page until they verify it.
 * `screenshotPath` is what `startProofScreenshotAction` returned (or null).
 */
export async function submitViewProofAction(
  styleIdRaw: string,
  raw: unknown,
  screenshotPath: string | null,
): Promise<ActionResult> {
  try {
    const parsed = ViewProofInputSchema.safeParse(raw);
    if (!parsed.success) throw new UserError(parsed.error.issues[0]?.message ?? "Check the form and try again.");
    const { admin, user, styleId } = await ownStyle(styleIdRaw);
    if (!parsed.data.evidence_url && !screenshotPath) {
      throw new UserError("Add a link to where the views show, a screenshot, or both.");
    }
    if (screenshotPath) {
      // Must be a file this creator was handed an upload link for.
      if (!new RegExp(`^${user.id}/[0-9a-f-]{36}/shot\\.(png|jpg|webp)$`).test(screenshotPath)) {
        throw new UserError("That screenshot is not valid. Upload it again.");
      }
      if (!(await storedSize(CREATOR_PROOFS_BUCKET, screenshotPath))) {
        throw new UserError("The screenshot did not arrive. Please try again.");
      }
    }

    const { data: pending, error: pendingError } = await admin
      .from("style_view_proofs")
      .select("id")
      .eq("style_id", styleId)
      .eq("status", "pending")
      .limit(1);
    if (pendingError) throw new Error(pendingError.message);
    if (pending?.length) throw new UserError("You already have a claim waiting to be checked.");

    const { error } = await admin.from("style_view_proofs").insert({
      style_id: styleId,
      creator_id: user.id,
      claimed_views: parsed.data.claimed_views,
      evidence_url: parsed.data.evidence_url,
      screenshot_path: screenshotPath,
      note: parsed.data.note,
    });
    if (error) throw new Error(error.message);
    revalidatePath(`/creators/styles/${styleId}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
