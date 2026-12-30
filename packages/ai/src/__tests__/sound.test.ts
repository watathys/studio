import { describe, expect, it } from "vitest";
import { ShotListSchema, type CaptionWord, type MusicTrack, type SfxAsset, type ShotList } from "@lore/shared";
import { validShotList } from "@lore/shared/fixtures";
import { generateSfx, generatedId, normalizeDescription, type SfxCache } from "../sound/generate-sfx";
import { checkSound, planSound, soundPrompt, type SoundProject } from "../sound/plan-sound";
import { punchLineWindows } from "../sound/punch-lines";
import { generateMusic, generateSoundEffect, MusicUnavailableError } from "../clients/elevenlabs-sound";
import { ElevenLabsError } from "../clients/elevenlabs";
import { fakeClient } from "./fake-client";

const word = (w: string, s: number, e: number, part?: CaptionWord["part"]): CaptionWord => ({ w, s, e, ...(part ? { part } : {}) });

/** The fixture list, with a real body: a long sentence, then the short punch line "Denied." */
function storyList(): ShotList {
  const list = validShotList();
  const body = [
    ...["The", "clerk", "checked", "the", "form", "for", "ages."].map((w, i) => word(w, i * 0.5, i * 0.5 + 0.4)),
    word("Denied.", 4, 4.6),
    ...["Then", "she", "stamped", "it", "again."].map((w, i) => word(w, 6 + i * 0.4, 6 + i * 0.4 + 0.3)),
  ];
  return { ...list, captions: [...list.captions.filter((c) => c.part), ...body] };
}

const sfx = (id: string, tags: string[], name = id): SfxAsset => ({ id, name, tags, duration: 1, license: "cc0", source: "test", path: `sfx/${id}.wav` });
const track = (id: string, loopable = true): MusicTrack => ({ id, mood: "warm", bpm: 92, loopable, path: `music/${id}.wav` });

const project = (over: Partial<SoundProject> = {}): SoundProject => ({
  title: "The clerk",
  format: "story",
  idea: "A clerk who stamps everything DENIED",
  sfx: [sfx("door-chime", ["door", "chime"]), sfx("stamp-thud", ["stamp", "thud"]), sfx("rimshot", ["rimshot", "sting"]), sfx("soft-chord", ["chord", "soft"])],
  music: [track("warm-loop"), track("tense-bed", false)],
  ...over,
});

describe("punchLineWindows", () => {
  it("finds a short sentence after a long one, and the last sentence of the body", () => {
    const w = punchLineWindows(storyList().captions);
    expect(w.map((x) => x.text)).toEqual(["Denied.", "Then she stamped it again."]);
    expect(w[0]).toMatchObject({ part: "body", start: 4 });
    expect(w[0]!.end).toBeGreaterThan(4.6);
  });
  it("finds nothing in unpunctuated hook lines", () => {
    expect(punchLineWindows(validShotList().captions.filter((c) => c.part))).toEqual([]);
  });
});

