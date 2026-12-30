import {
  FPS,
  isHookRun,
  HookLetterSchema,
  PlanJobPayloadSchema,
  RENDER_BUCKET,
  RenderJobPayloadSchema,
  STILLS_MANIFEST,
  STYLE_REFERENCE_BUCKET,
  ScriptBodySchema,
  StillsManifestSchema,
  StyleCatalogSchema,
  VoicePartSchema,
  WordTimingSchema,
  pollUntil,
  type HookLetter,
} from "@lore/shared";
import type { ImageInput, PlanProject, PlanStore, StillSheet } from "@lore/ai";
import type { createServiceClient } from "@lore/worker-render/voice";
import { supabaseLibrary } from "./library";

/** The service-role client, typed as the worker package builds it (one supabase-js copy for both). */
type Db = ReturnType<typeof createServiceClient>;
type VoicePart = (typeof VoicePartSchema.options)[number];

/** How long a stills job may take before the plan goes on without the self-review. */
const STILLS_TIMEOUT_MS = 12 * 60_000;
const STILLS_POLL_MS = 3_000;
const MAX_REFERENCE_FRAMES = 12;

const fail = (what: string, error: { message: string }): never => {
  throw new Error(`${what}: ${error.message}`);
};

const imageType = (path: string): ImageInput["mediaType"] =>
  /\.png$/i.test(path) ? "image/png" : /\.webp$/i.test(path) ? "image/webp" : "image/jpeg";

async function download(db: Db, bucket: string, path: string): Promise<Uint8Array> {
  const { data, error } = await db.storage.from(bucket).download(path);
  if (error || !data) throw new Error(`download ${bucket}/${path}: ${error?.message ?? "empty"}`);
  return new Uint8Array(await data.arrayBuffer());
}

