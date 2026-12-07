import { describe, expect, it, vi } from "vitest";
import { VOICES } from "../../voices";
import { ElevenLabsError, getVoiceInfo, synthesizeWithTimestamps, VOICE_SETTINGS } from "../clients/elevenlabs";
import { alignmentToWords, AlignmentMismatchError, mapToApprovedWords, type CharAlignment } from "../voice/alignment";
import { formatForTTS } from "../voice/format-for-tts";
import { recommendVoice } from "../voice/recommend";
import { synthesizeScript } from "../voice/synthesize";

/** Fake character alignment: every character takes 50 ms, tags included. */
function alignmentOf(text: string, step = 0.05): CharAlignment {
  const characters = [...text];
  return {
    characters,
    character_start_times_seconds: characters.map((_, i) => i * step),
    character_end_times_seconds: characters.map((_, i) => (i + 1) * step),
  };
}

describe("alignmentToWords", () => {
  it("builds word timings and drops audio tags", () => {
    const words = alignmentToWords(alignmentOf("[curious] Why now?"));
    expect(words.map((w) => w.w)).toEqual(["Why", "now?"]);
    expect(words[0]!.s).toBeCloseTo(0.5, 5); // after "[curious] "
    expect(words[0]!.e).toBeCloseTo(0.65, 5);
    expect(words[1]!.s).toBeCloseTo(0.7, 5);
  });

  it("gives a zero-length word a tiny length", () => {
    const a = alignmentOf("Hi there");
    a.character_end_times_seconds[0] = a.character_start_times_seconds[0]!;
    a.character_end_times_seconds[1] = a.character_start_times_seconds[1]!;
    const [first] = alignmentToWords({ ...a, characters: ["H", "i"].concat(a.characters.slice(2)) });
    expect(first!.e).toBeGreaterThan(first!.s);
  });

  it("rejects arrays of different lengths", () => {
    expect(() => alignmentToWords({ characters: ["a"], character_start_times_seconds: [], character_end_times_seconds: [] })).toThrow();
  });
});

describe("mapToApprovedWords", () => {
  const tts = formatForTTS([{ line: "It sold $8M in 2006." }], []);

  it("gives captions the plain approved words with the span of their spoken words", () => {
    const spoken = alignmentToWords(alignmentOf(tts.body.text));
    const words = mapToApprovedWords(tts.body, spoken);
    expect(words.map((w) => w.w)).toEqual(["It", "sold", "$8M", "in", "2006."]);
    const money = words[2]!;
    const spokenMoney = spoken.slice(2, 5); // "eight million dollars"
    expect(money.s).toBe(spokenMoney[0]!.s);
    expect(money.e).toBe(spokenMoney[2]!.e);
  });

  it("throws when the model's words do not line up", () => {
    const spoken = alignmentToWords(alignmentOf(tts.body.text)).slice(1);
    expect(() => mapToApprovedWords(tts.body, spoken)).toThrow(AlignmentMismatchError);
  });
});

describe("recommendVoice", () => {
  it("picks the house voice for each format and gives 3 different alternates", () => {
    const story = recommendVoice({ format: "story", styleSlug: "lantern-pro" });
    expect(story.pick.name).toBe("Odom");
    expect(story.alternates).toHaveLength(3);
    expect(new Set([story.pick, ...story.alternates].map((v) => v.id)).size).toBe(4);

    expect(recommendVoice({ format: "howto", styleSlug: "lantern-pro" }).pick.name).toBe("Michael Dan");
    expect(recommendVoice({ format: "explainer", styleSlug: "ink-and-neon" }).pick.name).not.toBe("Michael Dan");
  });

  it("follows the tone when given", () => {
    expect(recommendVoice({ format: "story", styleSlug: "x", tone: "calm" }).pick.name).toBe("Sarah");
  });

  it("is deterministic", () => {
    const input = { format: "brand", styleSlug: "warm-claymation", idea: "a funny rivalry" } as const;
    expect(recommendVoice(input)).toEqual(recommendVoice(input));
  });
});

