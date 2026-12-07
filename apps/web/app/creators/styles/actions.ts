"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import {
  IdSchema,
  MAX_PACK_BYTES,
  PARTNER_TERMS_VERSION,
  STYLE_SUBMISSIONS_BUCKET,
  NewStyleSchema,
  submissionIsOpen,
  submissionPaths,
  SubmissionStatusSchema,
} from "@lore/shared";
import { failResult as fail, UserError, type ActionResult } from "@/lib/action-helpers";
import { getUser, loadAcceptance, loadCreator } from "@/lib/creators/session";
import { storedSize } from "@/lib/creators/storage";
import { createAdminClient } from "@/lib/supabase/admin";

/** An upload that never finished stops blocking the creator after this long. */
const STALE_UPLOAD_MS = 15 * 60 * 1000;

/** The signed-in, approved creator who has accepted the CURRENT terms. Anything else throws a message for them. */
async function approvedCreator() {
  const { supabase, user } = await getUser();
  if (!user) throw new UserError("Please sign in again.");
  const creator = await loadCreator(supabase, user.id);
  if (!creator || creator.status !== "approved") throw new UserError("Your application has not been approved yet.");
  const acceptance = await loadAcceptance(user.id, PARTNER_TERMS_VERSION);
  if (!acceptance) throw new UserError("Accept the partner terms first.");
  return { supabase, user, creator, acceptance };
}

/** Makes an empty style (draft). Done with the service role because the deal's revenue share is the server's to set. */
export async function createStyleAction(raw: unknown): Promise<ActionResult<{ styleId: string }>> {
  try {
    const parsed = NewStyleSchema.safeParse(raw);
    if (!parsed.success) throw new UserError(parsed.error.issues[0]?.message ?? "Check the form and try again.");
    const { user, acceptance } = await approvedCreator();

    const { data, error } = await createAdminClient()
      .from("styles")
      .insert({
        ...parsed.data,
        creator_id: user.id,
        status: "draft",
        revenue_share: acceptance.revenue_share,
      })
      .select("id")
      .single();
    if (error) {
      if (error.code === "23505") throw new UserError("A style with that web address exists. Pick another.");
      throw new Error(error.message);
    }
    revalidatePath("/creators/styles");
    return { ok: true, styleId: data.id };
  } catch (e) {
    return fail(e);
  }
}

/**
 * Step 1 of an upload: makes the submission row and a one-time upload link for exactly one file in the creator's own
 * folder. The browser then sends the zip straight to storage (it can be big), and calls `finishUploadAction`.
 */
export async function startUploadAction(
  styleIdRaw: string,
  bytes: number,
): Promise<ActionResult<{ submissionId: string; path: string; token: string }>> {
  try {
    const styleId = IdSchema.parse(styleIdRaw);
    if (!Number.isInteger(bytes) || bytes < 1) throw new UserError("That file is empty.");
    if (bytes > MAX_PACK_BYTES) throw new UserError(`The zip must be under ${MAX_PACK_BYTES / 1024 / 1024} MB.`);
    const { user, acceptance } = await approvedCreator();
    const admin = createAdminClient();

    const { data: style, error: styleError } = await admin
      .from("styles")
      .select("id, creator_id")
      .eq("id", styleId)
      .maybeSingle();
    if (styleError) throw new Error(styleError.message);
    if (!style || style.creator_id !== user.id) throw new UserError("Style not found.");

    const { data: existing, error: listError } = await admin
      .from("style_submissions")
      .select("id, version, status, created_at")
      .eq("style_id", styleId)
      .order("version", { ascending: false });
    if (listError) throw new Error(listError.message);

    for (const s of existing ?? []) {
      const status = SubmissionStatusSchema.parse(s.status);
      if (!submissionIsOpen(status)) continue;
      const abandoned = status === "uploading" && Date.now() - Date.parse(s.created_at) > STALE_UPLOAD_MS;
      if (!abandoned) {
        throw new UserError(
          status === "in_review"
            ? "Your last version is waiting for review. You can upload another once it has been reviewed."
            : "Your last version is still being uploaded or checked.",
        );
      }
      await admin
        .from("style_submissions")
        .update({ status: "failed", error: "The upload never finished." })
        .eq("id", s.id)
        .eq("status", "uploading");
    }

    const submissionId = randomUUID();
    const paths = submissionPaths(user.id, submissionId);
    const { error: insertError } = await admin.from("style_submissions").insert({
      id: submissionId,
      style_id: styleId,
      creator_id: user.id,
      acceptance_id: acceptance.id,
      version: (existing?.[0]?.version ?? 0) + 1,
      status: "uploading",
      archive_path: paths.archive,
    });
    if (insertError) {
      if (insertError.code === "23505") throw new UserError("Another upload just started. Try again in a moment.");
      throw new Error(insertError.message);
    }

    const { data: signed, error: signError } = await admin.storage
      .from(STYLE_SUBMISSIONS_BUCKET)
      .createSignedUploadUrl(paths.archive);
    if (signError || !signed) throw new Error(signError?.message ?? "could not sign the upload");
    return { ok: true, submissionId, path: paths.archive, token: signed.token };
  } catch (e) {
    return fail(e);
  }
}

/** Step 2: the file is in storage. Checks it really is, then queues it for the checker. */
export async function finishUploadAction(submissionIdRaw: string): Promise<ActionResult> {
  try {
    const submissionId = IdSchema.parse(submissionIdRaw);
    const { user } = await approvedCreator();
    const admin = createAdminClient();

    const { data: sub, error } = await admin
      .from("style_submissions")
      .select("id, style_id, creator_id, status, archive_path")
      .eq("id", submissionId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!sub || sub.creator_id !== user.id) throw new UserError("Upload not found.");
    if (sub.status !== "uploading") return { ok: true }; // already queued: a double click

    const size = await storedSize(STYLE_SUBMISSIONS_BUCKET, sub.archive_path);
    if (!size) throw new UserError("The upload did not arrive. Please try again.");
    if (size > MAX_PACK_BYTES) throw new UserError("The zip is too big.");

    const { error: updateError } = await admin
      .from("style_submissions")
      .update({ status: "queued", archive_bytes: size, error: null })
      .eq("id", submissionId)
      .eq("status", "uploading");
    if (updateError) throw new Error(updateError.message);
    revalidatePath(`/creators/styles/${sub.style_id}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
