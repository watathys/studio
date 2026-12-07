import { getElevenLabsEnv } from "@lore/shared/env";
import { z } from "zod";
import { ElevenLabsError, type FetchLike } from "./elevenlabs";

const API = "https://api.elevenlabs.io";

/** One voice as the picker shows it. `publicOwnerId` is set for Voice Library voices (needed to add one to the account). */
export type VoiceListing = {
  id: string;
  publicOwnerId: string | null;
  name: string;
  description: string;
  previewUrl: string | null;
  gender: string | null;
  age: string | null;
  accent: string | null;
  useCase: string | null;
  descriptive: string | null;
  language: string | null;
  category: string | null;
  /** Already usable by this account (no add step needed). */
  inAccount: boolean;
};

export type VoiceSort = "trending" | "newest" | "most_used" | "most_cloned";
export type VoiceScope = "library" | "mine";

export type VoiceQuery = {
  scope?: VoiceScope;
  search?: string;
  gender?: string;
  age?: string;
  accent?: string;
  useCase?: string;
  language?: string;
  sort?: VoiceSort;
  /** Zero-based. */
  page?: number;
  pageSize?: number;
};

export type VoicePage = { voices: VoiceListing[]; hasMore: boolean; total: number | null };

/** The values ElevenLabs filters on, so the picker never offers a filter that does nothing. */
export const VOICE_FILTERS = {
  gender: ["male", "female", "neutral"],
  age: ["young", "middle_aged", "old"],
  accent: ["american", "british", "australian", "irish", "scottish", "indian", "canadian", "african", "south african", "new zealand", "jamaican"],
  useCase: ["narrative_story", "informative_educational", "entertainment_tv", "social_media", "advertisement", "characters_animation", "conversational"],
} as const;

const SORT_PARAM: Record<VoiceSort, string> = {
  trending: "trending",
  newest: "created_date",
  most_used: "usage_character_count_1y",
  most_cloned: "cloned_by_count",
};

const str = z.string().nullish().transform((v) => (v ? v : null));

const SharedVoiceSchema = z.object({
  public_owner_id: z.string(),
  voice_id: z.string(),
  name: z.string(),
  description: str,
  preview_url: str,
  gender: str,
  age: str,
  accent: str,
  use_case: str,
  descriptive: str,
  language: str,
  category: str,
});

const SharedPageSchema = z.object({
  voices: z.array(z.unknown()),
  has_more: z.boolean().optional(),
  total_count: z.number().nullish(),
});

const AccountVoiceSchema = z.object({
  voice_id: z.string(),
  name: z.string(),
  description: str,
  preview_url: str,
  category: str,
  labels: z.record(z.string(), z.unknown()).nullish(),
});

const AccountPageSchema = z.object({ voices: z.array(z.unknown()) });

const label = (labels: Record<string, unknown> | null | undefined, key: string): string | null => {
  const v = labels?.[key];
  return typeof v === "string" && v ? v : null;
};

type Env = { apiKey?: string; fetchImpl?: FetchLike };

