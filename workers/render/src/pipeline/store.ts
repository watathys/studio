import type { SupabaseClient } from "@supabase/supabase-js";
import { filmLookOf, FilmLookSchema, HookLetterSchema, JobProgressSchema, RenderJobPayloadSchema, QaJobPayloadSchema, type Database, type HookLetter } from "@lore/shared";
import type { PipelineStore } from "./run-pipeline";

const fail = (what: string, error: { message: string }): never => {
  throw new Error(`${what}: ${error.message}`);
};

/** The film marker of a saved shot list, or null for one that is drawn. */
function filmOf(json: unknown) {
  const film = (json as { film?: { look?: unknown; hook?: unknown } } | null | undefined)?.film;
  const look = FilmLookSchema.safeParse(film?.look);
  const hook = HookLetterSchema.safeParse(film?.hook);
  return look.success && hook.success ? { look: look.data, hook: hook.data } : null;
}

async function styleSlug(db: SupabaseClient<Database>, styleVersionId: string | null): Promise<string | null> {
  if (!styleVersionId) return null;
  const { data: version } = await db.from("style_versions").select("style_id").eq("id", styleVersionId).maybeSingle();
  const { data: style } = version ? await db.from("styles").select("slug").eq("id", version.style_id).maybeSingle() : { data: null };
  return style?.slug ?? null;
}

