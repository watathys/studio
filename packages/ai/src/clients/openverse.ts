import { z } from "zod";
import type { FetchLike } from "./elevenlabs";

/**
 * Sounds we may use without crediting anyone: Freesound uploads marked CC0, found through Openverse.
 * Both conditions are sent with every search and checked again on every answer, so nothing else gets through.
 */
const API = "https://api.openverse.org/v1";
const SOURCE = "freesound";
const LICENSE = "cc0";
const FILE_HOST = "cdn.freesound.org";
const USER_AGENT = "sound-library-builder/1.0";
const TIMEOUT_MS = 30_000;
const MAX_FILE_BYTES = 30_000_000;

export class OpenverseError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "OpenverseError";
  }
}

const AudioSchema = z.object({
  id: z.string(),
  title: z.string().nullable(),
  creator: z.string().nullable(),
  license: z.string(),
  source: z.string(),
  /** The file. */
  url: z.string(),
  /** The sound's page. */
  foreign_landing_url: z.string(),
  /** Milliseconds. */
  duration: z.number().nullable(),
  mature: z.boolean(),
  tags: z.array(z.object({ name: z.string() })).nullable(),
});
const SearchSchema = z.object({ results: z.array(AudioSchema) });
type Audio = z.infer<typeof AudioSchema>;

export type Cc0Sound = { id: string; title: string; creator: string; page: string; file: string; seconds: number; tags: string[] };

function isFreesoundFile(url: string): boolean {
  try {
    const { protocol, host } = new URL(url);
    return protocol === "https:" && host === FILE_HOST;
  } catch {
    return false;
  }
}

/** Why a sound may not be used, or null when it may. */
function refusal(a: Audio): string | null {
  if (a.source !== SOURCE) return `it is from ${a.source}, not ${SOURCE}`;
  if (a.license !== LICENSE) return `its license is ${a.license}, not ${LICENSE}`;
  if (a.mature) return "it is marked as mature";
  // With the account gone there is nobody to say the upload was theirs to give away.
  if (!a.creator || /^deleted_user/i.test(a.creator)) return "its uploader's account is gone";
  if (!isFreesoundFile(a.url)) return "its file is not on Freesound";
  return null;
}

const toSound = (a: Audio): Cc0Sound => ({
  id: a.id,
  title: a.title ?? "untitled",
  creator: a.creator ?? "",
  page: a.foreign_landing_url,
  file: a.url,
  seconds: (a.duration ?? 0) / 1000,
  tags: (a.tags ?? []).map((t) => t.name),
});

type Options = { fetchImpl?: FetchLike; token?: string };

function limitMessage(res: Response): string {
  const hours = Math.ceil(Number(res.headers.get("retry-after") ?? 0) / 3600);
  return `Openverse's search limit is used up${hours > 0 ? ` (try again in about ${hours} h)` : ""}. A free API key raises it: see OPENVERSE_CLIENT_ID in .env.example.`;
}

async function getJson(path: string, { fetchImpl = fetch, token }: Options): Promise<unknown> {
  const res = await fetchImpl(`${API}${path}`, {
    headers: { "user-agent": USER_AGENT, ...(token ? { authorization: `Bearer ${token}` } : {}) },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 429) throw new OpenverseError(limitMessage(res), 429);
  if (!res.ok) throw new OpenverseError(`Openverse answered ${res.status}`, res.status);
  return res.json();
}

/** Searches Freesound's CC0 sounds. Without a token Openverse allows 10 of these a day. */
export async function findCc0Sounds(query: string, opts: Options = {}): Promise<Cc0Sound[]> {
  if (!query.trim()) throw new OpenverseError("say what sound to look for");
  const params = new URLSearchParams({ q: query.trim(), source: SOURCE, license: LICENSE, page_size: "20" });
  const { results } = SearchSchema.parse(await getJson(`/audio/?${params}`, opts));
  return results.filter((a) => refusal(a) === null).map(toSound);
}

/** One sound by its Openverse id. Throws when it is not a CC0 sound from Freesound. */
export async function getCc0Sound(id: string, opts: Options = {}): Promise<Cc0Sound> {
  const audio = AudioSchema.parse(await getJson(`/audio/${encodeURIComponent(id)}/`, opts));
  const reason = refusal(audio);
  if (reason) throw new OpenverseError(`"${audio.title}" (${id}) may not be used: ${reason}`);
  return toSound(audio);
}

/** The sound's MP3 (128 kbps: the better original needs a Freesound login). */
export async function downloadCc0Sound(sound: Cc0Sound, { fetchImpl = fetch }: Pick<Options, "fetchImpl"> = {}): Promise<Uint8Array> {
  if (!isFreesoundFile(sound.file)) throw new OpenverseError(`"${sound.title}": its file is not on Freesound`);
  const res = await fetchImpl(sound.file, { headers: { "user-agent": USER_AGENT }, redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new OpenverseError(`could not download "${sound.title}" (${res.status})`, res.status);
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length === 0 || bytes.length > MAX_FILE_BYTES) throw new OpenverseError(`"${sound.title}" is ${bytes.length} bytes`);
  return bytes;
}

/** A token from a registered (free) client, for more searches a day. */
export async function openverseToken(clientId: string, clientSecret: string, fetchImpl: FetchLike = fetch): Promise<string> {
  const res = await fetchImpl(`${API}/auth_tokens/token/`, {
    method: "POST",
    headers: { "user-agent": USER_AGENT },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: clientId, client_secret: clientSecret }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new OpenverseError(`Openverse did not accept the API key (${res.status})`, res.status);
  return z.object({ access_token: z.string().min(1) }).parse(await res.json()).access_token;
}