/** Supabase-backed plan store. Runs with the service role inside the `plan` Trigger task. */
export function supabasePlanStore(db: Db): PlanStore {
  return {
    async claimJob(jobId) {
      const { data: job, error } = await db.from("jobs").select("*").eq("id", jobId).maybeSingle();
      if (error) fail("load job", error);
      if (!job || job.type !== "plan") throw new Error(`job ${jobId} is not a plan job`);
      if (job.status !== "queued") return null;
      const payload = PlanJobPayloadSchema.parse(job.payload);
      // Compare-and-set, so two task runs cannot both take it.
      const { data: won, error: claimError } = await db
        .from("jobs")
        .update({ status: "running", attempts: job.attempts + 1, started_at: new Date().toISOString() })
        .eq("id", jobId)
        .eq("status", "queued")
        .select("id");
      if (claimError) fail("claim job", claimError);
      if (!won?.length) return null;
      return { projectId: job.project_id, voiceRunId: payload.voice_run_id };
    },

    async hasNewerPlanJob(jobId, projectId) {
      const { data: job, error } = await db.from("jobs").select("created_at").eq("id", jobId).single();
      if (error) fail("load job", error);
      const { data, error: newerError } = await db
        .from("jobs")
        .select("id")
        .eq("project_id", projectId)
        .eq("type", "plan")
        .gt("created_at", job!.created_at)
        .limit(1);
      if (newerError) fail("check newer plan job", newerError);
      return (data?.length ?? 0) > 0;
    },

    async loadProject(projectId, voiceRunId) {
      const { data: project, error } = await db
        .from("projects")
        .select("title, format, idea, style_version_id")
        .eq("id", projectId)
        .single();
      if (error) fail("load project", error);
      if (!project!.style_version_id) throw new Error("This project has no style picked, so there is no catalog to plan with.");

      // Style: catalog, guide, reference frames.
      const { data: version, error: versionError } = await db
        .from("style_versions")
        .select("catalog, guide_md, reference_frames, style_id")
        .eq("id", project!.style_version_id)
        .single();
      if (versionError) fail("load style version", versionError);
      const catalog = StyleCatalogSchema.safeParse(version!.catalog);
      if (!catalog.success || catalog.data.sets.length === 0) {
        throw new Error("The style has no catalog yet (sets, lights, characters...). Publish the style pack before planning.");
      }
      const { data: style } = await db.from("styles").select("slug").eq("id", version!.style_id).maybeSingle();

      // The approved script.
      const { data: script, error: scriptError } = await db
        .from("scripts")
        .select("body")
        .eq("project_id", projectId)
        .not("approved_at", "is", null)
        .order("version", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (scriptError) fail("load script", scriptError);
      if (!script) throw new Error("There is no approved script.");

      // The hooks: 1 to 5, A first.
      const { data: hookRows, error: hooksError } = await db
        .from("hooks")
        .select("letter, formula, spoken, on_screen")
        .eq("project_id", projectId);
      if (hooksError) fail("load hooks", hooksError);
      const hooks = (hookRows ?? []).map((h) => ({ ...h, letter: HookLetterSchema.parse(h.letter) }));
      if (!isHookRun(hooks.map((h) => h.letter))) throw new Error(`Expected hooks A, B, C... with no gaps (1 to 5), found ${hooks.map((h) => h.letter).sort().join("") || "none"}.`);

      // The voice run: a take for the body and one for each hook, each at <project>/<run>/<part>.wav.
      const { data: takes, error: takesError } = await db
        .from("voice_takes")
        .select("part, words, duration_s, audio_path")
        .eq("project_id", projectId)
        .like("audio_path", `${projectId}/${voiceRunId}/%`);
      if (takesError) fail("load voice takes", takesError);
      const byPart = new Map((takes ?? []).map((t) => [VoicePartSchema.parse(t.part), t]));
      const take = (part: VoicePart) => {
        const found = byPart.get(part);
        if (!found) throw new Error(`The voice run has no ${part} take.`);
        return { words: WordTimingSchema.array().parse(found.words), frames: Math.max(1, Math.round(found.duration_s * FPS)) };
      };
      const body = take("body");
      const hookWords: Partial<Record<HookLetter, { w: string; s: number; e: number }[]>> = {};
      const hookLength: Partial<Record<HookLetter, number>> = {};
      for (const letter of hooks.map((h) => h.letter).sort()) {
        const t = take(`hook_${letter}`);
        hookWords[letter] = t.words;
        hookLength[letter] = t.frames;
      }

      return {
        title: project!.title,
        format: project!.format,
        idea: project!.idea,
        styleSlug: style?.slug ?? "style",
        script: ScriptBodySchema.parse(script.body).map((l) => ({ line: l.line })),
        hooks,
        words: { body: body.words, hooks: hookWords },
        hookLength,
        bodySeconds: body.frames / FPS,
        pack: { catalog: catalog.data, guideMd: version!.guide_md },
        referenceImages: await loadReferenceImages(db, version!.reference_frames),
      } satisfies PlanProject;
    },

    async saveVersion(projectId, list, note) {
      // The version number is max + 1; the unique (project, version) index settles a race, so retry once.
      for (let attempt = 0; ; attempt++) {
        const { data: last, error } = await db
          .from("shot_lists")
          .select("version")
          .eq("project_id", projectId)
          .order("version", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (error) fail("find last shot list version", error);
        const version = (last?.version ?? 0) + 1;
        const { error: insertError } = await db.from("shot_lists").insert({ project_id: projectId, version, json: list as never, note });
        if (!insertError) return version;
        if (attempt >= 1 || insertError.code !== "23505") fail("save shot list", insertError);
      }
    },

    async annotate(projectId, version, note) {
      const { error } = await db.from("shot_lists").update({ note }).eq("project_id", projectId).eq("version", version);
      if (error) fail("save note", error);
    },

    async renderStills(projectId, version) {
      const { data: row, error } = await db
        .from("renders")
        .insert({ project_id: projectId, shot_list_version: version, kind: "still" })
        .select("id")
        .single();
      if (error) fail("queue stills", error);
      const renderId = row!.id;

      // The render worker takes jobs from the `jobs` table (claim_job), so the stills need a job row too.
      const { data: project } = await db.from("projects").select("style_version_id").eq("id", projectId).maybeSingle();
      const styleVersionId = project?.style_version_id ?? null;
      let styleKind: "2d" | "3d" = "3d";
      if (styleVersionId) {
        const { data: version } = await db.from("style_versions").select("style_id").eq("id", styleVersionId).maybeSingle();
        const { data: style } = version ? await db.from("styles").select("kind").eq("id", version.style_id).maybeSingle() : { data: null };
        if (style?.kind === "2d" || style?.kind === "3d") styleKind = style.kind;
      }
      const payload = RenderJobPayloadSchema.parse({ kind: "stills", version, style_kind: styleKind, style_version_id: styleVersionId, render_id: renderId });
      const { data: jobRow, error: jobError } = await db
        .from("jobs")
        .insert({ project_id: projectId, type: "render", payload: payload as never })
        .select("id")
        .single();
      if (jobError) fail("queue stills job", jobError);
      const stillsJobId = jobRow!.id;

      const waited = await pollUntil(
        async () => {
          const { data, error: pollError } = await db.from("renders").select("status, path, error").eq("id", renderId).single();
          if (pollError) fail("check stills job", pollError);
          return data!.status === "succeeded" || data!.status === "failed" ? data! : undefined;
        },
        { intervalMs: STILLS_POLL_MS, timeoutMs: STILLS_TIMEOUT_MS },
      );

      if (!waited.done) {
        // Nobody picked it up: close the row so a late worker does not render for nothing.
        await db.from("renders").update({ status: "failed", error: "The render worker did not answer in time." }).eq("id", renderId).eq("status", "queued");
        await db
          .from("jobs")
          .update({ status: "failed", result: { error: "The render worker did not answer in time." }, finished_at: new Date().toISOString() })
          .eq("id", stillsJobId)
          .eq("status", "queued");
        return null;
      }
      if (waited.value.status === "failed" || !waited.value.path) return null;

      const folder = waited.value.path;
      const manifest = StillsManifestSchema.parse(JSON.parse(new TextDecoder().decode(await download(db, RENDER_BUCKET, `${folder}/${STILLS_MANIFEST}`))));
      return Promise.all(
        manifest.pages.map(
          async (page): Promise<StillSheet> => ({
            image: { mediaType: "image/jpeg", data: await download(db, RENDER_BUCKET, `${folder}/${page.file}`) },
            columns: page.columns,
            tiles: page.tiles.map((t) => ({ shot_id: t.shot_id, part: t.part })),
          }),
        ),
      );
    },

    library: (projectId) => supabaseLibrary(db, projectId),

    async finishJob(jobId, outcome) {
      const patch =
        outcome.status === "succeeded"
          ? { status: "succeeded" as const, result: outcome.result as never }
          : outcome.status === "failed"
            ? { status: "failed" as const, result: { error: outcome.error } as never }
            : { status: "canceled" as const };
      const { error } = await db.from("jobs").update({ ...patch, finished_at: new Date().toISOString() }).eq("id", jobId);
      if (error) fail("finish job", error);
    },
  };
}

/** Reference frames are a nicety: a missing or unreadable one is skipped, never fatal. */
async function loadReferenceImages(db: Db, paths: string[]): Promise<ImageInput[]> {
  const wanted = paths.slice(0, MAX_REFERENCE_FRAMES);
  const loaded = await Promise.all(
    wanted.map(async (path) => {
      try {
        return { mediaType: imageType(path), data: await download(db, STYLE_REFERENCE_BUCKET, path) } satisfies ImageInput;
      } catch {
        return undefined;
      }
    }),
  );
  return loaded.filter((i): i is ImageInput => i !== undefined);
}
