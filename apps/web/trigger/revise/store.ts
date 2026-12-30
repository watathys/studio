import { HookLetterSchema, ReviseJobPayloadSchema, ScriptBodySchema, ShotListSchema, SPEC_AD_STYLE, StyleCatalogSchema, type StyleCatalog } from "@lore/shared";
import type { ReviseNote, ReviseProject, ReviseStore } from "@lore/ai";
import type { createServiceClient } from "@lore/worker-render/voice";

type Db = ReturnType<typeof createServiceClient>;

const fail = (what: string, error: { message: string }): never => {
  throw new Error(`${what}: ${error.message}`);
};

const NO_CATALOG: StyleCatalog = { sets: [], lights: [], characters: [], poses: [], faces: [], props: [], crowds: [], cameraMoves: [] };

async function loadStyle(db: Db, styleVersionId: string | null): Promise<Pick<ReviseProject, "styleSlug" | "pack">> {
  if (!styleVersionId) throw new Error("This project has no style picked, so there is no catalog to revise with.");
  const { data: version, error } = await db.from("style_versions").select("catalog, guide_md, style_id").eq("id", styleVersionId).single();
  if (error) fail("load style version", error);
  const catalog = StyleCatalogSchema.safeParse(version!.catalog);
  if (!catalog.success || catalog.data.sets.length === 0) throw new Error("The style has no catalog yet. Publish the style pack first.");
  const { data: style } = await db.from("styles").select("slug").eq("id", version!.style_id).maybeSingle();
  return { styleSlug: style?.slug ?? "style", pack: { catalog: catalog.data, guideMd: version!.guide_md } };
}

/** Supabase-backed revise store. Runs with the service role inside the `revise` Trigger task. */
export function supabaseReviseStore(db: Db): ReviseStore & { isAboutSpecAd(jobId: string): Promise<boolean> } {
  return {
    /** Whether the version a revise job is about is a spec ad. Every other video is a film, or becomes one. */
    async isAboutSpecAd(jobId) {
      const { data: job, error } = await db.from("jobs").select("project_id, payload").eq("id", jobId).eq("type", "revise").maybeSingle();
      if (error) fail("load job", error);
      if (!job) throw new Error(`job ${jobId} is not a revise job`);
      const { shot_list_version } = ReviseJobPayloadSchema.parse(job.payload);
      const list = await db.from("shot_lists").select("json").eq("project_id", job.project_id).eq("version", shot_list_version).maybeSingle();
      if (list.error) fail("load shot list", list.error);
      return Boolean((list.data?.json as { ad?: unknown } | null | undefined)?.ad);
    },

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

    async loadProject(projectId, version) {
      const { data: project, error } = await db.from("projects").select("style_version_id").eq("id", projectId).single();
      if (error) fail("load project", error);
      const [list, script, hooks] = await Promise.all([
        db.from("shot_lists").select("json").eq("project_id", projectId).eq("version", version).maybeSingle(),
        db.from("scripts").select("body").eq("project_id", projectId).not("approved_at", "is", null).order("version", { ascending: false }).limit(1).maybeSingle(),
        db.from("hooks").select("letter, formula, spoken, on_screen").eq("project_id", projectId).order("letter"),
      ]);
      if (list.error) fail("load shot list", list.error);
      if (!list.data) throw new Error(`There is no shot list version ${version}.`);
      if (script.error) fail("load script", script.error);
      if (hooks.error) fail("load hooks", hooks.error);
      const shots = ShotListSchema.parse(list.data.json);
      // A spec ad is not drawn from a style's catalog.
      const style = shots.ad ? { styleSlug: SPEC_AD_STYLE, pack: { catalog: NO_CATALOG, guideMd: "" } } : await loadStyle(db, project!.style_version_id);
      return {
        ...style,
        list: shots,
        version,
        script: script.data ? ScriptBodySchema.parse(script.data.body).map((l) => ({ line: l.line })) : [],
        hooks: (hooks.data ?? []).map((h) => ({ ...h, letter: HookLetterSchema.parse(h.letter) })),
      };
    },

    async loadNotes(noteIds) {
      const { data: rows, error } = await db
        .from("revision_notes")
        .select("id, render_id, frame, x, y, w, h, shot_id, object_id, note, kind")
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
        return [{ id: r.id, renderId: r.render_id, shotId: r.shot_id, hook: hook.data, kind: r.kind, text: r.note, frame: r.frame, x: r.x, y: r.y, w: r.w, h: r.h, object: r.object_id?.replace(/@.*$/, "") ?? null }];
      });
    },

    async saveVersion(projectId, list, note, changes) {
      // The version number is max + 1; the unique (project, version) index settles a race, so retry once.
      for (let attempt = 0; ; attempt++) {
        const { data: last, error } = await db.from("shot_lists").select("version").eq("project_id", projectId).order("version", { ascending: false }).limit(1).maybeSingle();
        if (error) fail("find last shot list version", error);
        const version = (last?.version ?? 0) + 1;
        const { error: insertError } = await db.from("shot_lists").insert({ project_id: projectId, version, json: list as never, note, changes });
        if (!insertError) return version;
        if (attempt >= 1 || insertError.code !== "23505") fail("save shot list", insertError);
      }
    },

    async markApplied(noteIds) {
      if (noteIds.length === 0) return;
      const { error } = await db.from("revision_notes").update({ status: "applied" }).in("id", noteIds);
      if (error) fail("mark notes applied", error);
    },

    async setProgress(jobId, label) {
      const { error } = await db.from("jobs").update({ progress: { label, done: 0, total: 0 } }).eq("id", jobId).eq("status", "running");
      if (error) fail("save progress", error);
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