export function supabasePipelineStore(db: SupabaseClient<Database>): PipelineStore {
  return {
    async loadProject(projectId) {
      const { data: project, error } = await db.from("projects").select("created_by, style_version_id").eq("id", projectId).maybeSingle();
      if (error) fail("load project", error);
      if (!project) throw new Error(`project ${projectId} not found`);

      let styleKind: "2d" | "3d" = "3d";
      if (project.style_version_id) {
        const { data: version } = await db.from("style_versions").select("style_id").eq("id", project.style_version_id).maybeSingle();
        const { data: style } = version ? await db.from("styles").select("kind").eq("id", version.style_id).maybeSingle() : { data: null };
        if (style?.kind === "2d" || style?.kind === "3d") styleKind = style.kind;
      }
      let plan: "free" | "pro" | "agency" = "free";
      if (project.created_by) {
        const { data: profile } = await db.from("profiles").select("plan").eq("id", project.created_by).maybeSingle();
        if (profile?.plan) plan = profile.plan;
      }
      return { styleKind, styleVersionId: project.style_version_id, plan };
    },

    async latestVersion(projectId) {
      const { data, error } = await db.from("shot_lists").select("version").eq("project_id", projectId).order("version", { ascending: false }).limit(1).maybeSingle();
      if (error) fail("find the shot list", error);
      if (!data) throw new Error("This project has no shot list yet.");
      return data.version;
    },

    async hookLetters(projectId, version) {
      const { data, error } = await db.from("shot_lists").select("json").eq("project_id", projectId).eq("version", version).maybeSingle();
      if (error) fail("read the shot list", error);
      const film = filmOf(data?.json);
      if (film) return [film.hook];
      const lengths = (data?.json as { hookLength?: Record<string, unknown> } | null)?.hookLength ?? {};
      const letters = HookLetterSchema.options.filter((l) => lengths[l] !== undefined);
      if (letters.length === 0) throw new Error(`Shot list version ${version} has no hooks.`);
      return letters;
    },

    async chosenHook(projectId) {
      const { data, error } = await db.from("brand_items").select("chosen_hook").eq("project_id", projectId).maybeSingle();
      if (error) fail("find the chosen hook", error);
      return HookLetterSchema.safeParse(data?.chosen_hook).data ?? null;
    },

    async filmFacts(projectId) {
      const [project, list, render] = await Promise.all([
        db.from("projects").select("style_version_id").eq("id", projectId).single(),
        db.from("shot_lists").select("version, json").eq("project_id", projectId).order("version", { ascending: false }).limit(1).maybeSingle(),
        db.from("jobs").select("status, payload").eq("project_id", projectId).eq("type", "render").order("created_at", { ascending: false }).limit(1).maybeSingle(),
      ]);
      if (project.error) fail("load the project", project.error);
      if (list.error) fail("find the shot list", list.error);
      if (render.error) fail("find the last render", render.error);
      const newest = RenderJobPayloadSchema.safeParse(render.data?.payload).data;
      const work = newest?.kind === "draft" ? newest.film : undefined;
      return {
        look: filmLookOf(await styleSlug(db, project.data!.style_version_id)),
        version: list.data?.version ?? 0,
        film: filmOf(list.data?.json),
        specAd: Boolean((list.data?.json as { ad?: unknown } | null | undefined)?.ad),
        buildFailed: work?.do === "build" && render.data!.status !== "succeeded",
      };
    },

    async setProjectStatus(projectId, status) {
      const { error } = await db.from("projects").update({ status }).eq("id", projectId);
      if (error) fail("set project status", error);
    },

    async createRenders(projectId, version, kind, hooks) {
      const rows = hooks.map((hook_letter) => ({ project_id: projectId, shot_list_version: version, kind, hook_letter, status: "queued" as const }));
      const { data, error } = await db.from("renders").insert(rows).select("id, hook_letter");
      if (error) fail("create the render rows", error);
      const ids: Partial<Record<HookLetter, string>> = {};
      for (const r of data ?? []) if (r.hook_letter) ids[r.hook_letter] = r.id;
      return ids;
    },

    async queueJob(projectId, type, payload) {
      // Parse with the worker's own schema, so a malformed payload fails here and not on the worker.
      const parsed = type === "render" ? RenderJobPayloadSchema.parse(payload) : QaJobPayloadSchema.parse(payload);
      const { data, error } = await db.from("jobs").insert({ project_id: projectId, type, payload: parsed as never }).select("id").single();
      if (error) fail(`queue the ${type} job`, error);
      return data!.id;
    },

    async getJob(jobId) {
      const { data, error } = await db.from("jobs").select("status, result, progress").eq("id", jobId).maybeSingle();
      if (error) fail("check job", error);
      if (!data) return null;
      const progress = JobProgressSchema.safeParse(data.progress);
      return { status: data.status, result: data.result, progress: progress.success ? progress.data : null };
    },

    async startStepJob(projectId, type, payload) {
      const now = new Date().toISOString();
      const { data, error } = await db
        .from("jobs")
        .insert({ project_id: projectId, type, payload: payload as never, status: "running", attempts: 1, started_at: now })
        .select("id")
        .single();
      if (error) fail(`record the ${type} step`, error);
      return data!.id;
    },

    async finishStepJob(jobId, outcome) {
      const patch =
        outcome.status === "succeeded"
          ? { status: "succeeded" as const, result: outcome.result as never }
          : { status: "failed" as const, result: { error: outcome.error } };
      const { error } = await db.from("jobs").update({ ...patch, finished_at: new Date().toISOString() }).eq("id", jobId);
      if (error) fail("finish the step", error);
    },

    async closePlanJob(jobId) {
      const { data: job, error } = await db.from("jobs").select("project_id, created_at").eq("id", jobId).eq("type", "plan").maybeSingle();
      if (error) fail("load the plan job", error);
      if (!job) throw new Error(`job ${jobId} is not a plan job`);
      const newer = await db.from("jobs").select("id").eq("project_id", job.project_id).eq("type", "plan").gt("created_at", job.created_at).limit(1);
      if (newer.error) fail("look for a newer plan job", newer.error);
      const superseded = (newer.data?.length ?? 0) > 0;
      const now = new Date().toISOString();
      // Only from queued, so two runs cannot both go on.
      const patch = superseded ? { status: "canceled" as const, finished_at: now } : { status: "succeeded" as const, attempts: 1, started_at: now, finished_at: now, result: { film: true } };
      const { data: won, error: closeError } = await db.from("jobs").update(patch).eq("id", jobId).eq("status", "queued").select("id");
      if (closeError) fail("close the plan job", closeError);
      if (superseded) return "superseded";
      return won?.length ? "done" : "skipped";
    },

    async cancelQueuedJob(jobId, message) {
      const { error } = await db
        .from("jobs")
        .update({ status: "failed", result: { error: message }, finished_at: new Date().toISOString() })
        .eq("id", jobId)
        .eq("status", "queued");
      if (error) fail("cancel job", error);
    },
  };
}
