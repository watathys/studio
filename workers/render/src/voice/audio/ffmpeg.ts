import { spawn } from "node:child_process";
import { SAMPLE_RATE } from "./constants";

/** Path to ffmpeg. The Trigger.dev ffmpeg build extension and local installs both put it on PATH. */
const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";

/** Decodes any audio (the TTS mp3) to mono 48 kHz float samples with ffmpeg. */
export function decodeToMono48k(input: Uint8Array): Promise<Float32Array> {
  return new Promise((resolve, reject) => {
    const proc = spawn(FFMPEG, ["-v", "error", "-i", "pipe:0", "-ac", "1", "-ar", String(SAMPLE_RATE), "-f", "f32le", "pipe:1"]);
    const chunks: Buffer[] = [];
    let stderr = "";
    proc.stdout.on("data", (c: Buffer) => chunks.push(c));
    proc.stderr.on("data", (c: Buffer) => (stderr += c.toString()));
    proc.on("error", (e) => reject(new Error(`could not start ffmpeg (${FFMPEG}): ${e.message}`)));
    proc.on("close", (code) => {
      if (code !== 0) return reject(new Error(`ffmpeg exited ${code}: ${stderr.trim().slice(0, 300)}`));
      const buf = Buffer.concat(chunks);
      // Copy so the Float32Array is aligned.
      const samples = new Float32Array(buf.byteLength / 4);
      new Uint8Array(samples.buffer).set(buf.subarray(0, samples.length * 4));
      resolve(samples);
    });
    proc.stdin.on("error", () => {}); // ffmpeg closing early is reported by its exit code
    proc.stdin.end(Buffer.from(input));
  });
}

/** 16-bit PCM mono WAV. */
export function encodeWav16(samples: Float32Array, sr: number = SAMPLE_RATE): Buffer {
  const data = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) {
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i]!)) * 32767), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(sr, 24);
  header.writeUInt32LE(sr * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

/** Raw 48 kHz mono float samples through an ffmpeg audio filter, for example `atempo=1.05`. */
export function filterMono48k(samples: Float32Array, filter: string): Promise<Float32Array> {
  return new Promise((resolve, reject) => {
    const proc = spawn(FFMPEG, [
      "-v", "error",
      "-f", "f32le", "-ar", String(SAMPLE_RATE), "-ac", "1", "-i", "pipe:0",
      "-af", filter,
      "-f", "f32le", "-ar", String(SAMPLE_RATE), "-ac", "1", "pipe:1",
    ]);
    const chunks: Buffer[] = [];
    let stderr = "";
    proc.stdout.on("data", (c: Buffer) => chunks.push(c));
    proc.stderr.on("data", (c: Buffer) => (stderr += c.toString()));
    proc.on("error", (e) => reject(new Error(`could not start ffmpeg (${FFMPEG}): ${e.message}`)));
    proc.on("close", (code) => {
      if (code !== 0) return reject(new Error(`ffmpeg exited ${code}: ${stderr.trim().slice(0, 300)}`));
      const buf = Buffer.concat(chunks);
      const out = new Float32Array(buf.byteLength / 4);
      new Uint8Array(out.buffer).set(buf.subarray(0, out.length * 4));
      resolve(out);
    });
    proc.stdin.on("error", () => {});
    proc.stdin.end(Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength));
  });
}

/** Changes tempo without changing pitch (ffmpeg `atempo`, which takes 0.5 to 2). */
export const timeStretch = (samples: Float32Array, tempo: number): Promise<Float32Array> => {
  if (!(tempo >= 0.5 && tempo <= 2)) return Promise.reject(new Error(`tempo ${tempo} is out of range (0.5-2)`));
  return filterMono48k(samples, `atempo=${tempo.toFixed(6)}`);
};
