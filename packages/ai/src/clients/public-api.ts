import type { z } from "zod";
import type { FetchLike } from "./elevenlabs";

const TIMEOUT_MS = 20_000;

/** A platform that did not give what was looked up. The team can do without, so callers report it and go on. */
export class LookupError extends Error {
  constructor(message: string, readonly status?: number, options?: ErrorOptions) {
    super(message, options);
    this.name = "LookupError";
  }
}

type Ask<T> = { service: string; what: string; url: string; headers: Record<string, string>; schema: z.ZodType<T>; fetchImpl?: FetchLike };

/** The number a platform gives an error, such as 190 for Meta's expired sign-in. Nothing else of the answer is kept. */
async function errorCode(res: Response): Promise<number | undefined> {
  const body: unknown = await res.json().catch(() => null);
  const code = (body as { error?: { code?: unknown } } | null)?.error?.code;
  return typeof code === "number" ? code : undefined;
}

/** One look at a platform's official API. Keys belong in `headers`: an address ends up in logs. */
export async function askPlatform<T>({ service, what, url, headers, schema, fetchImpl = fetch }: Ask<T>): Promise<T> {
  let res: Response;
  try {
    res = await fetchImpl(url, { headers: { accept: "application/json", ...headers }, redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (e: unknown) {
    throw new LookupError(`${service} could not be reached for ${what}`, undefined, { cause: e });
  }
  // The answer is left out of the message: it can repeat what was sent.
  if (!res.ok) {
    const code = await errorCode(res);
    throw new LookupError(`${service} answered ${res.status}${code === undefined || code === res.status ? "" : ` (code ${code})`} for ${what}`, res.status);
  }
  const parsed = schema.safeParse(await res.json().catch(() => null));
  if (!parsed.success) throw new LookupError(`${service}'s answer for ${what} was not what it should be`);
  return parsed.data;
}

/** Something a person wrote in public. Without their name: nobody needs it. */
export type Said = { text: string; url: string; date: string };
/** A much-watched short video. `title` is the first line of the caption where a platform has no titles. */
export type Short = { url: string; title: string; channel: string; views: number; date: string; lengthS: number | null; comments: Said[] };

/** Under this, the way a video opens has proved nothing. */
export const MIN_VIEWS = 10_000;
/** The longest comment or post worth reading. */
export const MAX_SAID_CHARS = 300;

export const day = (timestamp: string): string => timestamp.slice(0, 10);

/** The most watched first, with at most `perChannel` of one channel. Two channels can share a name, so `channelOf` may use an id. */
export function mostWatched<T extends { views: number }>(shorts: readonly T[], perChannel: number, max: number, channelOf: (s: T) => string): T[] {
  const sorted = shorts.filter((s) => s.views >= MIN_VIEWS).sort((a, b) => b.views - a.views);
  return sorted.filter((s, i) => sorted.slice(0, i).filter((o) => channelOf(o) === channelOf(s)).length < perChannel).slice(0, max);
}
