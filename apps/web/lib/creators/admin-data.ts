import "server-only";
import {
  CREATOR_PROOFS_BUCKET,
  CreatorProfileSchema,
  STYLE_SUBMISSIONS_BUCKET,
  StylePackDataSchema,
  SubmissionStatusSchema,
  type CreatorProfile,
  type StylePackData,
  type SubmissionStatus,
} from "@lore/shared";
import { createAdminClient } from "@/lib/supabase/admin";
import { findingsOf, type CheckView } from "@/lib/creators/data";
import { CheckNameSchema, CheckStatusSchema } from "@lore/shared";
import { signedUrls } from "@/lib/creators/storage";

const CREATOR_COLUMNS =
  "profile_id, handle, public_name, bio, links, pitch, portfolio_url, status, review_note, reviewed_at, created_at, updated_at";

export type QueueData = {
  applications: CreatorProfile[];
  packs: { id: string; version: number; styleName: string; creatorName: string; created_at: string; failedChecks: number; warnChecks: number }[];
  proofs: {
    id: string;
    styleName: string;
    styleSlug: string;
    creatorName: string;
    claimed_views: number;
    evidence_url: string | null;
    note: string;
    screenshotUrl: string | null;
    created_at: string;
  }[];
};

/** Everything waiting for a reviewer, oldest first. Service role: the caller has already been checked as a reviewer. */
export async function loadQueue(): Promise<QueueData> {
  const admin = createAdminClient();
  const [apps, subs, proofs] = await Promise.all([
    admin.from("creator_profiles").select(CREATOR_COLUMNS).eq("status", "applied").order("created_at"),
    admin
      .from("style_submissions")
      .select("id, version, style_id, creator_id, created_at")
      .eq("status", "in_review")
      .order("created_at"),
    admin
      .from("style_view_proofs")
      .select("id, style_id, creator_id, claimed_views, evidence_url, screenshot_path, note, created_at")
      .eq("status", "pending")
      .order("created_at"),
  ]);
  for (const r of [apps, subs, proofs]) if (r.error) throw new Error(`queue query failed: ${r.error.message}`);

  const styleIds = [...new Set([...(subs.data ?? []).map((s) => s.style_id), ...(proofs.data ?? []).map((p) => p.style_id)])];
  const creatorIds = [...new Set([...(subs.data ?? []).map((s) => s.creator_id), ...(proofs.data ?? []).map((p) => p.creator_id)])];
  const [styles, creators, checks] = await Promise.all([
    styleIds.length ? admin.from("styles").select("id, name, slug").in("id", styleIds) : { data: [], error: null },
    creatorIds.length ? admin.from("creator_profiles").select("profile_id, public_name").in("profile_id", creatorIds) : { data: [], error: null },
    subs.data?.length
      ? admin.from("style_checks").select("submission_id, status").in("submission_id", subs.data.map((s) => s.id))
      : { data: [], error: null },
  ]);
  for (const r of [styles, creators, checks]) if (r.error) throw new Error(`queue query failed: ${r.error.message}`);
  const styleById = new Map((styles.data ?? []).map((s) => [s.id, s]));
  const creatorName = new Map((creators.data ?? []).map((c) => [c.profile_id, c.public_name]));

  const shots = await signedUrls(
    CREATOR_PROOFS_BUCKET,
    (proofs.data ?? []).flatMap((p) => (p.screenshot_path ? [p.screenshot_path] : [])),
  );

  return {
    applications: (apps.data ?? []).map((a) => CreatorProfileSchema.parse(a)),
    packs: (subs.data ?? []).map((s) => ({
      id: s.id,
      version: s.version,
      styleName: styleById.get(s.style_id)?.name ?? "(deleted)",
      creatorName: creatorName.get(s.creator_id) ?? "(unknown)",
      created_at: s.created_at,
      failedChecks: (checks.data ?? []).filter((c) => c.submission_id === s.id && c.status === "failed").length,
      warnChecks: (checks.data ?? []).filter((c) => c.submission_id === s.id && c.status === "warn").length,
    })),
    proofs: (proofs.data ?? []).map((p) => ({
      id: p.id,
      styleName: styleById.get(p.style_id)?.name ?? "(deleted)",
      styleSlug: styleById.get(p.style_id)?.slug ?? "",
      creatorName: creatorName.get(p.creator_id) ?? "(unknown)",
      claimed_views: p.claimed_views,
      evidence_url: p.evidence_url,
      note: p.note,
      screenshotUrl: p.screenshot_path ? (shots.get(p.screenshot_path) ?? null) : null,
      created_at: p.created_at,
    })),
  };
}

export type PackReview = {
  id: string;
  version: number;
  status: SubmissionStatus;
  created_at: string;
  error: string | null;
  review_note: string | null;
  style: { id: string; name: string; slug: string; kind: string; live: boolean };
  creator: CreatorProfile;
  pack: StylePackData | null;
  checks: CheckView[];
  stills: string[];
  previewUrl: string | null;
  referenceUrls: string[];
};

export async function loadPackReview(id: string): Promise<PackReview | null> {
  const admin = createAdminClient();
  const { data: s, error } = await admin
    .from("style_submissions")
    .select("id, version, status, created_at, error, review_note, style_id, creator_id, pack_data, sample_paths, preview_path, reference_paths")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`submission query failed: ${error.message}`);
  if (!s) return null;

  const [style, creator, checks] = await Promise.all([
    admin.from("styles").select("id, name, slug, kind, status").eq("id", s.style_id).single(),
    admin.from("creator_profiles").select(CREATOR_COLUMNS).eq("profile_id", s.creator_id).single(),
    admin.from("style_checks").select("name, status, summary, detail").eq("submission_id", s.id),
  ]);
  if (style.error) throw new Error(style.error.message);
  if (creator.error) throw new Error(creator.error.message);
  if (checks.error) throw new Error(checks.error.message);

  const paths = [...s.sample_paths, ...s.reference_paths, ...(s.preview_path ? [s.preview_path] : [])];
  const urls = await signedUrls(STYLE_SUBMISSIONS_BUCKET, paths);
  const pack = StylePackDataSchema.safeParse(s.pack_data);
  const order = ["manifest", "static", "build", "render", "logos"];

  return {
    id: s.id,
    version: s.version,
    status: SubmissionStatusSchema.parse(s.status),
    created_at: s.created_at,
    error: s.error,
    review_note: s.review_note,
    style: { id: style.data.id, name: style.data.name, slug: style.data.slug, kind: style.data.kind, live: style.data.status === "live" },
    creator: CreatorProfileSchema.parse(creator.data),
    pack: pack.success ? pack.data : null,
    checks: checks.data
      .map((c) => ({
        name: CheckNameSchema.parse(c.name),
        status: CheckStatusSchema.parse(c.status),
        summary: c.summary,
        findings: findingsOf(c.detail),
      }))
      .sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name)),
    stills: s.sample_paths.flatMap((p) => urls.get(p) ?? []),
    previewUrl: s.preview_path ? (urls.get(s.preview_path) ?? null) : null,
    referenceUrls: s.reference_paths.flatMap((p) => urls.get(p) ?? []),
  };
}