describe("planSound", () => {
  const good = {
    music: { trackId: "warm-loop" },
    sfx: [
      { shotId: "b1", at: 0.2, id: "door-chime", why: "door opens" },
      { shotId: "b5", at: 4.2, id: "stamp-thud", why: "stamp lands on DENIED" },
    ],
  };

  it("replaces music and sfx, keeps everything else, and the result is a valid ShotList", async () => {
    const list = storyList();
    const { client, calls } = fakeClient([{ input: good }]);
    const r = await planSound(list, project(), { client });
    expect(ShotListSchema.safeParse(r.list).success).toBe(true);
    expect(r.list.music).toEqual({ trackId: "warm-loop", gainDb: -14 });
    expect(r.list.sfx).toEqual([
      { id: "door-chime", at: 0.2, gainDb: -6, part: "body" },
      { id: "stamp-thud", at: 4.2, gainDb: -6, part: "body" },
    ]);
    expect(r.list.shots).toEqual(list.shots);
    expect(r.list.captions).toEqual(list.captions);
    expect(calls).toHaveLength(1);
    // The prompt carries the punch lines and the shots.
    const prompt = JSON.stringify(calls[0]!.messages);
    expect(prompt).toContain("Denied.");
    expect(prompt).toContain("b5 body");
  });

  it("allows a real on-screen sound on a punch line", async () => {
    const { client } = fakeClient([{ input: good }]);
    await expect(planSound(storyList(), project(), { client })).resolves.toBeDefined();
  });

  it("rejects a sting on a punch line, then accepts the fix", async () => {
    const bad = { ...good, sfx: [{ shotId: "b5", at: 4.3, id: "rimshot", why: "joke" }] };
    const { client, calls } = fakeClient([{ input: bad }, { input: good }]);
    const r = await planSound(storyList(), project(), { client });
    expect(calls).toHaveLength(2);
    expect(JSON.stringify(calls[1]!.messages)).toMatch(/sting on the punch line/);
    expect(r.list.sfx.map((s) => s.id)).not.toContain("rimshot");
  });

  it("allows one soft chord on a punch line, at a softer level", async () => {
    const input = { ...good, sfx: [{ shotId: "b5", at: 4.3, id: "soft-chord", why: "soft landing" }] };
    const { client } = fakeClient([{ input }]);
    const r = await planSound(storyList(), project(), { client });
    expect(r.list.sfx).toEqual([{ id: "soft-chord", at: 4.3, gainDb: -9, part: "body" }]);
  });

  it("only takes loopable music for a story", async () => {
    const input = { ...good, music: { trackId: "tense-bed" } };
    const { client, calls } = fakeClient([{ input }, { input: good }]);
    await planSound(storyList(), project(), { client });
    expect(JSON.stringify(calls[1]!.messages)).toMatch(/not loopable/);
  });

  it("keeps the music level inside 13-15 LU under the voice", async () => {
    const { client } = fakeClient([{ input: { ...good, music: { trackId: "warm-loop", gainDb: -20 } } }, { input: { ...good, music: { trackId: "warm-loop", gainDb: -15 } } }]);
    const r = await planSound(storyList(), project(), { client });
    expect(r.list.music.gainDb).toBe(-15);
  });

  it("makes a sound the library lacks and uses it by id; drops an effect that cannot be made", async () => {
    const input = {
      ...good,
      sfx: [
        { shotId: "b1", at: 0.2, generate: "brass bell on a shop door", why: "door" },
        { shotId: "b3", at: 2.2, generate: "a sound that fails", why: "x" },
      ],
    };
    const { client } = fakeClient([{ input }]);
    const made = sfx("gen-brass-bell-1", ["generated"]);
    const r = await planSound(storyList(), project(), {
      client,
      generateSfx: async (d) => {
        if (d.includes("fails")) throw new Error("boom");
        return made;
      },
    });
    expect(r.list.sfx).toEqual([{ id: "gen-brass-bell-1", at: 0.2, gainDb: -6, part: "body" }]);
    expect(r.generated).toEqual([made]);
    expect(r.skipped[0]).toContain("boom");
  });

  it("refuses to plan without music in the library", async () => {
    await expect(planSound(storyList(), project({ music: [] }), { client: fakeClient([]).client })).rejects.toThrow(/no music tracks/);
  });
});

describe("checkSound", () => {
  const list = storyList();
  const windows = punchLineWindows(list.captions);
  const run = (sfxEntries: unknown[], canGenerate = false) =>
    checkSound({ music: { trackId: "warm-loop" }, sfx: sfxEntries as never }, project(), list, windows, canGenerate);

  it("catches unknown ids, unknown shots, times outside the shot and generate without a generator", () => {
    expect(run([{ shotId: "b1", at: 0.1, id: "nope", why: "x" }]).join()).toMatch(/not in the library/);
    expect(run([{ shotId: "zz", at: 0.1, id: "door-chime", why: "x" }]).join()).toMatch(/no shot called/);
    expect(run([{ shotId: "b1", at: 5, id: "door-chime", why: "x" }]).join()).toMatch(/inside the shot/);
    expect(run([{ shotId: "b1", at: 0.1, generate: "a bell", why: "x" }]).join()).toMatch(/cannot be made/);
    expect(run([{ shotId: "b1", at: 0.1, generate: "a bell", why: "x" }], true)).toEqual([]);
  });
  it("catches a generated sting description on a punch line", () => {
    expect(run([{ shotId: "b5", at: 4.2, generate: "comedy rimshot ba-dum-tss", why: "x" }], true).join()).toMatch(/sting/);
  });
  it("catches the same sound twice at the same moment", () => {
    const e = { shotId: "b1", at: 0.2, id: "door-chime", why: "x" };
    expect(run([e, { ...e, at: 0.25 }]).join()).toMatch(/twice/);
  });
});

