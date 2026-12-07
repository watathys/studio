import { getElevenLabsEnv } from "@lore/shared/env";
import { z } from "zod";
import { CharAlignmentSchema, type CharAlignment } from "../voice/alignment";

const API = "https://api.elevenlabs.io/v1";

/** Newest first. A model the account or API does not know is skipped. */
export const TTS_MODELS = ["eleven_v4", "eleven_v3"] as const;

/** One set of settings for every part of a project, so body and hooks sound alike. */
export const VOICE_SETTINGS = {
  stability: 0.5,
  similarity_boost: 0.75,
  style: 0,
  use_speaker_boost: true,
  /** Slightly faster for the punchy pace. */
  speed: 1.07,
} as const;

export type FetchLike = typeof fetch;

export class ElevenLabsError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ElevenLabsError";
  }
}

const TtsResponseSchema = z.object({
  audio_base64: z.string().min(1),
  alignment: CharAlignmentSchema,
});

export type SynthesisResult = {
  /** MP3 bytes, 44.1 kHz. */
  audio: Uint8Array;
  alignment: CharAlignment;
  modelId: string;
};

type SynthesizeArgs = {
  voiceId: string;
  /** Text with audio tags, from formatForTTS. */
  text: string;
  apiKey?: string;
  fetchImpl?: FetchLike;
  retryDelayMs?: number;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function post(args: Required<Pick<SynthesizeArgs, "voiceId" | "text" | "apiKey" | "fetchImpl" | "retryDelayMs">>, modelId: string) {
  const url = `${API}/text-to-speech/${encodeURIComponent(args.voiceId)}/with-timestamps?output_format=mp3_44100_128`;
  for (let attempt = 0; ; attempt++) {
    const res = await args.fetchImpl(url, {
      method: "POST",
      headers: { "xi-api-key": args.apiKey, "content-type": "application/json" },
      body: JSON.stringify({ text: args.text, model_id: modelId, voice_settings: VOICE_SETTINGS }),
      signal: AbortSignal.timeout(180_000),
    });
    if (res.ok) return res;
    if ((res.status === 429 || res.status >= 500) && attempt < 2) {
      await sleep(args.retryDelayMs * 2 ** attempt);
      continue;
    }
    const detail = (await res.text().catch(() => "")).slice(0, 300);
    throw new ElevenLabsError(`ElevenLabs ${res.status}: ${detail}`, res.status);
  }
}

/**
 * Text to speech with character timestamps. Tries the newest Eleven model
 * first and falls back to the next one when a model is not available.
 * The API key is never logged.
 */
export async function synthesizeWithTimestamps(args: SynthesizeArgs): Promise<SynthesisResult> {
  const full = {
    voiceId: args.voiceId,
    text: args.text,
    apiKey: args.apiKey ?? getElevenLabsEnv().ELEVENLABS_API_KEY,
    fetchImpl: args.fetchImpl ?? fetch,
    retryDelayMs: args.retryDelayMs ?? 1500,
  };

  let lastError: unknown;
  for (const modelId of TTS_MODELS) {
    try {
      const res = await post(full, modelId);
      const body = TtsResponseSchema.parse(await res.json());
      return { audio: Buffer.from(body.audio_base64, "base64"), alignment: body.alignment, modelId };
    } catch (e) {
      lastError = e;
      const modelProblem = e instanceof ElevenLabsError && [400, 404, 422].includes(e.status) && /model/i.test(e.message);
      if (!modelProblem) throw e;
    }
  }
  throw lastError;
}

export type VoiceInfo = { ok: boolean; preview_url: string | null };

const infoCache = new Map<string, { at: number; info: VoiceInfo }>();
const INFO_TTL_MS = 60 * 60 * 1000;

/** Looks up voices (existence and the sample clip used by the play buttons). Cached for an hour. */
export async function getVoiceInfo(
  ids: readonly string[],
  opts: { apiKey?: string; fetchImpl?: FetchLike } = {},
): Promise<Record<string, VoiceInfo>> {
  const apiKey = opts.apiKey ?? getElevenLabsEnv().ELEVENLABS_API_KEY;
  const doFetch = opts.fetchImpl ?? fetch;
  const out: Record<string, VoiceInfo> = {};

  await Promise.all(
    ids.map(async (id) => {
      const hit = infoCache.get(id);
      if (hit && Date.now() - hit.at < INFO_TTL_MS) {
        out[id] = hit.info;
        return;
      }
      try {
        const res = await doFetch(`${API}/voices/${encodeURIComponent(id)}`, {
          headers: { "xi-api-key": apiKey },
          signal: AbortSignal.timeout(15_000),
        });
        const json = res.ok ? ((await res.json()) as { preview_url?: string | null }) : null;
        out[id] = { ok: res.ok, preview_url: json?.preview_url ?? null };
        // Cache real answers only (found / not found), never a server hiccup or a network blip.
        if (res.ok || res.status === 404) infoCache.set(id, { at: Date.now(), info: out[id] });
      } catch {
        out[id] = { ok: false, preview_url: null };
      }
    }),
  );
  return out;
}
