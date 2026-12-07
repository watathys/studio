import { createHash } from "node:crypto";
import type { SfxAsset } from "@lore/shared";
import { generateSoundEffect } from "../clients/elevenlabs-sound";

/** Where generated sounds are remembered. The Supabase version lives in workers/render. */
export interface SfxCache {
  /** A generated sound with exactly this (normalized) description, if one exists. */
  findGenerated(name: string): Promise<SfxAsset | null>;
  /** Stores the MP3 and inserts the row (license 'generated'); measures the duration. */
  saveGenerated(asset: { id: string; name: string; tags: string[]; source: string }, mp3: Uint8Array): Promise<SfxAsset>;
}

export type GenerateSfxDeps = {
  cache: SfxCache;
  /** Seconds. Leave out to let the model decide. */
  durationS?: number;
  /** For tests. */
  synthesize?: (description: string, durationS?: number) => Promise<Uint8Array>;
};

export const GENERATED_SOURCE = "elevenlabs sound-generation";

const STOP = new Set(["the", "and", "with", "from", "that", "this", "into", "for", "short", "sound", "sfx", "effect"]);

/** Same sound, same key: lowercase, single spaces. */
export const normalizeDescription = (d: string) => d.trim().toLowerCase().replace(/\s+/g, " ");

const words = (d: string) => normalizeDescription(d).split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !STOP.has(w));

/** `gen-door-chime-3fa91c2b`: readable, and stable for the same description. */
export function generatedId(description: string): string {
  const norm = normalizeDescription(description);
  const hash = createHash("sha1").update(norm).digest("hex").slice(0, 8);
  const slug = words(norm).slice(0, 4).join("-");
  return `gen-${slug ? `${slug}-` : ""}${hash}`;
}

/**
 * A sound effect for a description the library does not have. Looks in the cache first (a repeated description
 * never costs twice), otherwise asks the ElevenLabs sound-effects API and saves the result with
 * license 'generated'.
 */
export async function generateSfx(description: string, deps: GenerateSfxDeps): Promise<SfxAsset> {
  const name = normalizeDescription(description);
  if (!name) throw new Error("describe the sound you want");

  const hit = await deps.cache.findGenerated(name);
  if (hit) return hit;

  const mp3 = await (deps.synthesize ?? ((d, s) => generateSoundEffect({ description: d, ...(s !== undefined ? { durationS: s } : {}) })))(
    name,
    deps.durationS,
  );
  return deps.cache.saveGenerated({ id: generatedId(name), name, tags: ["generated", ...new Set(words(name))], source: GENERATED_SOURCE }, mp3);
}
