import type { SynthesizedPart, TtsScript } from "@lore/ai";
import type { Hook, InsertRow, ScriptLine } from "@lore/shared";
import { describe, expect, it } from "vitest";
import { SAMPLE_RATE as SR } from "../audio/constants";
import { runVoiceJob } from "../run-voice-job";
import type { VoiceStore } from "../store";

const RUN1 = "11111111-1111-4111-8111-111111111111";
const RUN2 = "22222222-2222-4222-8222-222222222222";
const lines: ScriptLine[] = [{ line: "It sold $8M in 2006." }, { line: "Sound familiar?" }];
const hooks: Hook[] = (["A", "B", "C", "D", "E"] as const).map((letter) => ({
  letter,
  formula: "Surprising Fact",
  spoken: `Hook ${letter} line.`,
  on_screen: "Title",
  score: 3,
}));

/** A tone burst with silence around it, as the decoded "TTS" audio. */
const tone = (dur: number, amp: number) => {
  const x = new Float32Array(Math.round((0.3 + dur + 1.0) * SR));
  for (let i = 0; i < dur * SR; i++) x[Math.round(0.3 * SR) + i] = amp * Math.sin((2 * Math.PI * 220 * i) / SR);
  return x;
};

function fakeStore(over: Partial<VoiceStore> = {}) {
  const log = { uploads: [] as string[], takes: [] as InsertRow<"voice_takes">[], finished: [] as [string, string, Record<string, unknown>][], plans: [] as string[], removed: [] as string[], projectStatus: [] as string[] };
  const store: VoiceStore = {
    claimJob: async (id) => ({ id, projectId: "p1", createdAt: "2026-12-03T00:00:00Z", payload: { script_id: "s1", voice_id: "voice123456" } }),
    hasNewerVoiceJob: async () => false,
    loadApprovedScript: async () => lines,
    loadHooks: async () => hooks,
    upload: async (path) => void log.uploads.push(path),
    removeFiles: async (paths) => void log.removed.push(...paths),
    saveTakes: async (rows) => void log.takes.push(...rows),
    enqueuePlan: async (_p, runId) => (log.plans.push(runId), "plan-job-1"),
    setProjectStatus: async (_p, s) => void log.projectStatus.push(s),
    finishJob: async (id, status, result) => void log.finished.push([id, status, result]),
    ...over,
  };
  return { store, log };
}

const synthesize = async (tts: TtsScript): Promise<SynthesizedPart[]> =>
  [tts.body, ...tts.hooks].map((part) => {
    const n = part.words.length;
    return {
      part: part.part,
      text: part.text,
      audio: new Uint8Array([1]),
      modelId: "eleven_v4",
      // Words spread over the 0.3 s - 1.3 s burst.
      words: part.words.map((w, i) => ({ w: w.word, s: 0.3 + (i / n) * 1.0, e: 0.3 + ((i + 0.9) / n) * 1.0, sentence: w.sentence })),
    };
  });

const decode = async (mp3: Uint8Array) => tone(1.0, 0.2 + mp3.length * 0);

describe("runVoiceJob", () => {
  it("speaks, post-processes, stores, saves takes and enqueues plan", async () => {
    const { store, log } = fakeStore();
    const out = await runVoiceJob("job1", { store, synthesize, decode, newRunId: () => RUN1 });

    expect(out.status).toBe("done");
    expect(log.uploads.sort()).toEqual(
      ["body", "hook_A", "hook_B", "hook_C", "hook_D", "hook_E"].map((p) => `p1/${RUN1}/${p}.wav`).sort(),
    );
    expect(log.takes).toHaveLength(6);
    expect(new Set(log.takes.map((t) => t.voice_id))).toEqual(new Set(["voice123456"]));

    const body = log.takes.find((t) => t.part === "body")!;
    // Captions keep the plain approved words, first word on frame 0.
    expect(body.words!.map((w) => w.w)).toEqual(["It", "sold", "$8M", "in", "2006.", "Sound", "familiar?"]);
    expect(body.words![0]!.s).toBe(0);
    expect(body.audio_path).toBe(`p1/${RUN1}/body.wav`);

    if (out.status !== "done") throw new Error("unreachable");
    expect(out.result.fps).toBe(30);
    expect(Object.keys(out.result.hook_length).sort()).toEqual(["A", "B", "C", "D", "E"]);
    // hookLength = real end + 0.4 s, in frames, and the saved audio is exactly that long.
    const hookA = log.takes.find((t) => t.part === "hook_A")!;
    expect(Math.round(hookA.duration_s * 30)).toBe(out.result.hook_length.A);
    expect(out.result.hook_length.A).toBeGreaterThanOrEqual(Math.ceil((1.0 + 0.4) * 30) - 2);

    expect(log.plans).toEqual([RUN1]);
    expect(out.planJobId).toBe("plan-job-1");
    expect(log.projectStatus).toEqual(["planning"]);
    expect(log.finished.at(-1)![1]).toBe("succeeded");
  });

  it("skips a job that a newer voice job replaced, before paying for TTS", async () => {
    let tts = 0;
    const { store, log } = fakeStore({ hasNewerVoiceJob: async () => true });
    const out = await runVoiceJob("job1", { store, decode, synthesize: async (t) => (tts++, synthesize(t)) });
    expect(out.status).toBe("superseded");
    expect(tts).toBe(0);
    expect(log.finished[0]![1]).toBe("canceled");
    expect(log.takes).toHaveLength(0);
    expect(log.plans).toHaveLength(0);
  });

  it("drops its work if it is superseded while running", async () => {
    let calls = 0;
    const { store, log } = fakeStore({ hasNewerVoiceJob: async () => ++calls > 1 });
    const out = await runVoiceJob("job1", { store, synthesize, decode });
    expect(out.status).toBe("superseded");
    expect(log.uploads).toHaveLength(0);
    expect(log.takes).toHaveLength(0);
  });

  it("marks the job failed, removes uploaded audio and rethrows", async () => {
    const { store, log } = fakeStore({ saveTakes: async () => { throw new Error("db down"); } });
    await expect(runVoiceJob("job1", { store, synthesize, decode, newRunId: () => RUN2 })).rejects.toThrow("db down");
    expect(log.finished.at(-1)![1]).toBe("failed");
    expect(log.finished.at(-1)![2]).toEqual({ error: "db down" });
    expect(log.removed.length).toBe(6);
    expect(log.plans).toHaveLength(0);
  });

  it("voices only the hooks there are", async () => {
    const { store, log } = fakeStore({ loadHooks: async () => hooks.slice(0, 3) });
    const out = await runVoiceJob("job1", { store, synthesize, decode });
    expect(out.status).toBe("done");
    expect(log.uploads.map((u) => u.split("/").at(-1)).sort()).toEqual(["body.wav", "hook_A.wav", "hook_B.wav", "hook_C.wav"]);
  });

  it("fails before uploading or saving anything when the result cannot be valid", async () => {
    const { store, log } = fakeStore({ loadHooks: async () => [hooks[0]!, hooks[1]!, hooks[3]!] });
    await expect(runVoiceJob("job1", { store, synthesize, decode })).rejects.toThrow();
    expect(log.uploads).toHaveLength(0);
    expect(log.takes).toHaveLength(0);
    expect(log.plans).toHaveLength(0);
    expect(log.finished.at(-1)![1]).toBe("failed");
  });
});
