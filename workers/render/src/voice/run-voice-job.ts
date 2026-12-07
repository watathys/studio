import { formatForTTS, synthesizeScript, type SynthesizedPart, type TtsScript } from "@lore/ai";
import {
  FPS,
  VoiceJobResultSchema,
  type HookLetter,
  type InsertRow,
  type VoiceJobResult,
} from "@lore/shared";
import { SAMPLE_RATE } from "./audio/constants";
import { decodeToMono48k, encodeWav16 } from "./audio/ffmpeg";
import { processPart, type ProcessOutput } from "./audio/process-part";
import type { VoiceStore } from "./store";

export type VoiceJobDeps = {
  store: VoiceStore;
  synthesize?: (tts: TtsScript, voiceId: string) => Promise<SynthesizedPart[]>;
  decode?: (mp3: Uint8Array) => Promise<Float32Array>;
  newRunId?: () => string;
};

export type VoiceJobOutcome =
  | { status: "done"; result: VoiceJobResult; planJobId: string }
  | { status: "superseded" };

const ms = (n: number) => Math.round(n * 1000) / 1000;

/**
 * The voice step for one job:
 * format the approved script for TTS, speak the body and each hook (same
 * voice and settings), post-process the audio, store it, save voice_takes and
 * enqueue `plan`. A job is skipped (canceled) when a newer voice job exists,
 * for example the user picked another voice while this one was running.
 */
export async function runVoiceJob(jobId: string, deps: VoiceJobDeps): Promise<VoiceJobOutcome> {
  const { store } = deps;
  const synthesize = deps.synthesize ?? synthesizeScript;
  const decode = deps.decode ?? decodeToMono48k;
  const job = await store.claimJob(jobId);
  const uploaded: string[] = [];

  try {
    if (await store.hasNewerVoiceJob(job.projectId, job.createdAt)) {
      await store.finishJob(job.id, "canceled", { reason: "superseded by a newer voice job" });
      return { status: "superseded" };
    }

    const [lines, hooks] = await Promise.all([
      store.loadApprovedScript(job.projectId, job.payload.script_id),
      store.loadHooks(job.projectId),
    ]);

    const tts = formatForTTS(lines, hooks);
    const spoken = await synthesize(tts, job.payload.voice_id);

    // Body first: the hooks are leveled to its median loudness so all variants match.
    const ordered = [...spoken].sort((a, b) => (a.part === "body" ? -1 : b.part === "body" ? 1 : a.part.localeCompare(b.part)));
    const processed = new Map<string, ProcessOutput>();
    let bodyMedianDb: number | undefined;
    for (const p of ordered) {
      const samples = await decode(p.audio);
      const out = processPart({
        samples,
        sr: SAMPLE_RATE,
        words: p.words,
        kind: p.part === "body" ? "body" : "hook",
        targetDb: p.part === "body" ? undefined : bodyMedianDb,
        fps: FPS,
      });
      if (p.part === "body") bodyMedianDb = out.medianDb;
      processed.set(p.part, out);
    }

    // Another voice may have been picked while the audio was being made. Don't overwrite it.
    if (await store.hasNewerVoiceJob(job.projectId, job.createdAt)) {
      await store.finishJob(job.id, "canceled", { reason: "superseded by a newer voice job" });
      return { status: "superseded" };
    }

    const runId = (deps.newRunId ?? (() => crypto.randomUUID()))();

    // Validate the result first, so nothing is uploaded or saved for a run that cannot finish.
    const hookLength: Partial<Record<HookLetter, number>> = {};
    for (const [part, out] of processed) if (part !== "body") hookLength[part.slice(5) as HookLetter] = out.frames;
    const result = VoiceJobResultSchema.parse({
      run_id: runId,
      fps: FPS,
      body_frames: processed.get("body")!.frames,
      hook_length: hookLength,
    });

    const rows: InsertRow<"voice_takes">[] = [];
    for (const [part, out] of processed) {
      const path = `${job.projectId}/${runId}/${part}.wav`;
      await store.upload(path, encodeWav16(out.samples, SAMPLE_RATE));
      uploaded.push(path);
      rows.push({
        project_id: job.projectId,
        part: part as InsertRow<"voice_takes">["part"],
        voice_id: job.payload.voice_id,
        audio_path: path,
        words: out.words.map((w) => ({ w: w.w, s: ms(w.s), e: ms(w.e) })),
        duration_s: ms(out.durationS),
      });
    }
    await store.saveTakes(rows);

    const planJobId = await store.enqueuePlan(job.projectId, runId);
    await store.setProjectStatus(job.projectId, "planning");
    await store.finishJob(job.id, "succeeded", result);
    return { status: "done", result, planJobId };
  } catch (e) {
    // Best effort: do not leave audio nobody points at.
    await store.removeFiles(uploaded).catch(() => {});
    await store.finishJob(job.id, "failed", { error: e instanceof Error ? e.message : String(e) }).catch(() => {});
    throw e;
  }
}

