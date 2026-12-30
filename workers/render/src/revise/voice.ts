import {
  AlignmentMismatchError,
  formatForTTS,
  lineSpans,
  synthesizeScript,
  type LineEdit,
  type RespokenPart,
  type ReviseProject,
  type ReviseVoice,
  type SynthesizedPart,
  type TtsPart,
  type TtsScript,
} from "@lore/ai";
import { FPS, type Part } from "@lore/shared";
import { BODY_TAIL_S, SAMPLE_RATE } from "../voice/audio/constants";
import { decodeToMono48k, encodeWav16 } from "../voice/audio/ffmpeg";
import { activeLoudnessDb, median } from "../voice/audio/level";
import { processPart, type ProcessOutput } from "../voice/audio/process-part";
import { SpliceError, spliceLines, type LineReplacement, type SpliceResult, type SpliceWord } from "./splice";
import type { ReviseVoiceStore, Take, VoiceRun } from "./voice-store";

export type ReviseVoiceDeps = {
  store: ReviseVoiceStore;
  synthesize?: (tts: TtsScript, voiceId: string) => Promise<SynthesizedPart[]>;
  decode?: (audio: Uint8Array) => Promise<Float32Array>;
  newRunId?: () => string;
};

/** A part said again, waiting to be stored. */
type NewPart = { samples: Float32Array; words: SpliceWord[]; frames: number; edits: LineEdit[] };

const CANNOT_CUT = "The new line could not be cut into the voice cleanly. Try wording of about the same length.";
const CANNOT_READ = "The voice did not say the new line word for word. Try simpler wording.";

const ms = (n: number) => Math.round(n * 1000) / 1000;
const plain = (words: readonly SpliceWord[]): SpliceWord[] => words.map((w) => ({ w: w.w, s: ms(w.s), e: ms(w.e) }));

/** The delivery tag the text starts with, swapped for the one the user asked for. */
const withDelivery = (part: TtsPart, edit: LineEdit): TtsPart => (edit.delivery ? { ...part, text: part.text.replace(/^\[[^\]]+\]/, `[${edit.delivery}]`) } : part);

/** Says lines again in the project's own voice and cuts them into the voice that is there. Nothing is stored until `commit`. */
export function reviseVoice(projectId: string, project: ReviseProject, deps: ReviseVoiceDeps): ReviseVoice {
  const { store } = deps;
  const synthesize = deps.synthesize ?? synthesizeScript;
  const decode = deps.decode ?? decodeToMono48k;
  const spans = lineSpans(project.script);
  const made = new Map<Part, NewPart>();
  let run: VoiceRun | undefined;

  const takeOf = (part: Part): Take => {
    const take = run?.takes.get(part);
    if (!take) throw new Error(`The voice has no ${part}.`);
    return take;
  };

  /** Loudness of the body, so new speech matches it. */
  const bodyLoudness = (body: Float32Array, words: readonly SpliceWord[]): number | undefined => {
    const levels = spans.flatMap(({ first, last }) => {
      const from = words[first];
      const to = words[last];
      return from && to ? [activeLoudnessDb(body, SAMPLE_RATE, Math.round(from.s * SAMPLE_RATE), Math.round(to.e * SAMPLE_RATE))] : [];
    });
    const heard = levels.filter((l): l is number => l !== null);
    return heard.length ? median(heard) : undefined;
  };

  async function say(edit: LineEdit, targetDb: number | undefined): Promise<ProcessOutput> {
    const hook = edit.part === "body" ? null : project.hooks.find((h) => `hook_${h.letter}` === edit.part);
    if (hook === undefined) throw new Error(`There is no ${edit.part}.`);
    // Both are made the way the voice step makes them; only the part that is wanted is sent.
    const tts = hook ? formatForTTS([], [{ ...hook, spoken: edit.text, score: 1 }]).hooks[0]! : formatForTTS([{ line: edit.text }], []).body;
    const [spoken] = await synthesize({ body: withDelivery(tts, edit), hooks: [] }, run!.voiceId);
    return processPart({ samples: await decode(spoken!.audio), sr: SAMPLE_RATE, words: spoken!.words, kind: hook ? "hook" : "body", targetDb, fps: FPS });
  }

  /** Lines are put in one after the other, so one that cannot be cut in does not cost the others. */
  function putIn(body: Float32Array, words: readonly SpliceWord[], lines: { edit: LineEdit; replacement: LineReplacement }[]) {
    let result: SpliceResult | undefined;
    const kept: typeof lines = [];
    const failed: { edit: LineEdit; reason: string }[] = [];
    for (const line of lines) {
      try {
        result = spliceLines({ samples: body, words, edits: [...kept, line].map((l) => l.replacement), tailS: BODY_TAIL_S });
        kept.push(line);
      } catch (e) {
        if (!(e instanceof SpliceError)) throw e;
        failed.push({ edit: line.edit, reason: CANNOT_CUT });
      }
    }
    return { result, kept: kept.map((l) => l.edit), failed };
  }

  return {
    async respeak(edits) {
      run = await store.loadRun(projectId, project.list);
      const old = takeOf("body");
      const body = await decode(await store.download(old.path));
      const loudness = bodyLoudness(body, old.words);
      const parts: RespokenPart[] = [];
      const failed: { edit: LineEdit; reason: string }[] = [];
      const lines: { edit: LineEdit; replacement: LineReplacement }[] = [];

      for (const edit of edits) {
        let spoken: ProcessOutput;
        try {
          spoken = await say(edit, loudness);
        } catch (e) {
          if (!(e instanceof AlignmentMismatchError)) throw e;
          failed.push({ edit, reason: CANNOT_READ });
          continue;
        }
        const words = plain(spoken.words);
        if (edit.part === "body") {
          const speech = { samples: spoken.samples.slice(0, Math.round(spoken.realEndS * SAMPLE_RATE)), words };
          lines.push({ edit, replacement: { ...spans[edit.line]!, speech } });
          continue;
        }
        made.set(edit.part, { samples: spoken.samples, words, frames: spoken.frames, edits: [edit] });
        parts.push({ part: edit.part, words, frames: spoken.frames, regions: [{ from: 0, to: takeOf(edit.part).frames, newFrom: 0, newTo: spoken.frames }] });
      }

      const spliced = putIn(body, old.words, lines);
      failed.push(...spliced.failed);
      if (spliced.result) {
        const { samples, words, frames, regions } = spliced.result;
        made.set("body", { samples, words, frames, edits: spliced.kept });
        parts.push({ part: "body", words, frames, regions });
      }
      return { parts, failed };
    },

    async commit(keep) {
      const parts = keep.flatMap((part) => (made.has(part) ? [[part, made.get(part)!] as const] : []));
      if (!run || parts.length === 0) return;
      const runId = (deps.newRunId ?? (() => crypto.randomUUID()))();
      const audio = new Map(parts.map(([part, p]) => [part, { wav: encodeWav16(p.samples, SAMPLE_RATE), words: p.words, frames: p.frames }]));
      await store.saveRun(projectId, runId, run, audio);
      await store.saveWords(projectId, parts.flatMap(([, p]) => p.edits));
    },
  };
}
