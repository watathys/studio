import { PublishError } from "./adapter";

export type Json = Record<string, unknown>;

export type HttpOptions = {
  fetch?: typeof fetch;
  /** Replaced in tests so polling does not wait. */
  sleep?: (ms: number) => Promise<void>;
  pollIntervalMs?: number;
  /** How many times to check that the video has finished processing before giving up for now. */
  maxPolls?: number;
};

export const REQUEST_TIMEOUT_MS = 30_000;
/** One video or one piece of it. */
export const UPLOAD_TIMEOUT_MS = 10 * 60_000;
/** Finals are tens of megabytes. More than this is not one of our videos. */
const MAX_VIDEO_BYTES = 500_000_000;

export const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
export const readJson = async (res: Response): Promise<Json> => (await res.json().catch(() => ({}))) as Json;
export const reasonOf = (e: unknown): string => (e instanceof Error ? e.message : "the request failed");

/** Runs a request; a dropped connection becomes an error that is worth trying again. */
export async function reach(name: string, request: () => Promise<Response>, resumeToken?: string): Promise<Response> {
  try {
    return await request();
  } catch (e) {
    throw new PublishError(`${name}: ${reasonOf(e)}`, { retryable: true, resumeToken });
  }
}

/** The finished video, for platforms that want the bytes sent to them. */
export async function downloadVideo(f: typeof fetch, url: string): Promise<Uint8Array<ArrayBuffer>> {
  const res = await reach("Reading the video", () => f(url, { signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS) }));
  if (!res.ok) throw new PublishError("The finished video could not be read.", { retryable: true });
  if (Number(res.headers.get("content-length") ?? 0) > MAX_VIDEO_BYTES) throw new PublishError("The finished video is too large to post.");
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.byteLength === 0) throw new PublishError("The finished video is empty.");
  return bytes;
}
