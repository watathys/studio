import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MusicUnavailableError } from "@lore/ai";
import type { MusicTrack, SfxAsset } from "@lore/shared";
import { encodeWav16 } from "../../voice/audio/ffmpeg";
import { addAiMusic, parseArgs, seedMusic, seedSfx } from "../seed";
import { musicFromFile, sfxFromFile, slugify } from "../seed-parse";
import type { SoundLibrary } from "../store";

const tone = (seconds: number) => encodeWav16(Float32Array.from({ length: Math.round(seconds * 48_000) }, (_, i) => 0.3 * Math.sin((2 * Math.PI * 440 * i) / 48_000)));

function memoryLibrary() {
  const files = new Map<string, Uint8Array>();
  const sfx = new Map<string, SfxAsset>();
  const music = new Map<string, MusicTrack>();
  const library: SoundLibrary = {
    listSfx: async () => [...sfx.values()],
    listMusic: async () => [...music.values()],
    download: async (p) => files.get(p)!,
    upload: async (p, b) => void files.set(p, b),
    upsertSfx: async (r) => void sfx.set(r.id, r),
    upsertMusic: async (r) => void music.set(r.id, r),
    findGenerated: async (n) => [...sfx.values()].find((r) => r.license === "generated" && r.name === n) ?? null,
    saveGenerated: async () => {
      throw new Error("not used");
    },
  };
  return { library, files, sfx, music };
}

describe("seed-parse", () => {
  it("makes catalog ids", () => {
    expect(slugify("Door Chime (Shop) 02")).toBe("door-chime-shop-02");
    expect(slugify("01 thud")).toBe("sfx-01-thud");
    expect(() => slugify("***")).toThrow();
  });

  it("tags an effect from its folders and file name, and needs a license and a source", () => {
    const s = sfxFromFile("door/Shop_Door-Chime_02.wav", {}, { license: "cc0", source: "freesound pack 123" });
    expect(s).toMatchObject({ id: "shop-door-chime-02", license: "cc0", source: "freesound pack 123" });
    expect(s.tags).toEqual(["door", "shop", "chime"]);
    expect(() => sfxFromFile("a.wav", {}, { source: "x" })).toThrow(/license/);
    expect(() => sfxFromFile("a.wav", {}, { license: "cc0" })).toThrow(/came from/);
    expect(() => sfxFromFile("a.wav", {}, { license: "generated", source: "x" })).toThrow(/cc0 or licensed/);
    expect(() => sfxFromFile("a.wav", {}, { license: "stolen", source: "x" })).toThrow(/cc0 or licensed/);
  });

  it("lets a manifest set the details per file and for the whole folder", () => {
    const manifest = { defaults: { license: "licensed", source: "Pack A", tags: ["pack-a"] }, files: { "x.wav": { name: "Nice thud", tags: ["impact"], license: "cc0" } } };
    expect(sfxFromFile("x.wav", manifest, {})).toMatchObject({ name: "Nice thud", license: "cc0", source: "Pack A", tags: ["pack-a", "impact"] });
  });

  it("reads mood, bpm and loop from a music file name", () => {
    expect(musicFromFile("warm_92_loop.wav", {})).toEqual({ id: "warm-92-loop", mood: "warm", bpm: 92, loopable: true });
    expect(musicFromFile("hopeful-bright_104.mp3", {})).toMatchObject({ mood: "hopeful bright", bpm: 104, loopable: false });
    expect(musicFromFile("whatever.wav", { files: { "whatever.wav": { mood: "tense", bpm: 120, loopable: true } } })).toMatchObject({ mood: "tense", bpm: 120, loopable: true });
    expect(() => musicFromFile("whatever.wav", {})).toThrow(/<mood>_<bpm>/);
  });

  it("parses flags", () => {
    expect(parseArgs(["sfx", "./x", "--license", "cc0", "--source", "A B"])).toEqual({ args: ["sfx", "./x"], flags: { license: "cc0", source: "A B" } });
  });
});

describe("seeding", () => {
  it("imports a folder of effects with their duration, tags, license and files", async () => {
    const dir = await mkdtemp(join(tmpdir(), "sfx-"));
    await mkdir(join(dir, "door"));
    await writeFile(join(dir, "door", "shop-door-chime.wav"), tone(1.25));
    await writeFile(join(dir, "stamp-thud.wav"), tone(0.4));
    await writeFile(join(dir, "notes.txt"), "not audio");
    const { library, files, sfx } = memoryLibrary();

    await seedSfx(library, dir, { license: "cc0", source: "test pack" });

    expect([...sfx.keys()].sort()).toEqual(["shop-door-chime", "stamp-thud"]);
    expect(sfx.get("shop-door-chime")).toMatchObject({ duration: 1.25, license: "cc0", source: "test pack", path: "sfx/shop-door-chime.wav", tags: ["door", "shop", "chime"] });
    expect(files.has("sfx/stamp-thud.wav")).toBe(true);
  });

  it("refuses two files that would get the same id", async () => {
    const dir = await mkdtemp(join(tmpdir(), "sfx-"));
    await mkdir(join(dir, "a"));
    await mkdir(join(dir, "b"));
    await writeFile(join(dir, "a", "thud.wav"), tone(0.2));
    await writeFile(join(dir, "b", "Thud.wav"), tone(0.2));
    await expect(seedSfx(memoryLibrary().library, dir, { license: "cc0", source: "x" })).rejects.toThrow(/both be called/);
  });

  it("imports music beds named mood_bpm_loop", async () => {
    const dir = await mkdtemp(join(tmpdir(), "music-"));
    await writeFile(join(dir, "warm_92_loop.wav"), tone(2));
    const { library, music, files } = memoryLibrary();
    await seedMusic(library, dir);
    expect(music.get("warm-92-loop")).toEqual({ id: "warm-92-loop", mood: "warm", bpm: 92, loopable: true, path: "music/warm-92-loop.wav" });
    expect(files.has("music/warm-92-loop.wav")).toBe(true);
  });

  it("rejects a file that is not audio before saving anything", async () => {
    const dir = await mkdtemp(join(tmpdir(), "music-"));
    await writeFile(join(dir, "warm_92_loop.wav"), "this is text");
    const { library, music } = memoryLibrary();
    await expect(seedMusic(library, dir)).rejects.toThrow();
    expect(music.size).toBe(0);
  });
});

describe("AI music", () => {
  it("adds a generated bed, not marked loopable", async () => {
    const { library, music, files } = memoryLibrary();
    const row = await addAiMusic(library, { mood: "Warm", bpm: 92, prompt: "soft piano", seconds: 30, synthesize: async () => new Uint8Array([1, 2]) });
    expect(row).toMatchObject({ mood: "warm", bpm: 92, loopable: false });
    expect(row.id).toMatch(/^ai-warm-92-[0-9a-f]{6}$/);
    expect(music.has(row.id)).toBe(true);
    expect(files.has(row.path)).toBe(true);
  });
  it("saves nothing when the plan has no music API", async () => {
    const { library, music, files } = memoryLibrary();
    await expect(
      addAiMusic(library, { mood: "warm", bpm: 92, prompt: "x", seconds: 30, synthesize: async () => Promise.reject(new MusicUnavailableError("not on this plan")) }),
    ).rejects.toBeInstanceOf(MusicUnavailableError);
    expect(music.size + files.size).toBe(0);
  });
});
