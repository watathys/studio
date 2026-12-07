/** Timers a Watchdog uses. Tests pass fakes. */
export type Clock = {
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
};

const realClock: Clock = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (h) => clearTimeout(h as NodeJS.Timeout),
};

/**
 * Notices a frozen render. Chrome can hang with the GPU stuck while the process stays alive, and the encoder keeps
 * reporting progress for frames it already has, so only frames actually RENDERED reset the timer: the render must
 * show `rendered` going up, or after `stallMs` the watchdog calls `onStall`.
 */
export class Watchdog {
  private last = 0;
  private handle: unknown;
  private stopped = true;

  constructor(
    private readonly opts: { stallMs: number; onStall: () => void },
    private readonly clock: Clock = realClock,
  ) {}

  /** Starts counting. The first frame has `stallMs` to appear (Chrome start-up and the first scene build are slow). */
  start(): void {
    this.stopped = false;
    this.last = 0;
    this.arm();
  }

  /** Call with the number of frames rendered so far. Only an increase counts as life. */
  rendered(count: number): void {
    if (this.stopped || count <= this.last) return;
    this.last = count;
    this.arm();
  }

  stop(): void {
    this.stopped = true;
    if (this.handle !== undefined) this.clock.clearTimeout(this.handle);
    this.handle = undefined;
  }

  private arm(): void {
    if (this.handle !== undefined) this.clock.clearTimeout(this.handle);
    this.handle = this.clock.setTimeout(() => {
      if (this.stopped) return;
      this.stopped = true;
      this.opts.onStall();
    }, this.opts.stallMs);
  }
}
