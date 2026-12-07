import { describe, expect, it } from "vitest";
import type { HookLetter, JobProgress } from "@lore/shared";
import { runFinal, runPipeline, waitForJob, type PipelineDeps, type PipelineStore, type PipelineSteps, type ProjectStatus } from "../run-pipeline";

type Job = { id: string; type: string; payload: Record<string, unknown>; status: "queued" | "running" | "succeeded" | "failed" | "canceled"; result: unknown; progress: JobProgress | null };

function world(opts: { plan?: "free" | "pro" | "agency"; hooks?: HookLetter[]; worker?: (job: Job, tick: number) => void } = {}) {
  const jobs = new Map<string, Job>();
  const statuses: ProjectStatus[] = [];
  const events: string[] = [];
  let n = 0;
  let tick = 0;
  const store: PipelineStore = {
    loadProject: async () => ({ styleKind: "3d", styleVersionId: "sv-1", plan: opts.plan ?? "free" }),
    latestVersion: async () => 3,
    hookLetters: async () => opts.hooks ?? (["A", "B", "C", "D", "E"] as HookLetter[]),
    setProjectStatus: async (_, s) => void statuses.push(s),
    createRenders: async (_p, _v, kind, hooks) => {
      events.push(`renders ${kind} ${hooks.join("")}`);
      return Object.fromEntries(hooks.map((h) => [h, `r-${h}`])) as Partial<Record<HookLetter, string>>;
    },
    queueJob: async (_, type, payload) => {
      const id = `job-${++n}`;
      jobs.set(id, { id, type, payload, status: "queued", result: null, progress: null });
      events.push(`queue ${type}`);
      return id;
    },
    getJob: async (id) => jobs.get(id) ?? null,
    startStepJob: async (_, type, payload) => {
      const id = `job-${++n}`;
      jobs.set(id, { id, type, payload, status: "running", result: null, progress: null });
      events.push(`start ${type}`);
      return id;
    },
    finishStepJob: async (id, o) => {
      const j = jobs.get(id)!;
      j.status = o.status;
      j.result = o.status === "succeeded" ? o.result : { error: o.error };
      events.push(`finish ${j.type} ${o.status}`);
    },
    cancelQueuedJob: async (id, message) => {
      const j = jobs.get(id)!;
      if (j.status === "queued") Object.assign(j, { status: "failed", result: { error: message } });
    },
  };
  // A pretend render worker: each time the pipeline sleeps, it advances every queued/running render job.
  const worker = opts.worker ?? ((job, t) => {
    if (job.status === "queued") job.status = "running";
    else if (job.status === "running" && t >= 2) {
      job.status = "succeeded";
      job.result = job.type === "render" ? { videos: {}, clips: 20, cached: 0, silent: false } : { remaining: [], fixed: [], videos: {} };
    }
  });
  const sleep = async () => {
    tick++;
    for (const j of jobs.values()) if (j.type === "render" || j.type === "qa") worker(j, tick);
  };
  return { store, jobs, statuses, events, sleep };
}

const steps = (log: string[], over: Partial<PipelineSteps> = {}): PipelineSteps => ({
  plan: async () => (log.push("plan"), "done"),
  sound: async () => (log.push("sound"), { status: "done" }),
  notify: async (_, info) => void log.push(`notify flagged=${info.flagged}`),
  ...over,
});

const deps = (w: ReturnType<typeof world>, log: string[], over: Partial<PipelineDeps> = {}): PipelineDeps => ({
  store: w.store, steps: steps(log), sleep: w.sleep, pollMs: 1, log: (m) => void log.push(`log: ${m}`), ...over,
});

