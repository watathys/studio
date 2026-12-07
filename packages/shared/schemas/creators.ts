import { z } from "zod";
import { Id, JsonValue, Timestamp } from "./db/common";
import { StylePackDataSchema } from "./stylepack";
import { StyleKindSchema } from "./style";

// ---------------------------------------------------------------- constants --

/** Bump when the partner terms text changes: creators then accept again before their next upload. */
export const PARTNER_TERMS_VERSION = "2026-12-04";
/** The creator's cut of net revenue from videos made in their style (0.3 = 30%). Stored per creator when they accept. */
export const DEFAULT_CREATOR_SHARE = 0.3;
/** Payouts below this stay unpaid and carry over to the next month. */
export const MIN_PAYOUT_CENTS = 1_000;
/** Biggest pack zip a creator may upload. */
export const MAX_PACK_BYTES = 50 * 1024 * 1024;
/** Biggest proof screenshot. */
export const MAX_PROOF_BYTES = 8 * 1024 * 1024;

/** Storage buckets (see the creators migration). */
export const STYLE_SUBMISSIONS_BUCKET = "style-submissions";
export const CREATOR_PROOFS_BUCKET = "creator-proofs";
/** Public: written only when a pack is approved. */
export const STYLE_PREVIEWS_BUCKET = "style-previews";

/** Where things of one submission live in STYLE_SUBMISSIONS_BUCKET. Always under the creator's id and the submission's id. */
export const submissionPaths = (creatorId: string, submissionId: string) => {
  const base = `${creatorId}/${submissionId}`;
  return {
    base,
    archive: `${base}/pack.zip`,
    /** The built pack (what the render page loads). */
    bundle: `${base}/out/pack.js`,
    still: (file: string) => `${base}/out/${file}`,
    preview: `${base}/out/preview.mp4`,
    reference: (file: string) => `${base}/out/${file}`,
  };
};

/** Where an approved style's public previews live in STYLE_PREVIEWS_BUCKET. */
export const previewPath = (styleSlug: string, version: number, file: string) => `${styleSlug}/v${version}/${file}`;

// ----------------------------------------------------------- creator profile --

export const HandleSchema = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/, "3-30 characters: lowercase letters, digits and dashes");

