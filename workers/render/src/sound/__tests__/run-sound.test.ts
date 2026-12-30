import { describe, expect, it } from "vitest";
import { HOOK_LETTERS, hookPart, type HookLetter, type MusicTrack, type SfxAsset, type ShotList, type WhatChanged } from "@lore/shared";
import { validShotList, withHookCount } from "@lore/shared/fixtures";
import { decodeToMono48k, encodeWav16 } from "../../voice/audio/ffmpeg";
import { runMix, runSoundJob } from "../run-sound";
import type { SoundLibrary, SoundProjectStore } from "../store";

const SR = 48_000;

const speech = (words: { s: number; e: number }[], seconds: number) => {
  const x = new Float32Array(Math.round(seconds * SR));
  for (const w of words) for (let i = Math.round(w.s * SR); i < Math.min(x.length, Math.round(w.e * SR)); i++) x[i] = 0.15 * Math.sin((2 * Math.PI * 200 * i) / SR);
  return x;
};
const wav = (x: Float32Array) => new Uint8Array(encodeWav16(x, SR));

function fixture() {
  const list = validShotList();
  const wavs = {
    body: wav(speech(list.captions.filter((c) => !c.part), 12)),
    hook: Object.fromEntries(HOOK_LETTERS.map((l) => [l, wav(speech(list.captions.filter((c) => c.part === hookPart(l)), 3))])) as Record<HookLetter, Uint8Array>,
  };
  const sfx: SfxAsset[] = [
    { id: "whoosh", name: "whoosh", tags: ["whoosh"], duration: 0.4, license: "cc0", source: "t", path: "sfx/whoosh.wav" },
    { id: "stamp-thud", name: "stamp thud", tags: ["stamp"], duration: 0.3, license: "cc0", source: "t", path: "sfx/stamp-thud.wav" },
  ];
  const music: MusicTrack = { id: "warm-loop", mood: "warm", bpm: 100, loopable: true, path: "music/warm-loop.wav" };
  const files = new Map<string, Uint8Array>([
    ["sfx/whoosh.wav", wav(Float32Array.from({ length: 19200 }, (_, i) => 0.4 * Math.sin(i / 7) * Math.exp(-i / 6000)))],
    ["sfx/stamp-thud.wav", wav(Float32Array.from({ length: 14400 }, (_, i) => 0.5 * Math.sin(i / 20) * Math.exp(-i / 3000)))],
    ["music/warm-loop.wav", wav(Float32Array.from({ length: Math.round(9.6 * SR) }, (_, i) => 0.2 * Math.sin((2 * Math.PI * 330 * i) / SR)))],
  ]);

  const uploaded = new Map<string, Uint8Array>();
  const saved: { list: ShotList; note: string }[] = [];
  const library: SoundLibrary = {
    listSfx: async () => sfx,
    listMusic: async () => [music],
    download: async (p) => files.get(p)!,
    upload: async () => {},
    upsertSfx: async () => {},
    upsertMusic: async () => {},
    findGenerated: async () => null,
    saveGenerated: async () => {
      throw new Error("not expected");
    },
  };
  const project: SoundProjectStore = {
    loadInfo: async () => ({ title: "T", idea: "I", format: "story" }),
    loadShotList: async (_id, v) => ({ version: v ?? 1 + saved.length, list: saved.at(-1)?.list ?? list }),
    saveShotList: async (_id, l, note) => (saved.push({ list: l, note }), 1 + saved.length),
    loadVoice: async () => wavs,
    uploadMix: async (p, b) => void uploaded.set(p, b),
  };
  return { list, library, project, uploaded, saved };
}

