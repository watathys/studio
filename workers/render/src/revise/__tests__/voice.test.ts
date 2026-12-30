import { describe, expect, it } from "vitest";
import { AlignmentMismatchError, lineSpans, type LineEdit, type ReviseProject, type SynthesizedPart, type TtsScript } from "@lore/ai";
import type { Part, ShotList } from "@lore/shared";
import { reviseVoice } from "../voice";
import type { NewAudio, ReviseVoiceStore, VoiceRun } from "../voice-store";
import { makePart, SPF, speechOf } from "./audio-fixtures";

// Three body lines of three words, and one hook. The "files" are the samples themselves, by path.
const body = makePart([[0.3, 0.3, 0.3], [0.3, 0.3, 0.3], [0.3, 0.3, 0.3]]);
const project = {
  script: [{ line: "One two three." }, { line: "Four five six." }, { line: "Seven eight nine." }],
  hooks: [{ letter: "A", formula: "Question", spoken: "Is it real?", on_screen: "Real?" }],
  list: {} as ShotList,
} as unknown as ReviseProject;

function world(over: { say?: (text: string) => { samples: Float32Array; words: { w: string; s: number; e: number }[] } } = {}) {
  const sent: string[] = [];
  const saved: { audio: Map<Part, NewAudio>; edits: LineEdit[] }[] = [];
  const run: VoiceRun = {
    voiceId: "voice-1",
    takes: new Map<Part, { path: string; words: typeof body.words; frames: number }>([
      ["body", { path: "body.wav", words: body.words, frames: body.samples.length / SPF }],
      ["hook_A", { path: "hook.wav", words: [], frames: 30 }],
    ]),
  };
  const files = new Map<string, Float32Array>([["body.wav", body.samples]]);
  const store: ReviseVoiceStore = {
    loadRun: async () => run,
    download: async (path) => new TextEncoder().encode(path),
    saveRun: async (_p, _id, _old, audio) => void saved.push({ audio: new Map(audio), edits: [] }),
    saveWords: async (_p, edits) => void saved.at(-1)!.edits.push(...edits),
  };
  let n = 0;
  const synthesize = async (tts: TtsScript, voiceId: string): Promise<SynthesizedPart[]> => {
    expect(voiceId).toBe("voice-1");
    sent.push(tts.body.text);
    const speech = (over.say ?? (() => speechOf(tts.body.words.map(() => 0.3))))(tts.body.text);
    const path = `new-${n++}`;
    files.set(path, speech.samples);
    return [{ part: tts.body.part, text: tts.body.text, audio: new TextEncoder().encode(path), words: speech.words.map((w) => ({ ...w, sentence: 0 })), modelId: "m" }];
  };
  const decode = async (bytes: Uint8Array) => files.get(new TextDecoder().decode(bytes))!;
  return { voice: reviseVoice("p1", project, { store, synthesize, decode, newRunId: () => "run-2" }), sent, saved };
}

const line = (index: number, text: string, delivery?: "excited"): LineEdit => ({ part: "body", line: index, text, noteIds: [`n${index}`], ...(delivery ? { delivery } : {}) });

describe("reviseVoice", () => {
  it("knows which words belong to which line", () => {
    expect(lineSpans(project.script)).toEqual([{ first: 0, last: 2 }, { first: 3, last: 5 }, { first: 6, last: 8 }]);
  });

  it("says only the changed line, the way the user asked, and cuts it in", async () => {
    const w = world();
    const { parts, failed } = await w.voice.respeak([line(1, "Four and five.", "excited")]);
    expect(failed).toEqual([]);
    expect(w.sent).toEqual([expect.stringMatching(/^\[excited\] /)]);
    const [p] = parts;
    expect(p).toMatchObject({ part: "body", regions: [expect.objectContaining({ from: expect.any(Number) })] });
    expect(p!.words.slice(0, 3)).toEqual(body.words.slice(0, 3));
    expect(p!.words).toHaveLength(9);
    expect(Number.isInteger(p!.frames)).toBe(true);
    expect(w.saved).toEqual([]);

    await w.voice.commit(["body"]);
    expect([...w.saved[0]!.audio.keys()]).toEqual(["body"]);
    expect(w.saved[0]!.edits).toEqual([line(1, "Four and five.", "excited")]);
  });

  it("says a hook again as a whole", async () => {
    const w = world();
    const edit: LineEdit = { part: "hook_A", text: "Is it true?", noteIds: ["n1"] };
    const { parts } = await w.voice.respeak([edit]);
    expect(parts).toEqual([expect.objectContaining({ part: "hook_A", regions: [{ from: 0, to: 30, newFrom: 0, newTo: parts[0]!.frames }] })]);
    await w.voice.commit(["hook_A"]);
    expect(w.saved[0]!.edits).toEqual([edit]);
  });

  it("leaves out a line the voice misread, and keeps the others", async () => {
    const w = world({
      say: (text) => {
        if (/wrong/i.test(text)) throw new AlignmentMismatchError("body", 3, 2);
        return speechOf([0.3, 0.3, 0.3]);
      },
    });
    const { parts, failed } = await w.voice.respeak([line(0, "All wrong here."), line(2, "Seven and nine.")]);
    expect(failed).toEqual([{ edit: line(0, "All wrong here."), reason: expect.stringMatching(/word for word/) }]);
    expect(parts).toHaveLength(1);
  });

  it("does not hide a voice service that is down, and stores nothing that was not kept", async () => {
    const w = world({ say: () => { throw new Error("503"); } });
    await expect(w.voice.respeak([line(0, "One two four.")])).rejects.toThrow("503");
    await w.voice.commit(["body"]);
    expect(w.saved).toEqual([]);
  });
});
