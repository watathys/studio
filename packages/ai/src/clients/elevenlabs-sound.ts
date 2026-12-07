import { getElevenLabsEnv } from "@lore/shared/env";
import { ElevenLabsError, type FetchLike } from "./elevenlabs";

const API = "https://api.elevenlabs.io/v1";
const OUTPUT_FORMAT = "mp3_44100_128";

type Common = { apiKey?: string; fetchImpl?: FetchLike; retryDelayMs?: number };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The music API is not part of this ElevenLabs plan. Callers fall back to licensed beds. */
export class MusicUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MusicUnavailableError";
  }
}

async function postAudio(path: string, body: unknown, c: Common, timeoutMs: number): Promise<{ audio: Uint8Array; status: number }> {
  const apiKey = c.apiKey ?? getElevenLabsEnv().ELEVENLABS_API_KEY;
  const doFetch = c.fetchImpl ?? fetch;
  for (let attempt = 0; ; attempt++) {
    const res = await doFetch(`${API}${path}?output_format=${OUTPUT_FORMAT}`, {
      method: "POST",
      headers: { "xi-api-key": apiKey, "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.ok) return { audio: new Uint8Array(await res.arrayBuffer()), status: res.status };
    if ((res.status === 429 || res.status >= 500) && attempt < 2) {
      await sleep((c.retryDelayMs ?? 1500) * 2 ** attempt);
      continue;
    }
    const detail = (await res.text().catch(() => "")).slice(0, 300);
    throw new ElevenLabsError(`ElevenLabs ${res.status}: ${detail}`, res.status);
  }
}

export const SFX_MIN_S = 0.5;
export const SFX_MAX_S = 30;

export type SoundEffectArgs = Common & {
  description: string;
  /** Seconds, 0.5-30. Leave out to let the model pick the natural length. */
  durationS?: number;
};

/** One sound effect from a text description (ElevenLabs sound-effects API). Returns MP3 bytes, 44.1 kHz. */
export async function generateSoundEffect(args: SoundEffectArgs): Promise<Uint8Array> {
  const text = args.description.trim();
  if (!text) throw new Error("describe the sound you want");
  const body: Record<string, unknown> = { text, prompt_influence: 0.5 };
  if (args.durationS !== undefined) body.duration_seconds = Math.min(SFX_MAX_S, Math.max(SFX_MIN_S, args.durationS));
  const { audio } = await postAudio("/sound-generation", body, args, 60_000);
  return audio;
}

export const MUSIC_MIN_MS = 3_000;
export const MUSIC_MAX_MS = 300_000;

export type MusicArgs = Common & {
  prompt: string;
  lengthMs: number;
};

/** The API says "not on your plan" in a few ways. A used-up quota is a different problem and is not hidden. */
function isPlanProblem(e: ElevenLabsError): boolean {
  if (/quota/i.test(e.message)) return false;
  return e.status === 402 || e.status === 403 || e.status === 401 || /paid|plan|upgrade|permission|subscription/i.test(e.message);
}

/**
 * An instrumental music bed from a text prompt (ElevenLabs music API, instrumental only).
 * Returns MP3 bytes, 44.1 kHz. Throws MusicUnavailableError when the plan does not include the music API,
 * so callers can fall back to the licensed beds in `music_tracks`.
 */
export async function generateMusic(args: MusicArgs): Promise<Uint8Array> {
  if (!args.prompt.trim()) throw new Error("describe the music you want");
  const music_length_ms = Math.min(MUSIC_MAX_MS, Math.max(MUSIC_MIN_MS, Math.round(args.lengthMs)));
  try {
    const { audio } = await postAudio(
      "/music",
      { prompt: args.prompt.trim(), music_length_ms, model_id: "music_v1", force_instrumental: true },
      args,
      180_000,
    );
    return audio;
  } catch (e) {
    if (e instanceof ElevenLabsError && isPlanProblem(e)) {
      throw new MusicUnavailableError(`The ElevenLabs music API is not available on this plan (${e.message}). Use the licensed beds.`);
    }
    throw e;
  }
}
