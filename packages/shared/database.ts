import type { z } from "zod";
import { CreditLedgerRowSchema, PostMetricsDailyRowSchema, PostRowSchema, SocialAccountRowSchema } from "./schemas/db/social";
import { JobRowSchema } from "./schemas/db/jobs";
import { DrawingRowSchema, RenderRowSchema, RevisionNoteRowSchema, ShotListRowSchema, VoiceTakeRowSchema } from "./schemas/db/media";
import { HookRowSchema, ProjectSchema, ScriptRowSchema } from "./schemas/db/project";
import {
  ProfileSchema,
  WorkspaceMemberSchema,
  WorkspacePersonSchema,
  WorkspaceSchema,
} from "./schemas/db/profile";
import { MusicTrackRowSchema, SfxAssetRowSchema } from "./schemas/sound";
import { PushSubscriptionRowSchema, RenderShotRowSchema, ShotClipRowSchema } from "./schemas/render";
import {
  CreatorEarningsByStyleSchema,
  CreatorPayoutSchema,
  CreatorProfileSchema,
  CreatorStyleVideoSchema,
  PartnerTermsAcceptanceSchema,
  PayoutAccountSchema,
  StyleCheckSchema,
  StyleEarningSchema,
  StylePageSchema,
  StyleSubmissionSchema,
  StyleViewProofSchema,
} from "./schemas/creators";
import {
  BrandAccountSchema,
  BrandBriefRowSchema,
  BrandFindSchema,
  BrandItemSchema,
  BrandJobSchema,
  BrandReportSchema,
  BrandSchema,
  GithubInstallationSchema,
  ItemPostSchema,
  SocialAccountDailySchema,
} from "./schemas/brand";
import { BrandLoginSchema, SiteClipSchema } from "./schemas/site-clip";
import { StyleSchema, StyleSummarySchema, StyleVersionSchema } from "./schemas/style";
import { SavedVoiceRowSchema } from "./schemas/voice";
import { WaitlistRowSchema } from "./schemas/waitlist";

/**
 * The typed Supabase `Database`, derived from the zod schemas (the single
 * source of truth). `insertOptional` lists the columns that have a DB default
 * or are nullable, so they may be omitted on insert. A test applies the real
 * migrations to Postgres and fails if any table drifts from this file.
 */
type TableDef = { row: z.ZodObject; insertOptional: readonly string[] };

function defineTable<S extends z.ZodObject, const O extends readonly (keyof z.infer<S> & string)[]>(
  row: S,
  insertOptional: O,
) {
  return { row, insertOptional };
}