async function getJson(path: string, params: URLSearchParams, env: Env): Promise<unknown> {
  const res = await (env.fetchImpl ?? fetch)(`${API}${path}?${params}`, {
    headers: { "xi-api-key": env.apiKey ?? getElevenLabsEnv().ELEVENLABS_API_KEY },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new ElevenLabsError(`ElevenLabs ${res.status}: ${(await res.text().catch(() => "")).slice(0, 300)}`, res.status);
  return res.json();
}

const clampPage = (n: number | undefined) => Math.max(0, Math.min(Math.trunc(n ?? 0), 500));
const clampSize = (n: number | undefined) => Math.max(1, Math.min(Math.trunc(n ?? 24), 50));

/** Every voice in the ElevenLabs Voice Library, filtered and sorted by ElevenLabs. */
export async function searchLibraryVoices(query: VoiceQuery, env: Env = {}): Promise<VoicePage> {
  const params = new URLSearchParams({ page_size: String(clampSize(query.pageSize)), page: String(clampPage(query.page)) });
  const set = (key: string, value: string | undefined) => {
    if (value?.trim()) params.set(key, value.trim());
  };
  set("search", query.search);
  set("gender", query.gender);
  set("age", query.age);
  set("accent", query.accent);
  set("use_cases", query.useCase);
  set("language", query.language);
  params.set("sort", SORT_PARAM[query.sort ?? "trending"]);

  const page = SharedPageSchema.parse(await getJson("/v1/shared-voices", params, env));
  const voices = page.voices.flatMap((raw) => {
    const v = SharedVoiceSchema.safeParse(raw);
    if (!v.success) return [];
    return [
      {
        id: v.data.voice_id,
        publicOwnerId: v.data.public_owner_id,
        name: v.data.name,
        description: v.data.description ?? "",
        previewUrl: v.data.preview_url,
        gender: v.data.gender,
        age: v.data.age,
        accent: v.data.accent,
        useCase: v.data.use_case,
        descriptive: v.data.descriptive,
        language: v.data.language,
        category: v.data.category,
        inAccount: false,
      } satisfies VoiceListing,
    ];
  });
  return { voices, hasMore: page.has_more ?? false, total: page.total_count ?? null };
}

/** The voices already in this ElevenLabs account (the premade ones and the ones added from the library). */
export async function listAccountVoices(query: VoiceQuery = {}, env: Env = {}): Promise<VoicePage> {
  const params = new URLSearchParams({ page_size: "100" });
  if (query.search?.trim()) params.set("search", query.search.trim());
  const page = AccountPageSchema.parse(await getJson("/v2/voices", params, env));

  const all = page.voices.flatMap((raw) => {
    const v = AccountVoiceSchema.safeParse(raw);
    if (!v.success) return [];
    return [
      {
        id: v.data.voice_id,
        publicOwnerId: null,
        name: v.data.name,
        description: v.data.description ?? "",
        previewUrl: v.data.preview_url,
        gender: label(v.data.labels, "gender"),
        age: label(v.data.labels, "age"),
        accent: label(v.data.labels, "accent"),
        useCase: label(v.data.labels, "use_case") ?? label(v.data.labels, "use case"),
        descriptive: label(v.data.labels, "descriptive") ?? label(v.data.labels, "description"),
        language: label(v.data.labels, "language"),
        category: v.data.category,
        inAccount: true,
      } satisfies VoiceListing,
    ];
  });

  const voices = filterListings(all, { ...query, search: undefined }); // ElevenLabs already searched
  return { voices, hasMore: false, total: voices.length };
}

/**
 * Narrows a list of voices we already hold (the account's, or the ones a person saved) by the same filters the
 * library takes. Search matches the name, the description and the tags.
 */
export function filterListings(voices: readonly VoiceListing[], query: VoiceQuery): VoiceListing[] {
  const same = (a: string | null, b: string | undefined) => !b || a?.toLowerCase() === b.toLowerCase();
  const words = (query.search ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  return voices.filter((v) => {
    if (!(same(v.gender, query.gender) && same(v.age, query.age) && same(v.accent, query.accent) && same(v.useCase, query.useCase) && same(v.language, query.language))) return false;
    const hay = [v.name, v.description, v.gender, v.age, v.accent, v.useCase, v.descriptive].filter(Boolean).join(" ").toLowerCase().replace(/_/g, " ");
    return words.every((w) => hay.includes(w));
  });
}

/** One entry point for the picker: the library or the account's own voices. */
export function findVoices(query: VoiceQuery, env: Env = {}): Promise<VoicePage> {
  return query.scope === "mine" ? listAccountVoices(query, env) : searchLibraryVoices(query, env);
}

const OWNER_ID = /^[a-f0-9]{32,128}$/i;
const VOICE_ID = /^[A-Za-z0-9]{10,64}$/;

export class VoiceUnavailableError extends Error {
  override name = "VoiceUnavailableError";
}

/**
 * Makes sure the account can speak with this voice. Voices in the account are used as they are; a Voice Library
 * voice is added to the account first (ElevenLabs only lets an account use library voices it has added).
 */
export async function ensureVoiceUsable(
  voice: { id: string; publicOwnerId?: string | null; name?: string },
  env: Env = {},
): Promise<{ added: boolean }> {
  if (!VOICE_ID.test(voice.id)) throw new VoiceUnavailableError("That voice id is not valid.");
  const apiKey = env.apiKey ?? getElevenLabsEnv().ELEVENLABS_API_KEY;
  const doFetch = env.fetchImpl ?? fetch;

  const have = await doFetch(`${API}/v1/voices/${encodeURIComponent(voice.id)}`, { headers: { "xi-api-key": apiKey }, signal: AbortSignal.timeout(15_000) });
  if (have.ok) return { added: false };
  // ElevenLabs answers 400 (voice_not_found) for a voice the account does not have.
  if (![400, 404].includes(have.status)) throw new ElevenLabsError(`ElevenLabs ${have.status}`, have.status);

  if (!voice.publicOwnerId || !OWNER_ID.test(voice.publicOwnerId)) {
    throw new VoiceUnavailableError("That voice is not in the account and cannot be added. Pick another voice.");
  }
  const res = await doFetch(`${API}/v1/voices/add/${encodeURIComponent(voice.publicOwnerId)}/${encodeURIComponent(voice.id)}`, {
    method: "POST",
    headers: { "xi-api-key": apiKey, "content-type": "application/json" },
    body: JSON.stringify({ new_name: (voice.name ?? "Library voice").slice(0, 100) }),
    signal: AbortSignal.timeout(30_000),
  });
  if (res.ok) return { added: true };
  const detail = (await res.text().catch(() => "")).slice(0, 300);
  if (/voice_limit|limit_reached|slot/i.test(detail)) {
    throw new VoiceUnavailableError("The ElevenLabs account has no free voice slots left. Remove a voice there, or pick one of the default voices.");
  }
  throw new ElevenLabsError(`ElevenLabs ${res.status}: ${detail}`, res.status);
}
