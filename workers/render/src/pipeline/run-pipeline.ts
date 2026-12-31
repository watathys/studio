import {
  PRO_RESOLUTION,
  type FilmLook,
  type FilmWork,
  type HookLetter,
  type JobProgress,
  type QaJobResult,
  type RenderJobResult,
  type Resolution,
} from "@lore/shared";

export type ProjectStatus = "planning" | "rendering" | "qa" | "ready" | "failed";
export type StepJobType = "sound" | "notify" | "qa";

/** The tables the pipeline touches. Tests use a fake. */
export interface PipelineStore {
  loadProject(projectId: string): Promise<{ styleKind: "2d" | "3d"; styleVersionId: string | null; plan: "free" | "pro" | "agency" }>;
  latestVersion(projectId: string): Promise<number>;
  /** The hooks this version of the shot list has (A, B, C... 1 to 5 of them). A film has only the one it was built with. */
  hookLetters(projectId: string, version: number): Promise<HookLetter[]>;
  /** For a brand's video: the one hook its founder chose. Null for any other project, which gets a draft of every hook. */
  chosenHook(projectId: string): Promise<HookLetter | null>;
  setProjectStatus(projectId: string, status: ProjectStatus): Promise<void>;
  /** What is known about films of this project (see "@lore/shared" film.ts). */
  filmFacts(projectId: string): Promise<{
    /** The look its style is built in. Null: no style is picked, or one that films are not built in. */
    look: FilmLook | null;
    /** The newest version, 0 before the first. */
    version: number;
    /** The film it is, if it is one. */
    film: { look: FilmLook; hook: HookLetter } | null;
    /** It is a spec ad: the only kind of video that is still drawn from its shot list. */
    specAd: boolean;
    /** The newest render was a film that was never finished, so the newest version is not what was asked for. */
    buildFailed: boolean;
  }>;
  /** Creates one `renders` row per hook (status queued) and returns their ids. */
  createRenders(projectId: string, version: number, kind: "draft" | "final", hooks: HookLetter[]): Promise<Partial<Record<HookLetter, string>>>;
  /** A job for the render worker to claim. */
  queueJob(projectId: string, type: "render" | "qa", payload: Record<string, unknown>): Promise<string>;
  getJob(jobId: string): Promise<{ status: "queued" | "running" | "succeeded" | "failed" | "canceled"; result: unknown; progress: JobProgress | null } | null>;
  /** A job that Trigger.dev itself runs (sound, notify), or a check the film builder already did: created running, so the page shows it. */
  startStepJob(projectId: string, type: StepJobType, payload: Record<string, unknown>): Promise<string>;
  finishStepJob(jobId: string, outcome: { status: "succeeded"; result: unknown } | { status: "failed"; error: string }): Promise<void>;
  /** Takes the plan job the voice step queued and ends it. "skipped": another run has it. "superseded": a newer recording has its own. */
  closePlanJob(jobId: string): Promise<"done" | "skipped" | "superseded">;
  /** Ends a job nobody claimed. */
  cancelQueuedJob(jobId: string, message: string): Promise<void>;
}

export interface PipelineSteps {
  /** Pictures of the client's product, for a film that shows it. Never throws. */
  pictures(projectId: string): Promise<void>;
  /** Throws if the sound step failed; returns "skipped" when the sound library is empty. */
  sound(projectId: string): Promise<{ status: "done" | "skipped"; note?: string }>;
  notify(projectId: string, info: { flagged: number }): Promise<unknown>;
}

export type PipelineDeps = {
  store: PipelineStore;
  steps: PipelineSteps;
  /** Waiting between checks. In Trigger.dev this is `wait.for`, which costs nothing while it waits. */
  sleep(ms: number): Promise<void>;
  now?(): number;
  log?(message: string, data?: Record<string, unknown>): void;
  pollMs?: number;
  /** How long a job may sit unclaimed (nobody is running a render worker) before the pipeline gives up. */
  queueTimeoutMs?: number;
  /** How long a job may run before the pipeline gives up on it. */
  runTimeoutMs?: number;
};

export type PipelineResult =
  | { status: "ready"; version: number; flagged: number; silent: boolean; soundSkipped: boolean }
  | { status: "stopped"; reason: "skipped" | "superseded" };

const HOUR = 3_600_000;
const DEFAULTS = { pollMs: 15_000, queueTimeoutMs: 12 * HOUR, runTimeoutMs: 6 * HOUR };

class StepFailed extends Error {}

