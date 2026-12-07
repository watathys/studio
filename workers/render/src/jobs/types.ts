import type { JobProgress } from "@lore/shared";

/** What a job handler gets besides its payload. */
export type JobContext = {
  jobId: string;
  /** Aborted when the worker shuts down or the job lost its lease (another worker took it). Stop at once. */
  signal: AbortSignal;
  /** Tells the page where the job is ("Rendering draft: shot 12 of 28"). Cheap to call often; writes are throttled. */
  progress(p: JobProgress): void;
};
