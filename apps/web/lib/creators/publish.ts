import "server-only";
import {
  STYLE_PREVIEWS_BUCKET,
  STYLE_REFERENCE_BUCKET,
  STYLE_SUBMISSIONS_BUCKET,
  StylePackDataSchema,
  planPublish,
  type CopyPlan,
} from "@lore/shared";
import { UserError } from "@/lib/action-helpers";
import { createAdminClient } from "@/lib/supabase/admin";

type Admin = ReturnType<typeof createAdminClient>;

async function copyFile(admin: Admin, toBucket: string, c: CopyPlan) {
  const { data, error } = await admin.storage.from(STYLE_SUBMISSIONS_BUCKET).download(c.from);
  if (error || !data) throw new Error(`could not read ${c.from}: ${error?.message ?? "missing"}`);
  const { error: uploadError } = await admin.storage
    .from(toBucket)
    .upload(c.to, await data.arrayBuffer(), { contentType: c.contentType, upsert: true });
  if (uploadError) throw new Error(`could not write ${c.to}: ${uploadError.message}`);
}

/**
 * Approves a submission that is in review: copies its previews out of the private bucket, records the version
 * (catalog, guide, reference frames) and puts the style live. The submission is marked approved LAST, so if
 * anything fails the reviewer simply presses approve again: every step can be repeated.
 */
export async function publishSubmission(submissionId: string, reviewerId: string, note: string | null) {
  const admin = createAdminClient();
  const { data: sub, error } = await admin
    .from("style_submissions")
    .select("id, style_id, creator_id, version, status, pack_data, preview_path, sample_paths, reference_paths")
    .eq("id", submissionId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!sub) throw new UserError("Submission not found.");
  if (sub.status !== "in_review") throw new UserError("Only a pack that is in review can be approved.");

  const pack = StylePackDataSchema.safeParse(sub.pack_data);
  if (!pack.success) throw new UserError("This pack has no valid catalog. Ask the creator to upload it again.");

  const { data: style, error: styleError } = await admin
    .from("styles")
    .select("id, slug, creator_id")
    .eq("id", sub.style_id)
    .maybeSingle();
  if (styleError) throw new Error(styleError.message);
  if (!style || style.creator_id !== sub.creator_id) throw new UserError("Style not found.");
  if (pack.data.slug !== style.slug) throw new UserError("The pack's slug does not match its style.");

  const plan = planPublish({
    creatorId: sub.creator_id,
    submissionId: sub.id,
    styleSlug: style.slug,
    version: sub.version,
    samplePaths: sub.sample_paths,
    previewPath: sub.preview_path,
    referencePaths: sub.reference_paths,
  });

  for (const c of plan.stills) await copyFile(admin, STYLE_PREVIEWS_BUCKET, c);
  if (plan.preview) await copyFile(admin, STYLE_PREVIEWS_BUCKET, plan.preview);
  for (const c of plan.references) await copyFile(admin, STYLE_REFERENCE_BUCKET, c);

  const { error: versionError } = await admin.from("style_versions").upsert(
    {
      style_id: style.id,
      version: sub.version,
      catalog: pack.data.catalog,
      guide_md: pack.data.guideMd,
      reference_frames: plan.references.map((c) => c.to),
    },
    { onConflict: "style_id,version" },
  );
  if (versionError) throw new Error(versionError.message);

  const live: { status: "live"; stills: string[]; preview_url?: string } = {
    status: "live",
    stills: plan.stills.map((c) => c.to),
  };
  if (plan.preview) {
    live.preview_url = admin.storage.from(STYLE_PREVIEWS_BUCKET).getPublicUrl(plan.preview.to).data.publicUrl;
  }
  // `styles` is updated with the service role: creators cannot set `live` or `stills` themselves.
  const { error: liveError } = await admin.from("styles").update(live).eq("id", style.id);
  if (liveError) throw new Error(liveError.message);

  const { error: doneError } = await admin
    .from("style_submissions")
    .update({ status: "approved", reviewed_by: reviewerId, reviewed_at: new Date().toISOString(), review_note: note })
    .eq("id", sub.id)
    .eq("status", "in_review");
  if (doneError) throw new Error(doneError.message);
  return { styleId: style.id, slug: style.slug };
}