/** Waits for a worker job to finish. Gives up (and closes the job) if nobody picks it up or it never ends. */
export async function waitForJob<T>(jobId: string, what: string, deps: PipelineDeps): Promise<T> {
  const now = deps.now ?? Date.now;
  const pollMs = deps.pollMs ?? DEFAULTS.pollMs;
  const started = now();
  let ranSince: number | null = null;
  for (;;) {
    const job = await deps.store.getJob(jobId);
    if (!job) throw new StepFailed(`${what}: the job disappeared`);
    if (job.status === "succeeded") return job.result as T;
    if (job.status === "failed" || job.status === "canceled") {
      const detail = (job.result as { error?: string } | null)?.error;
      throw new StepFailed(`${what} ${job.status}${detail ? `: ${detail}` : ""}`);
    }
    const t = now();
    if (job.status === "running") ranSince ??= t;
    else ranSince = null;
    if (job.status === "queued" && t - started > (deps.queueTimeoutMs ?? DEFAULTS.queueTimeoutMs)) {
      const message = `No render worker took the ${what} job in time. Start a worker (see workers/render) and run it again.`;
      await deps.store.cancelQueuedJob(jobId, message);
      throw new StepFailed(message);
    }
    if (ranSince !== null && t - ranSince > (deps.runTimeoutMs ?? DEFAULTS.runTimeoutMs)) throw new StepFailed(`${what} ran for too long`);
    await deps.sleep(pollMs);
  }
}

/** Runs a step that Trigger.dev does itself and records it as a `jobs` row, so the page and the history show it. */
async function tracked<T>(deps: PipelineDeps, projectId: string, type: StepJobType, payload: Record<string, unknown>, fn: () => Promise<T>): Promise<T> {
  const id = await deps.store.startStepJob(projectId, type, payload);
  try {
    const result = await fn();
    await deps.store.finishStepJob(id, { status: "succeeded", result: result ?? {} });
    return result;
  } catch (e) {
    await deps.store.finishStepJob(id, { status: "failed", error: e instanceof Error ? e.message : String(e) }).catch(() => undefined);
    throw e;
  }
}

const countFlags = (qa: QaJobResult | null) =>
  qa ? qa.remaining.length + Object.values(qa.videos).reduce((n, flags) => n + (flags?.length ?? 0), 0) : 0;

/** What the film builder's own check still found, kept as the quality check of this video, so every page reads it the same way. */
async function recordFilmCheck(deps: PipelineDeps, projectId: string, kind: "draft" | "final", hook: HookLetter, version: number, render: RenderJobResult): Promise<QaJobResult> {
  const result: QaJobResult = { remaining: [], fixed: [], videos: { [hook]: render.flags ?? [] } };
  const id = await deps.store.startStepJob(projectId, "qa", { kind, version });
  await deps.store.finishStepJob(id, { status: "succeeded", result });
  return result;
}

/** Hands a film to the builder on the render worker and waits for it. It draws, scores and checks the whole film itself. */
async function makeFilm(deps: PipelineDeps, projectId: string, version: number, film: FilmWork): Promise<{ render: RenderJobResult; qa: QaJobResult }> {
  const { store } = deps;
  const project = await store.loadProject(projectId);
  await store.setProjectStatus(projectId, "rendering");
  const jobId = await store.queueJob(projectId, "render", { kind: "draft", version, style_kind: "3d", style_version_id: project.styleVersionId, resolution: "540x960", renders: {}, film });
  deps.log?.(`film queued: ${film.do}`, { jobId, version });
  const render = await waitForJob<RenderJobResult>(jobId, "film", deps);
  return { render, qa: await recordFilmCheck(deps, projectId, "draft", film.hook, version, render) };
}

/** Queues a render job, waits for it, then queues and waits for its QA. Shared by the draft and the final. */
async function renderAndCheck(
  deps: PipelineDeps,
  args: { projectId: string; kind: "draft" | "final"; resolution: Resolution; hooks: HookLetter[]; version: number; film?: { look: FilmLook; hook: HookLetter } | null },
): Promise<{ render: RenderJobResult; qa: QaJobResult | null }> {
  const { store } = deps;
  const project = await store.loadProject(args.projectId);
  const film = args.film ? { do: "final", ...args.film } : undefined;
  const renders = await store.createRenders(args.projectId, args.version, args.kind, args.hooks);
  const common = { version: args.version, style_kind: project.styleKind, style_version_id: project.styleVersionId };

  await store.setProjectStatus(args.projectId, "rendering");
  const renderJobId = await store.queueJob(args.projectId, "render", { kind: args.kind, ...common, resolution: args.resolution, renders, ...(film ? { film } : {}) });
  deps.log?.(`${args.kind} render queued`, { renderJobId });
  const render = await waitForJob<RenderJobResult>(renderJobId, `${args.kind} render`, deps);
  if (args.film) return { render, qa: await recordFilmCheck(deps, args.projectId, args.kind, args.film.hook, args.version, render) };

  await store.setProjectStatus(args.projectId, "qa");
  let qa: QaJobResult | null = null;
  try {
    const qaJobId = await store.queueJob(args.projectId, "qa", { kind: args.kind, ...common, resolution: args.resolution, render_job_id: renderJobId, renders });
    qa = await waitForJob<QaJobResult>(qaJobId, "quality check", deps);
  } catch (e) {
    // The draft exists and is usable; a check that could not run is a warning, not a failed project.
    deps.log?.("quality check did not finish", { error: e instanceof Error ? e.message : String(e) });
  }
  return { render, qa };
}

type ToMake = { version: number; work: FilmWork } | "spec ad" | "nothing";

