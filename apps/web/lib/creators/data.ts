import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  CheckFindingSchema,
  CheckNameSchema,
  CheckStatusSchema,
  STYLE_SUBMISSIONS_BUCKET,
  SubmissionStatusSchema,
  type CheckFinding,
  type CheckName,
  type CheckStatus,
  type Database,
  type SubmissionStatus,
} from "@lore/shared";
import { signedUrls } from "@/lib/creators/storage";

type Db = SupabaseClient<Database>;

export type StyleRow = {
  id: string;
  slug: string;
  name: string;
  kind: "2d" | "3d";
  status: "draft" | "review" | "live";
  views_claimed: number | null;
  views_verified: boolean;
  created_at: string;
};

const STYLE_COLUMNS = "id, slug, name, kind, status, views_claimed, views_verified, created_at";

export type CheckView = { name: CheckName; status: CheckStatus; summary: string; findings: CheckFinding[] };

export type SubmissionView = {
  id: string;
  version: number;
  status: SubmissionStatus;
  created_at: string;
  error: string | null;
  review_note: string | null;
  checks: CheckView[];
  /** Signed links to the rendered sample frames, only while the pack is waiting for or past review. */
  stills: string[];
  previewUrl: string | null;
};

const CHECK_ORDER: CheckName[] = ["manifest", "static", "build", "render", "logos"];

export function findingsOf(detail: unknown): CheckFinding[] {
  if (!Array.isArray(detail)) return [];
  return detail.flatMap((d) => {
    const r = CheckFindingSchema.safeParse(d);
    return r.success ? [r.data] : [];
  });
}

/** The creator's own styles, newest first (RLS: only their own, plus anything live). */
export async function loadMyStyles(supabase: Db, userId: string): Promise<(StyleRow & { latest: SubmissionStatus | null })[]> {
  const { data, error } = await supabase
    .from("styles")
    .select(STYLE_COLUMNS)
    .eq("creator_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`styles query failed: ${error.message}`);
  const styles = data as StyleRow[];
  if (!styles.length) return [];

  const { data: subs, error: subError } = await supabase
    .from("style_submissions")
    .select("style_id, status, version")
    .in("style_id", styles.map((s) => s.id))
    .order("version", { ascending: false });
  if (subError) throw new Error(`submissions query failed: ${subError.message}`);
  const latest = new Map<string, SubmissionStatus>();
  for (const s of subs ?? []) if (!latest.has(s.style_id)) latest.set(s.style_id, SubmissionStatusSchema.parse(s.status));
  return styles.map((s) => ({ ...s, latest: latest.get(s.id) ?? null }));
}

export async function loadMyStyle(supabase: Db, userId: string, styleId: string): Promise<StyleRow | null> {
  const { data, error } = await supabase
    .from("styles")
    .select(STYLE_COLUMNS)
    .eq("id", styleId)
    .eq("creator_id", userId)
    .maybeSingle();
  if (error) throw new Error(`style query failed: ${error.message}`);
  return (data as StyleRow | null) ?? null;
}

/** A style's submissions, newest version first, each with its checks. Files come back as short-lived signed links. */
export async function loadSubmissions(supabase: Db, styleId: string): Promise<SubmissionView[]> {
  const { data, error } = await supabase
    .from("style_submissions")
    .select("id, version, status, created_at, error, review_note, sample_paths, preview_path")
    .eq("style_id", styleId)
    .order("version", { ascending: false })
    .limit(20);
  if (error) throw new Error(`submissions query failed: ${error.message}`);
  const subs = data ?? [];
  if (!subs.length) return [];

  const { data: checks, error: checkError } = await supabase
    .from("style_checks")
    .select("submission_id, name, status, summary, detail")
    .in("submission_id", subs.map((s) => s.id));
  if (checkError) throw new Error(`checks query failed: ${checkError.message}`);

  // Sign only what is shown: the newest few submissions' frames.
  const shown = subs.slice(0, 3);
  const wanted = shown.flatMap((s) => [...s.sample_paths.slice(0, 6), ...(s.preview_path ? [s.preview_path] : [])]);
  const urls = await signedUrls(STYLE_SUBMISSIONS_BUCKET, wanted);

  return subs.map((s, i) => ({
    id: s.id,
    version: s.version,
    status: SubmissionStatusSchema.parse(s.status),
    created_at: s.created_at,
    error: s.error,
    review_note: s.review_note,
    checks: (checks ?? [])
      .filter((c) => c.submission_id === s.id)
      .map((c) => ({
        name: CheckNameSchema.parse(c.name),
        status: CheckStatusSchema.parse(c.status),
        summary: c.summary,
        findings: findingsOf(c.detail),
      }))
      .sort((a, b) => CHECK_ORDER.indexOf(a.name) - CHECK_ORDER.indexOf(b.name)),
    stills: i < 3 ? s.sample_paths.slice(0, 6).flatMap((p) => urls.get(p) ?? []) : [],
    previewUrl: i < 3 && s.preview_path ? (urls.get(s.preview_path) ?? null) : null,
  }));
}

export type ProofRow = {
  id: string;
  claimed_views: number;
  evidence_url: string | null;
  status: "pending" | "verified" | "rejected";
  reviewer_note: string | null;
  created_at: string;
};

export async function loadProofs(supabase: Db, styleId: string): Promise<ProofRow[]> {
  const { data, error } = await supabase
    .from("style_view_proofs")
    .select("id, claimed_views, evidence_url, status, reviewer_note, created_at")
    .eq("style_id", styleId)
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) throw new Error(`proofs query failed: ${error.message}`);
  return data as ProofRow[];
}
