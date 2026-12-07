import {
  PRO_RESOLUTION,
  type HookLetter,
  type JobProgress,
  type QaJobResult,
  type RenderJobResult,
  type Resolution,
} from "@lore/shared";

export type ProjectStatus = "planning" | "rendering" | "qa" | "ready" | "failed";
export type StepJobType = "sound" | "notify";

/** The tables the pipeline touches. Tests use a fake. */
export interface PipelineStore {
  loadProject(projectId: string): Promise<{ styleKind: "2d" | "3d"; styleVersionId: string | null; plan: "free" | "pro" | "agency" }>;
  latestVersion(projectId: string): Promise<number>;
  /** The hooks this version of the shot list has (A, B, C... 1 to 5 of them). */
  hookLetters(projectId: string, version: number): Promise<HookLetter[]>;
  setProjectStatus(projectId: string, status: ProjectStatus): Promise<void>;
  /** Creates one `renders` row per hook (status queued) and returns their ids. */
  createRenders(projectId: string, version: number, kind: "draft" | "final", hooks: HookLetter[]): Promise<Partial<Record<HookLetter, string>>>;
  /** A job for the render worker to claim. */
  queueJob(projectId: string, type: "render" | "qa", payload: Record<string, unknown>): Promise<string>;
  getJob(jobId: string): Promise<{ status: "queued" | "running" | "succeeded" | "failed" | "canceled"; result: unknown; progress: JobProgress | null } | null>;
  /** A job that Trigger.dev itself runs (sound, notify): created running, so the page shows it. */
  startStepJob(projectId: string, type: StepJobType, payload: Record<string, unknown>): Promise<string>;
  finishStepJob(jobId: string, outcome: { status: "succeeded"; result: unknown } | { status: "failed"; error: string }): Promise<void>;
  /** Ends a job nobody claimed. */
  cancelQueuedJob(jobId: string, message: string): Promise<void>;
}

export interface PipelineSteps {
  /** Runs the plan job. Throws if planning failed. */
  plan(planJobId: string): Promise<"done" | "skipped" | "superseded">;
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

/** Queues a render job, waits for it, then queues and waits for its QA. Shared by the draft and the final. */
async function renderAndCheck(
  deps: PipelineDeps,
  args: { projectId: string; kind: "draft" | "final"; resolution: Resolution; hooks: HookLetter[]; version: number },
): Promise<{ render: RenderJobResult; qa: QaJobResult | null }> {
  const { store } = deps;
  const project = await store.loadProject(args.projectId);
  const renders = await store.createRenders(args.projectId, args.version, args.kind, args.hooks);
  const common = { version: args.version, style_kind: project.styleKind, style_version_id: project.styleVersionId };

  await store.setProjectStatus(args.projectId, "rendering");
  const renderJobId = await store.queueJob(args.projectId, "render", { kind: args.kind, ...common, resolution: args.resolution, renders });
  deps.log?.(`${args.kind} render queued`, { renderJobId });
  const render = await waitForJob<RenderJobResult>(renderJobId, `${args.kind} render`, deps);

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

/**
 * The whole pipeline after the voice is made: plan > sound > render draft > qa > notify.
 * Each step has a `jobs` row (and the render has `renders` rows) that the page watches through Realtime.
 * Any failed step sets the project to `failed` and rethrows, so the run shows why.
 */
export async function runPipeline(input: { projectId: string; planJobId?: string | undefined }, deps: PipelineDeps): Promise<PipelineResult> {
  const { store, steps } = deps;
  const { projectId } = input;
  try {
    if (input.planJobId) {
      await store.setProjectStatus(projectId, "planning");
      const planned = await steps.plan(input.planJobId);
      if (planned !== "done") return { status: "stopped", reason: planned };
    }

    const sound = await tracked(deps, projectId, "sound", {}, () => steps.sound(projectId));
    if (sound.status === "skipped") deps.log?.("sound skipped", { note: sound.note });

    const version = await store.latestVersion(projectId);
    const { render, qa } = await renderAndCheck(deps, { projectId, kind: "draft", resolution: "540x960", hooks: await store.hookLetters(projectId, version), version });

    const flagged = countFlags(qa);
    await store.setProjectStatus(projectId, "ready");
    try {
      await tracked(deps, projectId, "notify", { flagged }, () => steps.notify(projectId, { flagged }));
    } catch (e) {
      deps.log?.("the draft is ready but the notification failed", { error: e instanceof Error ? e.message : String(e) });
    }
    return { status: "ready", version, flagged, silent: render.silent, soundSkipped: sound.status === "skipped" };
  } catch (e) {
    await store.setProjectStatus(projectId, "failed").catch(() => undefined);
    throw e;
  }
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
    const have = await store.hookLetters(input.projectId, version);
    const asked = input.hooks?.filter((h) => have.includes(h));
    const { qa } = await renderAndCheck(deps, { projectId: input.projectId, kind: "final", resolution, hooks: asked?.length ? asked : have, version });
    await store.setProjectStatus(input.projectId, "ready");
    return { version, flagged: countFlags(qa), resolution };
  } catch (e) {
    await store.setProjectStatus(input.projectId, "ready").catch(() => undefined); // the draft is still good
    throw e;
  }
}
