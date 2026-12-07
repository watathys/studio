import { HookLetterSchema, ReviseJobPayloadSchema, ShotListSchema, StyleCatalogSchema } from "@lore/shared";
import type { ReviseNote, ReviseStore } from "@lore/ai";
import type { createServiceClient } from "@lore/worker-render/voice";

type Db = ReturnType<typeof createServiceClient>;

const fail = (what: string, error: { message: string }): never => {
  throw new Error(`${what}: ${error.message}`);
};

/** Supabase-backed revise store. Runs with the service role inside the `revise` Trigger task. */
export function supabaseReviseStore(db: Db): ReviseStore {
  return {
    async claimJob(jobId) {
      const { data: job, error } = await db.from("jobs").select("*").eq("id", jobId).maybeSingle();
      if (error) fail("load job", error);
      if (!job || job.type !== "revise") throw new Error(`job ${jobId} is not a revise job`);
      if (job.status !== "queued") return null;
      const payload = ReviseJobPayloadSchema.parse(job.payload);
      // Compare-and-set, so two task runs cannot both take it.
      const { data: won, error: claimError } = await db
        .from("jobs")
        .update({ status: "running", attempts: job.attempts + 1, started_at: new Date().toISOString() })
        .eq("id", jobId)
        .eq("status", "queued")
        .select("id");
      if (claimError) fail("claim job", claimError);
      return won?.length ? { projectId: job.project_id, payload } : null;
    },

    async loadStyle(projectId) {
      const { data: project, error } = await db.from("projects").select("style_version_id").eq("id", projectId).single();
      if (error) fail("load project", error);
      if (!project!.style_version_id) throw new Error("This project has no style picked, so there is no catalog to revise with.");
      const { data: version, error: versionError } = await db
        .from("style_versions")
        .select("catalog, guide_md, style_id")
        .eq("id", project!.style_version_id)
        .single();
      if (versionError) fail("load style version", versionError);
      const catalog = StyleCatalogSchema.safeParse(version!.catalog);
      if (!catalog.success || catalog.data.sets.length === 0) throw new Error("The style has no catalog yet. Publish the style pack first.");
      const { data: style } = await db.from("styles").select("slug").eq("id", version!.style_id).maybeSingle();
      return { styleSlug: style?.slug ?? "style", pack: { catalog: catalog.data, guideMd: version!.guide_md } };
    },

    async loadList(projectId, version) {
      const { data, error } = await db.from("shot_lists").select("json").eq("project_id", projectId).eq("version", version).maybeSingle();
      if (error) fail("load shot list", error);
      if (!data) throw new Error(`There is no shot list version ${version}.`);
      return ShotListSchema.parse(data.json);
    },

    async loadNotes(noteIds) {
      const { data: rows, error } = await db
        .from("revision_notes")
        .select("id, render_id, frame, x, y, shot_id, object_id, note, kind")
        .in("id", noteIds)
        .eq("status", "open");
      if (error) fail("load notes", error);
      const renderIds = [...new Set((rows ?? []).map((r) => r.render_id))];
      const { data: renders, error: rendersError } = renderIds.length
        ? await db.from("renders").select("id, hook_letter").in("id", renderIds)
        : { data: [], error: null };
      if (rendersError) fail("load renders", rendersError);
      const hookOf = new Map((renders ?? []).map((r) => [r.id, r.hook_letter]));
      return (rows ?? []).flatMap((r): ReviseNote[] => {
        const hook = HookLetterSchema.safeParse(hookOf.get(r.render_id));
        if (!hook.success) return [];
        return [{ id: r.id, shotId: r.shot_id, hook: hook.data, kind: r.kind, text: r.note, frame: r.frame, x: r.x, y: r.y, object: r.object_id?.replace(/@.*$/, "") ?? null }];
      });
    },

    async saveVersion(projectId, list, note) {
      // The version number is max + 1; the unique (project, version) index settles a race, so retry once.
      for (let attempt = 0; ; attempt++) {
        const { data: last, error } = await db.from("shot_lists").select("version").eq("project_id", projectId).order("version", { ascending: false }).limit(1).maybeSingle();
        if (error) fail("find last shot list version", error);
        const version = (last?.version ?? 0) + 1;
        const { error: insertError } = await db.from("shot_lists").insert({ project_id: projectId, version, json: list as never, note });
        if (!insertError) return version;
        if (attempt >= 1 || insertError.code !== "23505") fail("save shot list", insertError);
      }
    },

    async markApplied(noteIds) {
      if (noteIds.length === 0) return;
      const { error } = await db.from("revision_notes").update({ status: "applied" }).in("id", noteIds);
      if (error) fail("mark notes applied", error);
    },

    async finishJob(jobId, outcome) {
      const patch =
        outcome.status === "succeeded"
          ? { status: "succeeded" as const, result: outcome.result as never }
          : { status: "failed" as const, result: { error: outcome.error } as never };
      const { error } = await db.from("jobs").update({ ...patch, finished_at: new Date().toISOString() }).eq("id", jobId);
      if (error) fail("finish job", error);
    },
  };
}
