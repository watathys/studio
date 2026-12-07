import { z } from "zod";
import { Id, JsonValue, Timestamp } from "./common";

export const JobTypeSchema = z.enum(["script", "voice", "plan", "sound", "render", "qa", "notify", "post", "revise"]);
export const JobStatusSchema = z.enum(["queued", "running", "succeeded", "failed", "canceled"]);

export const JobRowSchema = z.object({
  id: Id,
  project_id: Id,
  type: JobTypeSchema,
  status: JobStatusSchema,
  attempts: z.number().int().nonnegative(),
  payload: JsonValue,
  result: JsonValue.nullable(),
  created_at: Timestamp,
  started_at: Timestamp.nullable(),
  finished_at: Timestamp.nullable(),
  /** Which render worker holds the job, and when it last said it was alive. */
  locked_by: z.string().nullable(),
  heartbeat_at: Timestamp.nullable(),
  /** What the page shows while the job runs: see JobProgressSchema. */
  progress: JsonValue.nullable(),
  updated_at: Timestamp,
});

export type JobType = z.infer<typeof JobTypeSchema>;
export type JobStatus = z.infer<typeof JobStatusSchema>;
export type JobRow = z.infer<typeof JobRowSchema>;