export const tableDefs = {
  profiles: defineTable(ProfileSchema, ["display_name", "plan", "credits", "is_admin", "created_at", "updated_at"]),
  workspaces: defineTable(WorkspaceSchema, ["id", "created_at"]),
  workspace_members: defineTable(WorkspaceMemberSchema, ["created_at"]),
  styles: defineTable(StyleSchema, [
    "id",
    "creator_id",
    "preview_url",
    "stills",
    "status",
    "revenue_share",
    "views_claimed",
    "views_verified",
    "created_at",
    "updated_at",
  ]),
  style_versions: defineTable(StyleVersionSchema, ["id", "catalog", "guide_md", "reference_frames", "created_at"]),
  projects: defineTable(ProjectSchema, [
    "id",
    "created_by",
    "idea",
    "style_version_id",
    "length_s",
    "voice_id",
    "status",
    "created_at",
    "updated_at",
  ]),
  scripts: defineTable(ScriptRowSchema, ["id", "body", "approved_at", "created_at"]),
  hooks: defineTable(HookRowSchema, ["id", "on_screen", "score", "approved", "created_at"]),
  voice_takes: defineTable(VoiceTakeRowSchema, ["id", "words", "created_at"]),
  shot_lists: defineTable(ShotListRowSchema, ["id", "note", "changes", "created_at"]),
  drawings: defineTable(DrawingRowSchema, ["id", "brand_id", "project_id", "shared", "uses", "created_at"]),
  renders: defineTable(RenderRowSchema, [
    "id",
    "hook_letter",
    "path",
    "status",
    "progress",
    "error",
    "created_at",
    "updated_at",
  ]),
  revision_notes: defineTable(RevisionNoteRowSchema, ["id", "object_id", "kind", "w", "h", "status", "created_by", "created_at"]),
  jobs: defineTable(JobRowSchema, [
    "id",
    "status",
    "attempts",
    "payload",
    "result",
    "created_at",
    "started_at",
    "finished_at",
    "locked_by",
    "heartbeat_at",
    "progress",
    "updated_at",
  ]),
  social_accounts: defineTable(SocialAccountRowSchema, ["id", "status", "created_at"]),
  posts: defineTable(PostRowSchema, ["id", "social_account_id", "is_trial", "posted_at"]),
  post_metrics_daily: defineTable(PostMetricsDailyRowSchema, ["views", "likes", "shares", "saves", "comments"]),
  credit_ledger: defineTable(CreditLedgerRowSchema, ["id", "project_id", "created_at"]),
  saved_voices: defineTable(SavedVoiceRowSchema, ["public_owner_id", "listing", "created_at"]),
  waitlist: defineTable(WaitlistRowSchema, ["id", "instagram_handle", "created_at"]),
  render_shots: defineTable(RenderShotRowSchema, ["id", "status", "thumb", "attempts", "qa", "error", "updated_at"]),
  shot_clips: defineTable(ShotClipRowSchema, ["thumb", "created_at", "last_used_at"]),
  push_subscriptions: defineTable(PushSubscriptionRowSchema, ["id", "user_agent", "created_at"]),
  sfx_assets: defineTable(SfxAssetRowSchema, []),
  music_tracks: defineTable(MusicTrackRowSchema, []),
  creator_profiles: defineTable(CreatorProfileSchema, [
    "bio",
    "links",
    "portfolio_url",
    "status",
    "review_note",
    "reviewed_at",
    "created_at",
    "updated_at",
  ]),
  partner_terms_acceptances: defineTable(PartnerTermsAcceptanceSchema, ["id", "accepted_at"]),
  style_submissions: defineTable(StyleSubmissionSchema, [
    "id",
    "status",
    "archive_bytes",
    "pack_data",
    "manifest",
    "bundle_path",
    "preview_path",
    "sample_paths",
    "reference_paths",
    "error",
    "review_note",
    "reviewed_by",
    "reviewed_at",
    "attempts",
    "locked_by",
    "heartbeat_at",
    "created_at",
    "updated_at",
  ]),
  style_checks: defineTable(StyleCheckSchema, ["id", "summary", "detail", "created_at", "updated_at"]),
  style_view_proofs: defineTable(StyleViewProofSchema, [
    "id",
    "evidence_url",
    "screenshot_path",
    "note",
    "status",
    "reviewer_note",
    "reviewed_at",
    "created_at",
  ]),
  creator_payout_accounts: defineTable(PayoutAccountSchema, ["details_submitted", "payouts_enabled", "created_at", "updated_at"]),
  creator_payouts: defineTable(CreatorPayoutSchema, ["id", "currency", "status", "stripe_transfer_id", "error", "created_at", "paid_at"]),
  style_earnings: defineTable(StyleEarningSchema, ["id", "project_id", "credit_ledger_id", "status", "payout_id", "created_at"]),
  github_installations: defineTable(GithubInstallationSchema, ["id", "created_at"]),
  brands: defineTable(BrandSchema, [
    "id",
    "github_installation_id",
    "github_repo",
    "style_version_id",
    "voice_id",
    "post_time",
    "timezone",
    "post_trial",
    "past_results",
    "created_at",
    "updated_at",
  ]),
  brand_briefs: defineTable(BrandBriefRowSchema, [
    "id",
    "sources",
    "reading_note",
    "status",
    "approved_by",
    "approved_at",
    "created_at",
    "updated_at",
  ]),
  brand_items: defineTable(BrandItemSchema, [
    "id",
    "purpose",
    "scheduled_for",
    "length_s",
    "founder_note",
    "status",
    "revision_rounds",
    "project_id",
    "chosen_hook",
    "hook_spoken",
    "hook_formula",
    "caption",
    "final_render_id",
    "final_started_at",
    "post_id",
    "note",
    "posted_at",
    "created_at",
    "updated_at",
  ]),
  brand_item_posts: defineTable(ItemPostSchema, [
    "id",
    "social_account_id",
    "status",
    "options",
    "publish_token",
    "attempts",
    "note",
    "post_id",
    "posted_at",
    "created_at",
    "updated_at",
  ]),
  brand_logins: defineTable(BrandLoginSchema, ["status", "created_at", "updated_at"]),
  site_clips: defineTable(SiteClipSchema, ["id", "project_id", "signed_in", "events", "uses", "removed_at", "created_at"]),
  brand_finds: defineTable(BrandFindSchema, ["id", "used_at", "created_at"]),
  brand_accounts: defineTable(BrandAccountSchema, ["created_at"]),
  brand_jobs: defineTable(BrandJobSchema, [
    "id",
    "status",
    "payload",
    "result",
    "error",
    "created_by",
    "created_at",
    "started_at",
    "finished_at",
  ]),
  brand_reports: defineTable(BrandReportSchema, ["id", "narrative", "created_at"]),
  social_account_daily: defineTable(SocialAccountDailySchema, []),
} satisfies Record<string, TableDef>;