/** What this run has to make. Every narrated video is a film; one from before films becomes one. */
async function toMake({ projectId, planJobId, noteIds = [] }: PipelineInput, store: PipelineStore): Promise<ToMake> {
  const now = await store.filmFacts(projectId);
  if (now.specAd) return "spec ad";
  const version = now.version + 1;
  if (now.film && noteIds.length) return { version, work: { do: "revise", ...now.film, from_version: now.version, note_ids: noteIds } };
  if (now.film && !planJobId && !now.buildFailed) return "nothing";
  // Never another style than the one they picked.
  if (!now.look) throw new Error("This video has no style that can be made right now. Pick a style for it, and make it again.");
  return { version, work: { do: "build", look: now.look, hook: (await store.chosenHook(projectId)) ?? "A", note_ids: noteIds } };
}

export type PipelineInput = {
  projectId: string;
  /** The voice was just recorded: make a new film from it. */
  planJobId?: string | undefined;
  /** Notes on the newest version, to work into the next one. */
  noteIds?: string[] | undefined;
};

/**
 * Everything after the voice. A narrated video is a film: build (or change) > notify. A spec ad is drawn from its saved
 * shot list: sound > render draft > qa > notify.
 * Each step has a `jobs` row (and the render has `renders` rows) that the page watches through Realtime.
 * Any failed step sets the project to `failed` and rethrows, so the run shows why.
 */
export async function runPipeline(input: PipelineInput, deps: PipelineDeps): Promise<PipelineResult> {
  const { store, steps } = deps;
  const { projectId } = input;
  try {
    const make = await toMake(input, store);
    if (input.planJobId) {
      await store.setProjectStatus(projectId, "planning");
      // A film is planned by whoever builds it. The row still says which recording this run belongs to.
      const claimed = await store.closePlanJob(input.planJobId);
      if (claimed !== "done") return { status: "stopped", reason: claimed };
    }
    if (make === "nothing") {
      // The film is there already: only its last step had not been written down.
      return await ready(deps, projectId, { version: await store.latestVersion(projectId), flagged: 0, silent: false, soundSkipped: false });
    }
    if (make !== "spec ad") {
      if (make.work.do === "build") await steps.pictures(projectId);
      const { render, qa } = await makeFilm(deps, projectId, make.version, make.work);
      return await ready(deps, projectId, { version: make.version, flagged: countFlags(qa), silent: render.silent, soundSkipped: false });
    }

    const sound = await tracked(deps, projectId, "sound", {}, () => steps.sound(projectId));
    if (sound.status === "skipped") deps.log?.("sound skipped", { note: sound.note });

    const version = await store.latestVersion(projectId);
    const have = await store.hookLetters(projectId, version);
    const chosen = await store.chosenHook(projectId);
    const hooks = chosen && have.includes(chosen) ? [chosen] : have;
    const { render, qa } = await renderAndCheck(deps, { projectId, kind: "draft", resolution: "540x960", hooks, version });
    return await ready(deps, projectId, { version, flagged: countFlags(qa), silent: render.silent, soundSkipped: sound.status === "skipped" });
  } catch (e) {
    await store.setProjectStatus(projectId, "failed").catch(() => undefined);
    throw e;
  }
}

/** The draft can be watched: says so, and tells the owner. */
async function ready(deps: PipelineDeps, projectId: string, made: Omit<Extract<PipelineResult, { status: "ready" }>, "status">): Promise<PipelineResult> {
  const { flagged } = made;
  await deps.store.setProjectStatus(projectId, "ready");
  try {
    await tracked(deps, projectId, "notify", { flagged }, () => deps.steps.notify(projectId, { flagged }));
  } catch (e) {
    deps.log?.("the draft is ready but the notification failed", { error: e instanceof Error ? e.message : String(e) });
  }
  return { status: "ready", ...made };
}

/** A final render of the latest shot list: 1080 x 1920, or 1440 x 2560 on Pro and Agency. */
export async function runFinal(
  input: { projectId: string; resolution?: Resolution | undefined; hooks?: HookLetter[] | undefined },
  deps: PipelineDeps,
): Promise<{ version: number; flagged: number; resolution: Resolution }> {
  const { store } = deps;
  const resolution = input.resolution ?? "1080x1920";
  if (resolution === "540x960") throw new Error("A final is 1080 x 1920 or larger. 540 x 960 is the draft size.");
  const project = await store.loadProject(input.projectId);
  if (resolution === PRO_RESOLUTION && project.plan === "free") throw new Error("1440 x 2560 is a Pro option. Upgrade, or render at 1080 x 1920.");

  try {
    const version = await store.latestVersion(input.projectId);
    const { film } = await store.filmFacts(input.projectId);
    const have = await store.hookLetters(input.projectId, version);
    const asked = input.hooks?.filter((h) => have.includes(h));
    const { qa } = await renderAndCheck(deps, { projectId: input.projectId, kind: "final", resolution, hooks: asked?.length ? asked : have, version, film });
    await store.setProjectStatus(input.projectId, "ready");
    return { version, flagged: countFlags(qa), resolution };
  } catch (e) {
    await store.setProjectStatus(input.projectId, "ready").catch(() => undefined); // the draft is still good
    throw e;
  }
}
