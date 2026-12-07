import { z } from "zod";
import { Id, Timestamp } from "./common";

export const PlanSchema = z.enum(["free", "pro", "agency"]);
export const WorkspaceRoleSchema = z.enum(["owner", "editor"]);

export const ProfileSchema = z.object({
  id: Id,
  display_name: z.string(),
  plan: PlanSchema,
  credits: z.number().int().nonnegative(),
  /** May use the creator review queue. Set with the service role or in the SQL editor, never by the user. */
  is_admin: z.boolean(),
  created_at: Timestamp,
  updated_at: Timestamp,
});

export const WorkspaceSchema = z.object({
  id: Id,
  name: z.string().min(1).max(120),
  created_by: Id,
  created_at: Timestamp,
});

export const WorkspaceMemberSchema = z.object({
  workspace_id: Id,
  profile_id: Id,
  role: WorkspaceRoleSchema,
  created_at: Timestamp,
});

/** View: names of people in your workspaces. */
export const WorkspacePersonSchema = z.object({
  workspace_id: Id,
  profile_id: Id,
  role: WorkspaceRoleSchema,
  display_name: z.string(),
});

export type Profile = z.infer<typeof ProfileSchema>;
export type Workspace = z.infer<typeof WorkspaceSchema>;
export type WorkspaceMember = z.infer<typeof WorkspaceMemberSchema>;
export type WorkspacePerson = z.infer<typeof WorkspacePersonSchema>;
