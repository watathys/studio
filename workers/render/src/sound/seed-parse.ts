import { SfxLicenseSchema, type SfxLicense } from "@lore/shared";

/**
 * How a folder of sound files turns into library rows.
 *
 * SFX: every audio file is one sound. Its id is the file name; its tags are the folder names and the words in the
 * file name (`door/shop-door-chime.wav` -> tags door, shop, chime). License and source come from a `manifest.json`
 * in the folder, or from the --license / --source flags.
 *
 * Music: name files `<mood>_<bpm>[_loop].<ext>`, for example `warm_92_loop.wav` or `hopeful-bright_104_loop.mp3`.
 * `loop` in the name marks a bed whose length is a whole number of bars (it repeats with no seam).
 *
 * manifest.json (optional, in the folder) overrides any of it:
 * { "defaults": { "license": "cc0", "source": "pack name or URL", "tags": ["pack"] },
 *   "files": { "door/shop-door-chime.wav": { "name": "Shop door chime", "tags": ["bell"] },
 *              "warm_92_loop.wav": { "mood": "warm", "bpm": 92, "loopable": true } } }
 */
export type Manifest = {
  defaults?: { license?: string; source?: string; tags?: string[] };
  files?: Record<string, { name?: string; tags?: string[]; license?: string; source?: string; mood?: string; bpm?: number; loopable?: boolean }>;
};

export type SeedDefaults = { license?: string; source?: string };

export const AUDIO_FILE = /\.(wav|mp3|flac|ogg|m4a|aiff?)$/i;

export const CONTENT_TYPES: Record<string, string> = {
  wav: "audio/wav",
  mp3: "audio/mpeg",
  flac: "audio/flac",
  ogg: "audio/ogg",
  m4a: "audio/mp4",
  aif: "audio/aiff",
  aiff: "audio/aiff",
};

export const extOf = (file: string) => file.split(".").pop()!.toLowerCase();
const stemOf = (rel: string) => (rel.split("/").pop() ?? rel).replace(/\.[^.]+$/, "");

/** A catalog id: lowercase letters, digits, - and _, starting with a letter. */
export function slugify(text: string, prefix = "sfx"): string {
  const slug = text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
  if (!slug) throw new Error(`cannot make an id from "${text}"`);
  return /^[a-z]/.test(slug) ? slug : `${prefix}-${slug}`;
}

const words = (text: string) =>
  text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2 && !/^\d+$/.test(w));

export type SfxSeed = { id: string; name: string; tags: string[]; license: SfxLicense; source: string };

export function sfxFromFile(rel: string, manifest: Manifest, defaults: SeedDefaults): SfxSeed {
  const entry = manifest.files?.[rel] ?? {};
  const stem = stemOf(rel);
  const folders = rel.split("/").slice(0, -1);
  const tags = [...new Set([...folders.flatMap(words), ...words(stem), ...(manifest.defaults?.tags ?? []), ...(entry.tags ?? [])].map((t) => t.toLowerCase()))];

  const license = entry.license ?? manifest.defaults?.license ?? defaults.license;
  const source = entry.source ?? manifest.defaults?.source ?? defaults.source;
  if (!license) throw new Error(`${rel}: say where the license comes from (--license cc0|licensed, or "defaults.license" in manifest.json)`);
  if (!source) throw new Error(`${rel}: say where it came from (--source "pack or URL", or "defaults.source" in manifest.json)`);
  const parsed = SfxLicenseSchema.safeParse(license);
  if (!parsed.success || parsed.data === "generated") throw new Error(`${rel}: license must be cc0 or licensed (got "${license}")`);

  return { id: slugify(stem, "sfx"), name: entry.name ?? stem.replace(/[-_]+/g, " "), tags, license: parsed.data, source };
}

export type MusicSeed = { id: string; mood: string; bpm: number; loopable: boolean };

export function musicFromFile(rel: string, manifest: Manifest): MusicSeed {
  const entry = manifest.files?.[rel] ?? {};
  const stem = stemOf(rel);
  const parts = stem.toLowerCase().split("_");
  const bpmPart = parts.find((p, i) => i > 0 && /^\d{2,3}$/.test(p));

  const mood = (entry.mood ?? parts[0] ?? "").replace(/-/g, " ").trim();
  const bpm = entry.bpm ?? (bpmPart ? Number(bpmPart) : undefined);
  const loopable = entry.loopable ?? parts.includes("loop");
  if (!mood || bpm === undefined || !Number.isInteger(bpm) || bpm < 40 || bpm > 240) {
    throw new Error(`${rel}: name music files <mood>_<bpm>[_loop].wav (for example warm_92_loop.wav), or add it to manifest.json`);
  }
  return { id: slugify(stem, "track"), mood, bpm, loopable };
}
