import { z } from "zod";
import type { FetchLike } from "./elevenlabs";

/** Atonom's public beta API: Agent Teams (the writers' room) and Browser Automation (see atonom-browser.ts). */
const API = "https://api.atonom.ai/beta";
const REQUEST_TIMEOUT_MS = 60_000;
/** One employee takes ten seconds to a minute. */
const JOB_TIMEOUT_MS = 5 * 60_000;
const POLL_MS = 3000;
/** Failed looks at a running job in a row before giving up on it. The job itself keeps going and is already paid for. */
const MAX_POLL_FAILURES = 5;
/** Too many requests: ask again this often, waiting twice as long each time. A few scripts at once reach Atonom's limit. */
const BUSY_RETRIES = 5;
const BUSY_WAIT_MS = 4000;
const TOO_MANY_REQUESTS = 429;
const STOPPED = new Set(["failed", "cancelled", "skipped-no-budget", "paused"]);

export class AtonomError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "AtonomError";
  }
}

const StartedSchema = z.object({ jobs: z.array(z.object({ id: z.string().min(1) })).min(1) });
const JobSchema = z.object({ status: z.string(), result: z.string().nullish(), error: z.string().nullish() });
const WrappedSchema = z.object({ result: z.string() });

type RunInput = {
  specialistId: string;
  /** Shown in Atonom's list of jobs. */
  name: string;
  payload: string;
  /** Atonom's test mode: searches are real, calls to other systems are faked. The team only searches, so it stays on. */
  sandbox?: boolean;
};
export type AtonomOptions = { apiKey: string; fetchImpl?: FetchLike; /** The first wait when Atonom is busy. Shorter in tests. */ busyWaitMs?: number };
type RunOptions = AtonomOptions & { pollMs?: number; timeoutMs?: number };

export const pathPart = (id: string): string => {
  if (!/^[\w-]+$/.test(id)) throw new AtonomError(`"${id}" is not an Atonom id`);
  return id;
};

/** One call to Agent Teams. */
export const atonomRequest = (path: string, init: RequestInit, options: AtonomOptions): Promise<unknown> => atonomCall(`/agent-teams${path}`, init, options);

/** One call to Atonom. When it is too busy it refuses before doing anything, so only then is it safe to ask again. */
export async function atonomCall(path: string, init: RequestInit, options: AtonomOptions): Promise<unknown> {
  for (let n = 0; ; n++) {
    try {
      return await callOnce(path, init, options);
    } catch (e: unknown) {
      if (!(e instanceof AtonomError) || e.status !== TOO_MANY_REQUESTS || n >= BUSY_RETRIES) throw e;
      await new Promise((resolve) => setTimeout(resolve, (options.busyWaitMs ?? BUSY_WAIT_MS) * 2 ** n));
    }
  }
}

async function callOnce(path: string, init: RequestInit, { apiKey, fetchImpl = fetch }: AtonomOptions): Promise<unknown> {
  const res = await fetchImpl(`${API}${path}`, {
    ...init,
    headers: { "x-api-key": apiKey, accept: "application/json", "content-type": "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  // The body is left out: it can repeat what was sent.
  if (!res.ok) throw new AtonomError(`Atonom answered ${res.status}`, res.status);
  return res.status === 204 ? null : res.json();
}

/** Atonom wraps what the employee wrote as `{"result": "…"}`. */
function unwrap(result: string): string {
  try {
    const wrapped = WrappedSchema.safeParse(JSON.parse(result));
    return wrapped.success ? wrapped.data.result : result;
  } catch {
    return result;
  }
}

/** Trouble that can pass by itself: too many requests, a server error, or no answer at all. */
export const canPass = (e: unknown): boolean => (e instanceof AtonomError ? e.status === 429 || (e.status ?? 0) >= 500 : !(e instanceof z.ZodError));

/** Gives an employee one job and waits for what it writes. */
export async function runSpecialist({ specialistId, name, payload, sandbox = true }: RunInput, options: RunOptions): Promise<string> {
  const employee = `/specialists/${pathPart(specialistId)}`;
  const body = JSON.stringify({ name, sandbox, iterations: 1, payload });
  const { jobs } = StartedSchema.parse(await atonomRequest(`${employee}:run`, { method: "POST", body }, options));
  const id = pathPart(jobs[0]!.id);

  const deadline = Date.now() + (options.timeoutMs ?? JOB_TIMEOUT_MS);
  let failures = 0;
  for (;;) {
    let job: z.infer<typeof JobSchema> | null = null;
    try {
      job = JobSchema.parse(await atonomRequest(`${employee}/jobs/${id}`, { method: "GET" }, options));
      failures = 0;
    } catch (e: unknown) {
      if (!canPass(e) || ++failures >= MAX_POLL_FAILURES) throw e;
    }
    if (job?.status === "complete") return unwrap(job.result ?? "");
    if (job && STOPPED.has(job.status)) throw new AtonomError(`Atonom job ${id} ${job.status}: ${job.error ?? "no reason given"}`);
    // Checked after looking, never before: when the computer slept, the time is up but the job may well be done.
    if (Date.now() >= deadline) throw new AtonomError(`Atonom job ${id} is still running after ${Math.round((options.timeoutMs ?? JOB_TIMEOUT_MS) / 1000)} s`);
    await new Promise((resolve) => setTimeout(resolve, options.pollMs ?? POLL_MS));
  }
}