/** Views, with the Row schema used to check them. */
export const viewDefs = {
  style_gallery: StyleSummarySchema,
  workspace_people: WorkspacePersonSchema,
  style_pages: StylePageSchema,
  creator_style_videos: CreatorStyleVideoSchema,
  creator_earnings_by_style: CreatorEarningsByStyleSchema,
} satisfies Record<string, z.ZodObject>;

type Simplify<T> = { [K in keyof T]: T[K] } & {};

type RowOf<D extends TableDef> = z.infer<D["row"]>;
type InsertOf<D extends TableDef> = Simplify<
  Omit<RowOf<D>, D["insertOptional"][number]> & Partial<Pick<RowOf<D>, D["insertOptional"][number]>>
>;

type Tables = {
  [K in keyof typeof tableDefs]: {
    Row: RowOf<(typeof tableDefs)[K]>;
    Insert: InsertOf<(typeof tableDefs)[K]>;
    Update: Partial<RowOf<(typeof tableDefs)[K]>>;
    Relationships: [];
  };
};

type Views = {
  [K in keyof typeof viewDefs]: { Row: z.infer<(typeof viewDefs)[K]>; Relationships: [] };
};

export type Database = {
  public: {
    Tables: Tables;
    Views: Views;
    Functions: {
      claim_job: {
        Args: { p_worker: string; p_types: string[]; p_style_kinds?: string[]; p_stale_seconds?: number; p_max_attempts?: number };
        Returns: Row<"jobs">[];
      };
      claim_style_submission: {
        Args: { p_worker: string; p_stale_seconds?: number; p_max_attempts?: number };
        Returns: Row<"style_submissions">[];
      };
      accrue_style_earnings: { Args: { p_credit_value_cents: number }; Returns: number };
      create_creator_payout: {
        Args: { p_creator: string; p_period: string; p_min_cents?: number };
        Returns: Row<"creator_payouts">[];
      };
      finish_creator_payout: { Args: { p_payout: string; p_transfer_id: string }; Returns: undefined };
      creators_owed: { Args: Record<string, never>; Returns: string[] };
      claim_brand_post: { Args: { p_post: string; p_stale_before: string }; Returns: Row<"brand_item_posts">[] };
      schedule_brand_item: { Args: { p_item: string; p_when: string; p_posts: z.infer<typeof ItemPostSchema>["options"] }; Returns: boolean };
      unschedule_brand_item: { Args: { p_item: string }; Returns: boolean };
      link_brand_account: { Args: { p_brand: string; p_account: string }; Returns: string | null };
      unlink_brand_account: { Args: { p_brand: string; p_platform: z.infer<typeof BrandAccountSchema>["platform"] }; Returns: string | null };
      find_drawings: {
        Args: { p_workspace: string; p_brand: string | null; p_words: string; p_limit?: number };
        Returns: { id: string; kind: Row<"drawings">["kind"]; description: string; own: boolean }[];
      };
      count_site_clip_uses: { Args: { p_ids: string[] }; Returns: undefined };
      count_drawing_uses: { Args: { p_ids: string[] }; Returns: undefined };
      record_brand_post: {
        Args: { p_post: string; p_render: string; p_external_id: string; p_is_trial: boolean; p_posted_at: string };
        Returns: string;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

export type TableName = keyof Tables;
export type Row<T extends TableName> = Tables[T]["Row"];
export type InsertRow<T extends TableName> = Tables[T]["Insert"];