describe("runPipeline", () => {
  it("runs plan > sound > render draft > qa > notify in order and leaves the project ready", async () => {
    const w = world();
    const log: string[] = [];
    const out = await runPipeline({ projectId: "p", planJobId: "plan-1" }, deps(w, log));
    expect(out).toEqual({ status: "ready", version: 3, flagged: 0, silent: false, soundSkipped: false });
    expect(log.filter((l) => !l.startsWith("log:"))).toEqual(["plan", "sound", "notify flagged=0"]);
    expect(w.events).toEqual(["start sound", "finish sound succeeded", "renders draft ABCDE", "queue render", "queue qa", "start notify", "finish notify succeeded"]);
    expect(w.statuses).toEqual(["planning", "rendering", "qa", "ready"]);
  });

  it("queues the draft at 540x960 for all five hooks with the style kind, so the right worker takes it", async () => {
    const w = world();
    await runPipeline({ projectId: "p" }, deps(w, []));
    const render = [...w.jobs.values()].find((j) => j.type === "render")!;
    expect(render.payload).toMatchObject({ kind: "draft", version: 3, style_kind: "3d", style_version_id: "sv-1", resolution: "540x960", renders: { A: "r-A", E: "r-E" } });
    const qa = [...w.jobs.values()].find((j) => j.type === "qa")!;
    expect(qa.payload).toMatchObject({ kind: "draft", render_job_id: render.id });
  });

  it("renders only the hooks the video has", async () => {
    const w = world({ hooks: ["A", "B", "C"] });
    await runPipeline({ projectId: "p" }, deps(w, []));
    expect(w.events).toContain("renders draft ABC");
    const render = [...w.jobs.values()].find((j) => j.type === "render")!;
    expect(Object.keys(render.payload.renders as object)).toEqual(["A", "B", "C"]);
  });

  it("starts from sound when there is no plan job (the plan already exists)", async () => {
    const w = world();
    const log: string[] = [];
    await runPipeline({ projectId: "p" }, deps(w, log));
    expect(log).not.toContain("plan");
    expect(w.statuses[0]).toBe("rendering");
  });

  it("stops quietly when the plan was superseded by a newer one", async () => {
    const w = world();
    const log: string[] = [];
    const out = await runPipeline({ projectId: "p", planJobId: "x" }, deps(w, log, { steps: steps(log, { plan: async () => "superseded" }) }));
    expect(out).toEqual({ status: "stopped", reason: "superseded" });
    expect(w.events).toEqual([]);
  });

  it("carries on without sound when the library is empty, and says so", async () => {
    const w = world();
    const log: string[] = [];
    const out = await runPipeline({ projectId: "p" }, deps(w, log, { steps: steps(log, { sound: async () => ({ status: "skipped", note: "no music" }) }) }));
    expect(out).toMatchObject({ status: "ready", soundSkipped: true });
  });

  it("counts flagged shots and video problems for the notification", async () => {
    const w = world({
      worker: (job) => {
        job.status = "succeeded";
        job.result = job.type === "render"
          ? { videos: {}, clips: 20, cached: 5, silent: true }
          : { remaining: [{ shot_id: "b3", flags: [{ check: "frozen", message: "m" }] }], fixed: ["b1"], videos: { A: [{ check: "loudness", message: "m" }] } };
      },
    });
    const log: string[] = [];
    const out = await runPipeline({ projectId: "p" }, deps(w, log));
    expect(out).toMatchObject({ flagged: 2, silent: true });
    expect(log).toContain("notify flagged=2");
  });

  it("a failed render fails the project and says why", async () => {
    const w = world({
      worker: (job) => {
        job.status = "failed";
        job.result = { error: "shot b9 could not be rendered" };
      },
    });
    await expect(runPipeline({ projectId: "p" }, deps(w, []))).rejects.toThrow("draft render failed: shot b9 could not be rendered");
    expect(w.statuses.at(-1)).toBe("failed");
  });

  it("a failed sound step fails the project and its jobs row", async () => {
    const w = world();
    const log: string[] = [];
    await expect(runPipeline({ projectId: "p" }, deps(w, log, { steps: steps(log, { sound: async () => { throw new Error("ElevenLabs is down"); } }) }))).rejects.toThrow("ElevenLabs is down");
    expect(w.events).toContain("finish sound failed");
    expect(w.statuses.at(-1)).toBe("failed");
  });

  it("a QA job that cannot run is a warning, not a failure", async () => {
    const w = world({
      worker: (job) => {
        job.status = job.type === "render" ? "succeeded" : "failed";
        job.result = job.type === "render" ? { videos: {}, clips: 1, cached: 0, silent: false } : { error: "qa crashed" };
      },
    });
    const log: string[] = [];
    const out = await runPipeline({ projectId: "p" }, deps(w, log));
    expect(out.status).toBe("ready");
    expect(log.some((l) => l.includes("quality check did not finish"))).toBe(true);
  });

  it("a notification that fails does not undo a ready draft", async () => {
    const w = world();
    const log: string[] = [];
    const out = await runPipeline({ projectId: "p" }, deps(w, log, { steps: steps(log, { notify: async () => { throw new Error("Resend 403"); } }) }));
    expect(out.status).toBe("ready");
    expect(w.statuses.at(-1)).toBe("ready");
    expect(w.events).toContain("finish notify failed");
  });
});

describe("waitForJob", () => {
  it("gives up and closes the job when no worker ever takes it", async () => {
    const w = world({ worker: () => undefined });
    let clock = 0;
    const id = await w.store.queueJob("p", "render", {});
    await expect(
      waitForJob(id, "draft render", { store: w.store, steps: steps([]), sleep: async () => void (clock += 60_000), now: () => clock, pollMs: 1, queueTimeoutMs: 600_000 }),
    ).rejects.toThrow("No render worker took the draft render job in time");
    expect(w.jobs.get(id)!.status).toBe("failed");
  });

  it("gives up on a job that runs for too long", async () => {
    const w = world({ worker: (j) => void (j.status = "running") });
    let clock = 0;
    const id = await w.store.queueJob("p", "render", {});
    await expect(
      waitForJob(id, "draft render", { store: w.store, steps: steps([]), sleep: async () => { clock += 60_000; w.jobs.get(id)!.status = "running"; }, now: () => clock, pollMs: 1, runTimeoutMs: 300_000 }),
    ).rejects.toThrow("ran for too long");
  });
});

describe("runFinal", () => {
  it("renders a final at 1080x1920 for the hooks asked for", async () => {
    const w = world();
    const out = await runFinal({ projectId: "p", hooks: ["C"] }, deps(w, []));
    expect(out).toEqual({ version: 3, flagged: 0, resolution: "1080x1920" });
    expect([...w.jobs.values()].find((j) => j.type === "render")!.payload).toMatchObject({ kind: "final", resolution: "1080x1920", renders: { C: "r-C" } });
    expect(w.statuses.at(-1)).toBe("ready");
  });

  it("1440x2560 is for Pro and Agency only", async () => {
    await expect(runFinal({ projectId: "p", resolution: "1440x2560" }, deps(world({ plan: "free" }), []))).rejects.toThrow("Pro option");
    const w = world({ plan: "pro" });
    expect((await runFinal({ projectId: "p", resolution: "1440x2560" }, deps(w, []))).resolution).toBe("1440x2560");
  });

  it("refuses the draft size", async () => {
    await expect(runFinal({ projectId: "p", resolution: "540x960" }, deps(world(), []))).rejects.toThrow("draft size");
  });
});
