import { z } from "zod";
import { HookLetterSchema, Id, Timestamp } from "./common";

export const ProjectFormatSchema = z.enum(["story", "explainer", "howto", "brand"]);
export const ProjectStatusSchema = z.enum([
  "draft",
  "scripting",
  "voicing",
  "planning",
  "rendering",
  "qa",
  "ready",
  "posted",
  "failed",
]);

export const ProjectSchema = z.object({
  id: Id,
  workspace_id: Id,
  created_by: Id.nullable(),
  title: z.string().min(1).max(200),
  format: ProjectFormatSchema,
  idea: z.string(),
  style_version_id: Id.nullable(),
  length_s: z.number().int().min(30).max(60),
  /** ElevenLabs voice id chosen for this project (null until picked). */
  voice_id: z.string().nullable(),
  status: ProjectStatusSchema,
  created_at: Timestamp,
  updated_at: Timestamp,
});

export const ScriptLineSchema = z.object({
  line: z.string().min(1),
  source_url: z.url().optional(),
});
export const ScriptBodySchema = z.array(ScriptLineSchema);

export const ScriptRowSchema = z.object({
  id: Id,
  project_id: Id,
  version: z.number().int().min(1),
  body: ScriptBodySchema,
  approved_at: Timestamp.nullable(),
  created_at: Timestamp,
});

export const HookRowSchema = z.object({
  id: Id,
  project_id: Id,
  letter: HookLetterSchema,
  formula: z.string(),
  spoken: z.string(),
  on_screen: z.string(),
  score: z.number().int().min(0).max(100).nullable(),
  approved: z.boolean(),
  created_at: Timestamp,
});

export type Project = z.infer<typeof ProjectSchema>;
export type ScriptLine = z.infer<typeof ScriptLineSchema>;
export type ScriptRow = z.infer<typeof ScriptRowSchema>;
export type HookRow = z.infer<typeof HookRowSchema>;