describe("sound follows the pace of the style", () => {
  const seven = Array.from({ length: 7 }, (_, i) => ({ shotId: "b1", at: 0.1 + i * 0.01, id: i % 2 ? "door-chime" : "stamp-thud", why: "x" }));
  const problems = (style: string) => checkSound({ music: { trackId: "warm-loop" }, sfx: seven as never }, project(), { ...storyList(), style }, [], false).join();

  it("allows a calm video far fewer effects", () => {
    expect(problems("existential")).toMatch(/body has 7 effects; at most 6/);
    expect(problems("mid-century")).not.toMatch(/at most/);
  });
  it("tells the planner so", () => {
    expect(soundPrompt(project(), { ...storyList(), style: "existential" }, [])).toMatch(/peaceful video. At most 6 effects/);
    expect(soundPrompt(project(), { ...storyList(), style: "mid-century" }, [])).not.toMatch(/peaceful/);
  });
});

describe("generateSfx", () => {
  function memoryCache() {
    const rows: SfxAsset[] = [];
    const saved: Uint8Array[] = [];
    const cache: SfxCache = {
      async findGenerated(name) {
        return rows.find((r) => r.name === name) ?? null;
      },
      async saveGenerated(a, mp3) {
        saved.push(mp3);
        const row: SfxAsset = { ...a, duration: 1.5, license: "generated", path: `sfx/${a.id}.mp3` };
        rows.push(row);
        return row;
      },
    };
    return { cache, rows, saved };
  }

  it("makes a sound once and serves the same description from the cache after that", async () => {
    const { cache, rows } = memoryCache();
    let calls = 0;
    const synthesize = async () => (calls++, new Uint8Array([1, 2, 3]));
    const a = await generateSfx("  Heavy Stamp   THUD ", { cache, synthesize });
    const b = await generateSfx("heavy stamp thud", { cache, synthesize });
    expect(calls).toBe(1);
    expect(b).toBe(a);
    expect(rows).toHaveLength(1);
    expect(a).toMatchObject({ license: "generated", name: "heavy stamp thud", source: "elevenlabs sound-generation" });
    expect(a.tags).toEqual(expect.arrayContaining(["generated", "heavy", "stamp", "thud"]));
    expect(a.id).toMatch(/^gen-heavy-stamp-thud-[0-9a-f]{8}$/);
  });
  it("gives the same id to the same description", () => {
    expect(generatedId("Door  chime")).toBe(generatedId(normalizeDescription("door chime")));
    expect(generatedId("door chime")).not.toBe(generatedId("door bell"));
  });
  it("rejects an empty description", async () => {
    await expect(generateSfx("   ", { cache: memoryCache().cache })).rejects.toThrow(/describe/);
  });
});

describe("ElevenLabs sound clients", () => {
  const ok = (bytes: number[]) => (async () => new Response(new Uint8Array(bytes), { status: 200 })) as unknown as typeof fetch;
  const status = (code: number, body: string) => (async () => new Response(body, { status: code })) as unknown as typeof fetch;

  it("asks for a sound effect with a clamped duration", async () => {
    let sent: { url: string; body: Record<string, unknown> } | undefined;
    const fetchImpl = (async (url: string, init: RequestInit) => {
      sent = { url, body: JSON.parse(init.body as string) };
      return new Response(new Uint8Array([9]), { status: 200 });
    }) as unknown as typeof fetch;
    const audio = await generateSoundEffect({ description: "door chime", durationS: 0.1, apiKey: "k", fetchImpl });
    expect(Array.from(audio)).toEqual([9]);
    expect(sent!.url).toContain("/v1/sound-generation");
    expect(sent!.body).toMatchObject({ text: "door chime", duration_seconds: 0.5 });
  });

  it("maps a plan problem on the music API to MusicUnavailableError", async () => {
    const args = { prompt: "warm", lengthMs: 10_000, apiKey: "k" };
    await expect(generateMusic({ ...args, fetchImpl: status(402, '{"detail":{"status":"payment_required"}}') })).rejects.toBeInstanceOf(MusicUnavailableError);
    await expect(generateMusic({ ...args, fetchImpl: status(403, "{}") })).rejects.toBeInstanceOf(MusicUnavailableError);
  });
  it("does not hide a used-up quota, a server error or a bad request as 'not on plan'", async () => {
    const args = { prompt: "warm", lengthMs: 10_000, apiKey: "k", retryDelayMs: 1 };
    await expect(generateMusic({ ...args, fetchImpl: status(401, '{"detail":{"status":"quota_exceeded"}}') })).rejects.toBeInstanceOf(ElevenLabsError);
    await expect(generateMusic({ ...args, fetchImpl: status(422, "{}") })).rejects.toBeInstanceOf(ElevenLabsError);
    await expect(generateMusic({ ...args, fetchImpl: ok([1]) })).resolves.toBeInstanceOf(Uint8Array);
  });
});