describe("voices", () => {
  it("is a curated list of 8 unique voices with the fields the picker needs", () => {
    expect(VOICES).toHaveLength(8);
    expect(new Set(VOICES.map((v) => v.id)).size).toBe(8);
    expect(VOICES.every((v) => v.name && v.vibe && v.best_for.length > 0)).toBe(true);
  });
});

const ok = (alignment: CharAlignment) =>
  new Response(JSON.stringify({ audio_base64: Buffer.from("mp3").toString("base64"), alignment }), { status: 200 });

describe("synthesizeWithTimestamps", () => {
  const base = { voiceId: "voice123456", text: "[curious] Hi.", apiKey: "sk-secret", retryDelayMs: 0 };

  it("sends the same settings (speed 1.07) and returns audio plus alignment", async () => {
    const fetchImpl = vi.fn(async () => ok(alignmentOf("Hi."))) as unknown as typeof fetch;
    const res = await synthesizeWithTimestamps({ ...base, fetchImpl });
    expect(Buffer.from(res.audio).toString()).toBe("mp3");
    expect(res.modelId).toBe("eleven_v4");

    const [url, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/text-to-speech/voice123456/with-timestamps");
    expect((init.headers as Record<string, string>)["xi-api-key"]).toBe("sk-secret");
    const body = JSON.parse(init.body as string);
    expect(body.voice_settings).toEqual(VOICE_SETTINGS);
    expect(body.voice_settings.speed).toBe(1.07);
    expect(body.text).toBe("[curious] Hi.");
  });

  it("falls back to the next model when one is not available", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response("model_not_found", { status: 400 }))
      .mockResolvedValueOnce(ok(alignmentOf("Hi."))) as unknown as typeof fetch;
    const res = await synthesizeWithTimestamps({ ...base, fetchImpl });
    expect(res.modelId).toBe("eleven_v3");
  });

  it("retries rate limits, then succeeds", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response("slow down", { status: 429 }))
      .mockResolvedValueOnce(ok(alignmentOf("Hi."))) as unknown as typeof fetch;
    await expect(synthesizeWithTimestamps({ ...base, fetchImpl })).resolves.toBeDefined();
  });

  it("throws other errors without leaking the key", async () => {
    const fetchImpl = vi.fn(async () => new Response("bad voice", { status: 404 })) as unknown as typeof fetch;
    const err = await synthesizeWithTimestamps({ ...base, fetchImpl }).catch((e) => e);
    expect(err).toBeInstanceOf(ElevenLabsError);
    expect(String(err.message)).not.toContain("sk-secret");
  });
});

describe("synthesizeScript", () => {
  it("speaks body and hooks separately with the same voice and maps timings to approved words", async () => {
    const tts = formatForTTS(
      [{ line: "It sold $8M." }],
      [{ letter: "A", formula: "x", spoken: "Why now?", on_screen: "Now", score: 3 }],
    );
    const calls: { voiceId: string; text: string }[] = [];
    const parts = await synthesizeScript(tts, "voice123456", {
      synthesize: async ({ voiceId, text }) => {
        calls.push({ voiceId, text });
        return { audio: new Uint8Array([1]), alignment: alignmentOf(text), modelId: "eleven_v4" };
      },
    });
    expect(calls.map((c) => c.voiceId)).toEqual(["voice123456", "voice123456"]);
    expect(parts.map((p) => p.part)).toEqual(["body", "hook_A"]);
    expect(parts[0]!.words.map((w) => w.w)).toEqual(["It", "sold", "$8M."]);
  });
});

describe("getVoiceInfo", () => {
  it("returns preview urls and flags unknown voices", async () => {
    const fetchImpl = vi.fn(async (url: string) =>
      url.endsWith("/known-voice-id")
        ? new Response(JSON.stringify({ preview_url: "https://x/p.mp3" }), { status: 200 })
        : new Response("nope", { status: 404 }),
    ) as unknown as typeof fetch;
    const info = await getVoiceInfo(["known-voice-id", "missing-voice-id"], { apiKey: "k", fetchImpl });
    expect(info["known-voice-id"]).toEqual({ ok: true, preview_url: "https://x/p.mp3" });
    expect(info["missing-voice-id"]).toEqual({ ok: false, preview_url: null });
  });
});
