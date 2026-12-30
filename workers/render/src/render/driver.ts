import type { HookLetter, Resolution, ShotList } from "@lore/shared";

/** One clip to draw: frames `from`..`to` (both included) of one hook variant. */
export type ClipJob = {
  list: ShotList;
  hook: HookLetter;
  /** Where each clip of a website in the list can be read: its path to a signed address. */
  footageUrls?: Record<string, string>;
  from: number;
  to: number;
  resolution: Resolution;
  /** Where the mp4 goes. */
  out: string;
  /** Encoder quality: the same for every clip of a render, so the clips can be joined without re-encoding. */
  quality: { crf: number; preset: "veryfast" | "medium" };
};

export type ClipHooks = {
  /** Called with the total number of frames rendered so far (not encoded: see Watchdog). */
  onRendered(count: number): void;
  /** Aborted when the render must stop (frozen, or the worker is shutting down). */
  signal: AbortSignal;
};

/** What draws clips. The real one is Remotion + headless Chrome; tests use a fake. */
export interface ClipDriver {
  render(job: ClipJob, hooks: ClipHooks): Promise<void>;
  /** Throws the browser away (after a freeze) so the next clip starts clean. */
  reset(): Promise<void>;
  close(): Promise<void>;
}
