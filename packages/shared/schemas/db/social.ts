import { z } from "zod";
import { Count, DateOnly, Id, Timestamp } from "./common";

export const PlatformSchema = z.enum(["instagram", "tiktok", "youtube"]);
export type Platform = z.infer<typeof PlatformSchema>;

export const PLATFORM_LABELS: Record<Platform, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
};

export const SocialAccountRowSchema = z.object({
  id: Id,
  workspace_id: Id,
  platform: PlatformSchema,
  external_id: z.string(),
  handle: z.string(),
  status: z.enum(["connected", "expired", "revoked"]),
  created_at: Timestamp,
});

export const PostRowSchema = z.object({
  id: Id,
  render_id: Id,
  social_account_id: Id.nullable(),
  platform: PlatformSchema,
  external_id: z.string(),
  is_trial: z.boolean(),
  posted_at: Timestamp,
});

export const PostMetricsDailyRowSchema = z.object({
  post_id: Id,
  date: DateOnly,
  views: Count,
  likes: Count,
  shares: Count,
  saves: Count,
  comments: Count,
});

export const CreditLedgerRowSchema = z.object({
  id: Id,
  profile_id: Id,
  delta: z.number().int().refine((n) => n !== 0, "delta cannot be 0"),
  reason: z.string(),
  project_id: Id.nullable(),
  created_at: Timestamp,
});

export type SocialAccountRow = z.infer<typeof SocialAccountRowSchema>;
export type PostRow = z.infer<typeof PostRowSchema>;
export type PostMetricsDailyRow = z.infer<typeof PostMetricsDailyRowSchema>;
export type CreditLedgerRow = z.infer<typeof CreditLedgerRowSchema>;
