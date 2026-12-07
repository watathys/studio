import type { SupabaseClient } from "@supabase/supabase-js";
import { StyleSubmissionSchema, STYLE_SUBMISSIONS_BUCKET, type CheckName, type Database, type StyleKind, type StylePackData, type StyleSubmission } from "@lore/shared";
import type { Stage } from "@lore/style-sdk/static";

export type Claimed = Pick<StyleSubmission, "id" | "style_id" | "creator_id" | "version" | "archive_path" | "archive_bytes" | "attempts">;

export interface Outcome {
  status: "in_review" | "failed";
  pack_data: StylePackData | null;
  manifest: unknown;
  bundle_path: string | null;
  preview_path: string | null;
  sample_paths: string[];
  reference_paths: string[];
}

/** The `style_submissions` queue and everything a check reads and writes. Tests use a fake. */
export interface CheckerStore {
  /** Takes the next queued submission (marks it `checking` with this worker's name), or null. */
  claim(): Promise<Claimed | null>;
  /** Says "still alive". False = the lease is gone (another checker took it over). */
  heartbeat(id: string): Promise<boolean>;
  /** A problem with the checker itself, not the pack: back in the queue for another try, or failed for good. */
  fail(id: string, message: string, retry: boolean): Promise<void>;

  loadStyle(styleId: string): Promise<{ slug: string; kind: StyleKind }>;
  download(path: string): Promise<Uint8Array | null>;
  upload(path: string, bytes: Uint8Array, contentType: string): Promise<void>;

  /** One row per check, for the page. Safe to call again. */
  saveStages(submissionId: string, stages: Pick<Stage, "name" | "status" | "summary" | "findings">[]): Promise<void>;
  /** Ends the check: the submission goes to `in_review` (or `failed`, with the failing checks saying why). */
  finish(id: string, outcome: Outcome): Promise<void>;
}

const fail = (what: string, error: { message: string }): never => {
  throw new Error(`${what}: ${error.message}`);
};

export function supabaseCheckerStore(db: SupabaseClient<Database>, opts: { workerId: string; staleSeconds?: number; maxAttempts?: number }): CheckerStore {
  const { workerId } = opts;
  // Every write names the worker and the checking state: a submission that was taken over is no longer ours to touch.
  const owned = (id: string) => ({ id, locked_by: workerId, status: "checking" as const });

  return {
    async claim() {
      const { data, error } = await db.rpc("claim_style_submission", { p_worker: workerId, p_stale_seconds: opts.staleSeconds ?? 900, p_max_attempts: opts.maxAttempts ?? 2 });
      if (error) fail("claim a submission", error);
      const row = (data ?? [])[0];
      if (!row) return null;
      const s = StyleSubmissionSchema.parse(row);
      return { id: s.id, style_id: s.style_id, creator_id: s.creator_id, version: s.version, archive_path: s.archive_path, archive_bytes: s.archive_bytes, attempts: s.attempts };
    },

    async heartbeat(id) {
      const { data, error } = await db.from("style_submissions").update({ heartbeat_at: new Date().toISOString() }).match(owned(id)).select("id");
      if (error) fail("heartbeat", error);
      return (data ?? []).length > 0;
    },

    async fail(id, message, retry) {
      const patch = retry
        ? { status: "queued" as const, locked_by: null, heartbeat_at: null, error: message.slice(0, 2000) }
        : { status: "failed" as const, locked_by: null, error: message.slice(0, 2000) };
      const { error } = await db.from("style_submissions").update(patch).match(owned(id));
      if (error) fail("fail submission", error);
    },

    async loadStyle(styleId) {
      const { data, error } = await db.from("styles").select("slug, kind").eq("id", styleId).single();
      if (error) fail("load style", error);
      return data as { slug: string; kind: StyleKind };
    },

    async download(path) {
      const { data, error } = await db.storage.from(STYLE_SUBMISSIONS_BUCKET).download(path);
      if (error || !data) return null;
      return new Uint8Array(await data.arrayBuffer());
    },

    async upload(path, bytes, contentType) {
      const { error } = await db.storage.from(STYLE_SUBMISSIONS_BUCKET).upload(path, bytes, { contentType, upsert: true });
      if (error) fail(`upload ${path}`, error);
    },

    async saveStages(submissionId, stages) {
      const now = new Date().toISOString();
      const rows = stages.map((s) => ({ submission_id: submissionId, name: s.name as CheckName, status: s.status === "skipped" ? ("skipped" as const) : s.status, summary: s.summary.slice(0, 2000), detail: { findings: s.findings } as never, updated_at: now }));
      const { error } = await db.from("style_checks").upsert(rows, { onConflict: "submission_id,name" });
      if (error) fail("save checks", error);
    },

    async finish(id, o) {
      const { error } = await db
        .from("style_submissions")
        .update({
          status: o.status,
          pack_data: o.pack_data as never,
          manifest: o.manifest as never,
          bundle_path: o.bundle_path,
          preview_path: o.preview_path,
          sample_paths: o.sample_paths,
          reference_paths: o.reference_paths,
          error: null,
          locked_by: null,
        })
        .match(owned(id));
      if (error) fail("finish submission", error);
    },
  };
}
