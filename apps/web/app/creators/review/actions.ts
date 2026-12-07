"use server";

import { revalidatePath } from "next/cache";
import { IdSchema } from "@lore/shared";
import { failResult as fail, UserError, type ActionResult } from "@/lib/action-helpers";
import { publishSubmission } from "@/lib/creators/publish";
import { requireAdminAction } from "@/lib/creators/session";
import { createAdminClient } from "@/lib/supabase/admin";

const REVIEW_PATH = "/creators/review";

/** A reviewer's note: optional when saying yes, required when saying no or asking for changes. */
function noteFor(raw: unknown, required: boolean): string | null {
  const note = typeof raw === "string" ? raw.trim() : "";
  if (note.length > 2000) throw new UserError("Keep the note under 2000 characters.");
  if (required && note.length < 5) throw new UserError("Write a short note so the creator knows why.");
  return note || null;
}

export type ApplicationDecision = "approve" | "reject" | "suspend";

/** Approve, reject or suspend a creator's application. Every action here starts by checking the caller is a reviewer. */
export async function reviewApplicationAction(
  profileIdRaw: string,
  decision: ApplicationDecision,
  noteRaw: unknown,
): Promise<ActionResult> {
  try {
    await requireAdminAction();
    const profileId = IdSchema.parse(profileIdRaw);
    const statuses = { approve: "approved", reject: "rejected", suspend: "suspended" } as const;
    if (!Object.hasOwn(statuses, decision)) throw new UserError("Unknown decision.");
    const status = statuses[decision];
    const note = noteFor(noteRaw, decision !== "approve");
    const { error } = await createAdminClient()
      .from("creator_profiles")
      .update({ status, review_note: note, reviewed_at: new Date().toISOString() })
      .eq("profile_id", profileId);
    if (error) throw new Error(error.message);
    revalidatePath(REVIEW_PATH);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export type PackDecision = "approve" | "changes" | "reject";

/** Approve (puts the style live), ask for changes, or reject a pack that passed the automatic checks. */
export async function reviewPackAction(
  submissionIdRaw: string,
  decision: PackDecision,
  noteRaw: unknown,
): Promise<ActionResult> {
  try {
    const { user } = await requireAdminAction();
    const submissionId = IdSchema.parse(submissionIdRaw);
    if (!["approve", "changes", "reject"].includes(decision)) throw new UserError("Unknown decision.");
    const note = noteFor(noteRaw, decision !== "approve");

    if (decision === "approve") {
      const { slug } = await publishSubmission(submissionId, user.id, note);
      revalidatePath(`/styles/${slug}`);
      revalidatePath("/");
    } else {
      const status = decision === "changes" ? "changes_requested" : "rejected";
      const { data, error } = await createAdminClient()
        .from("style_submissions")
        .update({ status, review_note: note, reviewed_by: user.id, reviewed_at: new Date().toISOString() })
        .eq("id", submissionId)
        .eq("status", "in_review")
        .select("id");
      if (error) throw new Error(error.message);
      if (!data?.length) throw new UserError("Only a pack that is in review can be sent back.");
    }
    revalidatePath(REVIEW_PATH);
    revalidatePath(`${REVIEW_PATH}/packs/${submissionId}`);
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}

export type ProofDecision = "verify" | "reject";

/**
 * Verify a creator's views claim. Verifying is the ONLY way a views number reaches a style: it copies the claimed
 * count onto the style and sets `views_verified`, and the public views only ever show it when that flag is true.
 */
export async function reviewProofAction(
  proofIdRaw: string,
  decision: ProofDecision,
  noteRaw: unknown,
): Promise<ActionResult> {
  try {
    await requireAdminAction();
    const proofId = IdSchema.parse(proofIdRaw);
    if (decision !== "verify" && decision !== "reject") throw new UserError("Unknown decision.");
    const note = noteFor(noteRaw, decision === "reject");
    const admin = createAdminClient();

    const { data: proof, error } = await admin
      .from("style_view_proofs")
      .select("id, style_id, claimed_views, status")
      .eq("id", proofId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!proof) throw new UserError("Claim not found.");
    if (proof.status !== "pending") throw new UserError("This claim was already decided.");

    if (decision === "verify") {
      // The style first: if this fails the claim stays pending and can be retried.
      const { error: styleError } = await admin
        .from("styles")
        .update({ views_claimed: proof.claimed_views, views_verified: true })
        .eq("id", proof.style_id);
      if (styleError) throw new Error(styleError.message);
    }
    const { error: proofError } = await admin
      .from("style_view_proofs")
      .update({
        status: decision === "verify" ? "verified" : "rejected",
        reviewer_note: note,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", proofId)
      .eq("status", "pending");
    if (proofError) throw new Error(proofError.message);
    revalidatePath(REVIEW_PATH);
    revalidatePath("/styles", "layout");
    return { ok: true };
  } catch (e) {
    return fail(e);
  }
}