describe("runMix", () => {
  it("writes mix_A..E.wav at 48 kHz, each exactly the length of its hook plus the body", async () => {
    const { list, library, project, uploaded } = fixture();
    const withSound: ShotList = { ...list, sfx: [{ id: "stamp-thud", at: 2, gainDb: -6, part: "body" }, { id: "whoosh", at: 0.5, gainDb: -6, part: "hook_C" }] };
    const p = { ...project, loadShotList: async () => ({ version: 3, list: withSound }) };

    const result = await runMix("proj", undefined, { library, project: p });

    expect(Object.values(result.paths)).toEqual(HOOK_LETTERS.map((l) => `proj/mix/v3/mix_${l}.wav`));
    expect([...uploaded.keys()].sort()).toEqual(Object.values(result.paths).sort());
    for (const l of HOOK_LETTERS) {
      const bytes = uploaded.get(result.paths[l]!)!;
      const header = Buffer.from(bytes);
      expect(header.toString("ascii", 0, 4)).toBe("RIFF");
      expect(header.readUInt16LE(22)).toBe(2);
      expect(header.readUInt32LE(24)).toBe(48_000);
      const samples = await decodeToMono48k(bytes);
      expect(samples.length).toBe((90 + 360) * 1600);
      expect(result.stats[l]!.frames).toBe(450);
    }
    expect(result.stats.C!.sfxPlaced).toBe(2);
    expect(result.stats.A!.sfxPlaced).toBe(1);
  });

  it("mixes only the hooks the video has", async () => {
    const { list, library, project, uploaded } = fixture();
    const three = withHookCount(list, 3);
    const p = { ...project, loadShotList: async () => ({ version: 3, list: three }) };

    const result = await runMix("proj", undefined, { library, project: p });

    expect(Object.keys(result.paths)).toEqual(["A", "B", "C"]);
    expect([...uploaded.keys()].sort()).toEqual(["proj/mix/v3/mix_A.wav", "proj/mix/v3/mix_B.wav", "proj/mix/v3/mix_C.wav"]);
  });

  it("stops with a plain message when the voice changed after the plan", async () => {
    const { library, project } = fixture();
    const p = { ...project, loadVoice: async () => Promise.reject(new Error("The voice has changed since this shot list was planned")) };
    await expect(runMix("proj", 1, { library, project: p })).rejects.toThrow(/voice has changed/);
  });

  it("names a music track that is missing from the library", async () => {
    const { list, library, project } = fixture();
    const p = { ...project, loadShotList: async () => ({ version: 1, list: { ...list, music: { trackId: "ghost", gainDb: -14 } } }) };
    await expect(runMix("proj", 1, { library, project: p })).rejects.toThrow(/"ghost"/);
  });
});

describe("runSoundJob", () => {
  const changes: WhatChanged = { from_version: 1, summary: "Night.", items: [], skipped: [], render: { shots: 9, redrawn: 1, reused: 8, shot_ids: [] } };

  it("keeps the sound the user already heard when only the pictures changed", async () => {
    const { list, library, project, saved, uploaded } = fixture();
    const result = await runSoundJob("proj", { library, project: { ...project, loadShotList: async () => ({ version: 4, list, changes }) }, plan: async () => expect.unreachable() });
    expect(result).toMatchObject({ planned: null, shotListVersion: 4 });
    expect(saved).toEqual([]);
    expect(uploaded.size).toBe(HOOK_LETTERS.length);
  });

  it("chooses again when the user asked for other music, once", async () => {
    const { list, library, project } = fixture();
    const asked: (string | undefined)[] = [];
    const kept: (WhatChanged | null)[] = [];
    const store: SoundProjectStore = {
      ...project,
      loadShotList: async () => ({ version: 4, list, changes: { ...changes, sound_request: "Calmer music" } }),
      saveShotList: async (_id, _l, _note, c) => (kept.push(c), 5),
    };
    const plan = async (l: ShotList, p: { request?: string }) => (asked.push(p.request), { list: l, generated: [], skipped: [], note: "Sound." });
    await runSoundJob("proj", { library, project: store, plan });
    expect(asked).toEqual(["Calmer music"]);
    expect(kept).toEqual([changes]);
  });

  it("plans the sound, saves it as the next shot list version, then mixes that version", async () => {
    const { library, project, saved, uploaded } = fixture();
    const result = await runSoundJob("proj", {
      library,
      project,
      plan: async (list, info) => {
        expect(info.sfx.map((s) => s.id)).toEqual(["whoosh", "stamp-thud"]);
        expect(info.format).toBe("story");
        return {
          list: { ...list, music: { trackId: "warm-loop", gainDb: -14 }, sfx: [{ id: "whoosh", at: 0.5, gainDb: -6, part: "body" }] },
          generated: [],
          skipped: [],
          note: "Sound: music \"warm-loop\", 1 effects.",
        };
      },
    });
    expect(saved).toHaveLength(1);
    expect(saved[0]!.note).toContain("Sound:");
    expect(result.shotListVersion).toBe(2);
    expect(result.mix.version).toBe(2);
    expect(uploaded.size).toBe(5);
    expect([...uploaded.keys()][0]).toBe("proj/mix/v2/mix_A.wav");
  });
});