/** Only web links: these are shown to the public, so `javascript:` and friends are refused. */
export const WebUrlSchema = z
  .url()
  .max(500)
  .refine((u) => /^https?:\/\//i.test(u), "must start with http:// or https://");

export const CreatorLinkSchema = z.object({
  label: z.string().trim().min(1).max(40),
  url: WebUrlSchema,
});
export const CreatorLinksSchema = z.array(CreatorLinkSchema).max(6);

export const CreatorStatusSchema = z.enum(["applied", "approved", "rejected", "suspended"]);

export const CreatorProfileSchema = z.object({
  profile_id: Id,
  handle: HandleSchema,
  public_name: z.string().min(1).max(80),
  bio: z.string().max(500),
  links: CreatorLinksSchema,
  pitch: z.string().min(20).max(2000),
  portfolio_url: z.string().max(500).nullable(),
  status: CreatorStatusSchema,
  review_note: z.string().max(2000).nullable(),
  reviewed_at: Timestamp.nullable(),
  created_at: Timestamp,
  updated_at: Timestamp,
});

export type CreatorProfile = z.infer<typeof CreatorProfileSchema>;

/** What the apply form sends. */
export const CreatorApplicationSchema = z.object({
  handle: HandleSchema,
  public_name: z.string().trim().min(1).max(80),
  pitch: z.string().trim().min(20, "Tell us a little more (20 characters or more)").max(2000),
  portfolio_url: WebUrlSchema.nullable(),
  bio: z.string().trim().max(500),
  links: CreatorLinksSchema,
});
export type CreatorApplication = z.infer<typeof CreatorApplicationSchema>;

export const PartnerTermsAcceptanceSchema = z.object({
  id: Id,
  profile_id: Id,
  terms_version: z.string().min(1).max(40),
  revenue_share: z.number().gt(0).max(1),
  owns_or_licenses: z.literal(true),
  accepted_at: Timestamp,
});

export type PartnerTermsAcceptance = z.infer<typeof PartnerTermsAcceptanceSchema>;

// --------------------------------------------------------------- submissions --

export const SubmissionStatusSchema = z.enum([
  "uploading",
  "queued",
  "checking",
  "failed",
  "in_review",
  "changes_requested",
  "rejected",
  "approved",
]);
export type SubmissionStatus = z.infer<typeof SubmissionStatusSchema>;

/** Still being worked on by the machine (the page refreshes itself). */
export const submissionIsBusy = (s: SubmissionStatus) => s === "uploading" || s === "queued" || s === "checking";
/** The creator may upload another version. */
export const submissionIsOpen = (s: SubmissionStatus) => submissionIsBusy(s) || s === "in_review";

export const CheckNameSchema = z.enum(["manifest", "static", "build", "render", "logos"]);
export type CheckName = z.infer<typeof CheckNameSchema>;
export const CheckStatusSchema = z.enum(["running", "passed", "warn", "failed", "skipped"]);
export type CheckStatus = z.infer<typeof CheckStatusSchema>;

export const CHECK_LABELS: Record<CheckName, string> = {
  manifest: "Manifest and catalog",
  static: "Files and code scan",
  build: "Build in the sandbox",
  render: "Render the 3 sample shot lists",
  logos: "Brand logo scan",
};

export const StyleSubmissionSchema = z.object({
  id: Id,
  style_id: Id,
  creator_id: Id,
  acceptance_id: Id,
  version: z.number().int().min(1),
  status: SubmissionStatusSchema,
  archive_path: z.string(),
  archive_bytes: z.number().int().positive().nullable(),
  pack_data: StylePackDataSchema.nullable(),
  manifest: JsonValue.nullable(),
  bundle_path: z.string().nullable(),
  preview_path: z.string().nullable(),
  sample_paths: z.array(z.string()),
  reference_paths: z.array(z.string()),
  error: z.string().max(2000).nullable(),
  review_note: z.string().max(2000).nullable(),
  reviewed_by: Id.nullable(),
  reviewed_at: Timestamp.nullable(),
  attempts: z.number().int().nonnegative(),
  locked_by: z.string().nullable(),
  heartbeat_at: Timestamp.nullable(),
  created_at: Timestamp,
  updated_at: Timestamp,
});
export type StyleSubmission = z.infer<typeof StyleSubmissionSchema>;

export const StyleCheckSchema = z.object({
  id: Id,
  submission_id: Id,
  name: CheckNameSchema,
  status: CheckStatusSchema,
  summary: z.string().max(2000),
  detail: JsonValue,
  created_at: Timestamp,
  updated_at: Timestamp,
});
export type StyleCheck = z.infer<typeof StyleCheckSchema>;

/** `detail` of a check: a list of findings the reviewer reads. */
export const CheckFindingSchema = z.object({
  level: z.enum(["error", "warn", "info"]),
  message: z.string().max(500),
  /** File in the pack, or the sample/frame, the finding is about. */
  where: z.string().max(300).optional(),
});
export type CheckFinding = z.infer<typeof CheckFindingSchema>;

// -------------------------------------------------------------------- proofs --

export const ProofStatusSchema = z.enum(["pending", "verified", "rejected"]);

export const StyleViewProofSchema = z.object({
  id: Id,
  style_id: Id,
  creator_id: Id,
  claimed_views: z.number().int().positive(),
  evidence_url: z.string().max(500).nullable(),
  screenshot_path: z.string().nullable(),
  note: z.string().max(1000),
  status: ProofStatusSchema,
  reviewer_note: z.string().max(1000).nullable(),
  reviewed_at: Timestamp.nullable(),
  created_at: Timestamp,
});

/** What the proof form sends. */
export const ViewProofInputSchema = z
  .object({
    claimed_views: z.coerce.number().int().min(1).max(100_000_000_000),
    evidence_url: WebUrlSchema.nullable(),
    note: z.string().trim().max(1000),
  });

// ------------------------------------------------------------------ payments --

export const PayoutAccountSchema = z.object({
  profile_id: Id,
  stripe_account_id: z.string().startsWith("acct_"),
  details_submitted: z.boolean(),
  payouts_enabled: z.boolean(),
  created_at: Timestamp,
  updated_at: Timestamp,
});

export const PayoutStatusSchema = z.enum(["pending", "paid", "failed"]);

export const CreatorPayoutSchema = z.object({
  id: Id,
  creator_id: Id,
  /** `YYYY-MM-01`, the month this payout covers. */
  period: z.string(),
  amount_cents: z.number().int().positive(),
  currency: z.string().length(3),
  status: PayoutStatusSchema,
  stripe_transfer_id: z.string().nullable(),
  error: z.string().max(1000).nullable(),
  created_at: Timestamp,
  paid_at: Timestamp.nullable(),
});
export type CreatorPayout = z.infer<typeof CreatorPayoutSchema>;

export const StyleEarningSchema = z.object({
  id: Id,
  style_id: Id,
  creator_id: Id,
  project_id: Id.nullable(),
  credit_ledger_id: Id.nullable(),
  credits: z.number().int(),
  gross_cents: z.number().int(),
  share: z.number().min(0).max(1),
  amount_cents: z.number().int(),
  status: z.enum(["accrued", "paid"]),
  payout_id: Id.nullable(),
  created_at: Timestamp,
});
export type StyleEarning = z.infer<typeof StyleEarningSchema>;

// --------------------------------------------------------------------- views --

/** View `style_pages`: everything the public page of a live style shows. */
export const StylePageSchema = z.object({
  id: Id,
  slug: z.string(),
  name: z.string(),
  kind: StyleKindSchema,
  preview_url: z.string().nullable(),
  stills: z.array(z.string()),
  created_at: Timestamp,
  creator_handle: z.string().nullable(),
  creator_name: z.string(),
  creator_bio: z.string().nullable(),
  creator_links: JsonValue,
  /** Finished videos made in this style. */
  videos: z.number().int().nonnegative(),
  /** Null until the reviewer has verified the creator's proof. */
  views_claimed: z.number().int().nonnegative().nullable(),
  views_verified: z.boolean(),
});
export type StylePage = z.infer<typeof StylePageSchema>;

/** View `creator_style_videos`: finished videos in the signed-in creator's styles (no titles, no owners). */
export const CreatorStyleVideoSchema = z.object({
  video_id: Id,
  style_id: Id,
  style_name: z.string(),
  format: z.enum(["story", "explainer", "howto", "brand"]),
  length_s: z.number().int(),
  status: z.string(),
  created_at: Timestamp,
  earned_cents: z.number().int(),
});
export type CreatorStyleVideo = z.infer<typeof CreatorStyleVideoSchema>;

/** View `creator_earnings_by_style`: the signed-in creator's totals per style, refunds already taken off. */
export const CreatorEarningsByStyleSchema = z.object({
  style_id: Id,
  style_name: z.string(),
  videos: z.number().int().nonnegative(),
  credits: z.number().int(),
  /** Earned and not yet paid out. */
  accrued_cents: z.number().int(),
  paid_cents: z.number().int(),
  /** Earned so far this month (UTC). */
  month_cents: z.number().int(),
});
export type CreatorEarningsByStyle = z.infer<typeof CreatorEarningsByStyleSchema>;

// ---------------------------------------------------------------------- money --

/** Whole cents as dollars: 1234 -> "$12.34". */
export const formatUsd = (cents: number) =>
  `${cents < 0 ? "-" : ""}$${(Math.abs(cents) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** `YYYY-MM-01` of the month BEFORE `now` (UTC): the month a payout run on the 5th covers. */
export function previousMonthPeriod(now: Date): string {
  const y = now.getUTCMonth() === 0 ? now.getUTCFullYear() - 1 : now.getUTCFullYear();
  const m = now.getUTCMonth() === 0 ? 12 : now.getUTCMonth();
  return `${y}-${String(m).padStart(2, "0")}-01`;
}
