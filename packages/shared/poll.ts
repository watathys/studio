/**
 * Calls `check` every `intervalMs` until it returns a value (not undefined) or `timeoutMs` has passed.
 * Used to wait for the render worker, which answers through a table row.
 */
export async function pollUntil<T>(
  check: () => Promise<T | undefined>,
  opts: { intervalMs: number; timeoutMs: number; sleep?: (ms: number) => Promise<void>; now?: () => number },
): Promise<{ done: true; value: T } | { done: false }> {
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const now = opts.now ?? Date.now;
  const deadline = now() + opts.timeoutMs;
  for (;;) {
    const value = await check();
    if (value !== undefined) return { done: true, value };
    if (now() + opts.intervalMs > deadline) return { done: false };
    await sleep(opts.intervalMs);
  }
}
