import { spawn } from "node:child_process";
import { SAMPLE_RATE } from "./constants";

/** Path to ffmpeg. The Trigger.dev ffmpeg build extension and local installs both put it on PATH. */
const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
/** Where a WAV header keeps its channel count. */
const WAV_CHANNELS_AT = 22;

/** Runs ffmpeg with `input` on stdin and returns what it writes to stdout. */
function runFfmpeg(args: string[], input: Buffer = Buffer.alloc(0)): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const proc = spawn(FFMPEG, ["-v", "error", ...args, "pipe:1"]);
    const chunks: Buffer[] = [];
    let stderr = "";
    proc.stdout.on("data", (c: Buffer) => chunks.push(c));
    proc.stderr.on("data", (c: Buffer) => (stderr += c.toString()));
    proc.on("error", (e) => reject(new Error(`could not start ffmpeg (${FFMPEG}): ${e.message}`)));
    proc.on("close", (code) => {
      if (code !== 0) return reject(new Error(`ffmpeg exited ${code}: ${stderr.trim().slice(0, 300)}`));
      resolve(Buffer.concat(chunks));
    });
    proc.stdin.on("error", () => {}); // ffmpeg closing early is reported by its exit code
    proc.stdin.end(input);
  });
}

/** 32-bit float samples from raw bytes. Copied, so the result is aligned. */
function toFloats(bytes: Buffer): Float32Array {
  const samples = new Float32Array(Math.floor(bytes.byteLength / 4));
  new Uint8Array(samples.buffer).set(bytes.subarray(0, samples.length * 4));
  return samples;
}

/**
 * Stereo sound as mid (what both speakers share) and side (what differs): left = mid + side, right = mid - side.
 * The mid alone is the mono version, which is what a phone speaker plays.
 */
export type StereoClip = { mid: Float32Array; side: Float32Array };

/** Where the samples of a WAV start. Walks the chunks: a title tag before them may contain the word "data" itself. */
function dataStart(wav: Buffer): number {
  let at = 12;
  while (at + 8 <= wav.length) {
    if (wav.toString("latin1", at, at + 4) === "data") return at + 8;
    const size = wav.readUInt32LE(at + 4);
    at += 8 + size + (size % 2);
  }
  throw new Error("ffmpeg gave a WAV with no audio in it");
}

/**
 * Decodes any audio (bytes, or the path of a media file) to 48 kHz mid and side. A mono file has a silent side.
 * ffmpeg is not asked to change the channel count: it makes stereo 3 dB louder on the way to mono, and mono 3 dB
 * quieter on the way to stereo.
 */
export async function decodeToStereo48k(input: Uint8Array | string): Promise<StereoClip> {
  const [source, stdin] = typeof input === "string" ? [input, undefined] : ["pipe:0", Buffer.from(input)];
  const wav = await runFfmpeg(["-i", source, "-vn", "-ar", String(SAMPLE_RATE), "-c:a", "pcm_f32le", "-f", "wav"], stdin);
  const channels = wav.readUInt16LE(WAV_CHANNELS_AT);
  const woven = toFloats(wav.subarray(dataStart(wav)));
  if (channels === 1) return { mid: woven, side: new Float32Array(woven.length) };
  if (channels !== 2) throw new Error(`the audio has ${channels} channels; only mono and stereo are supported`);
  const n = Math.floor(woven.length / 2);
  return {
    mid: Float32Array.from({ length: n }, (_, i) => (woven[2 * i]! + woven[2 * i + 1]!) / 2),
    side: Float32Array.from({ length: n }, (_, i) => (woven[2 * i]! - woven[2 * i + 1]!) / 2),
  };
}

/** Decodes any audio (the TTS mp3) to mono 48 kHz float samples with ffmpeg. */
export const decodeToMono48k = async (input: Uint8Array): Promise<Float32Array> => (await decodeToStereo48k(input)).mid;

/** 16-bit PCM WAV. The channels must be the same length. */
export function encodeWav16Channels(channels: readonly Float32Array[], sr: number = SAMPLE_RATE): Buffer {
  const count = channels.length;
  const length = channels[0]?.length ?? 0;
  const frameBytes = count * 2;
  const data = Buffer.alloc(length * frameBytes);
  channels.forEach((samples, ch) => {
    for (let i = 0; i < length; i++) {
      data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i]!)) * 32767), i * frameBytes + ch * 2);
    }
  });
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(count, 22);
  header.writeUInt32LE(sr, 24);
  header.writeUInt32LE(sr * frameBytes, 28);
  header.writeUInt16LE(frameBytes, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

/** 16-bit PCM mono WAV. */
export const encodeWav16 = (samples: Float32Array, sr: number = SAMPLE_RATE): Buffer => encodeWav16Channels([samples], sr);

/** 16-bit PCM stereo WAV from mid and side. */
export const encodeStereoWav16 = ({ mid, side }: StereoClip, sr: number = SAMPLE_RATE): Buffer =>
  encodeWav16Channels([mid.map((m, i) => m + side[i]!), mid.map((m, i) => m - side[i]!)], sr);

/**
 * Changes tempo without changing pitch (ffmpeg `atempo`, which takes 0.5 to 2). Channels go through together, so
 * they stay in step with each other.
 */
export async function timeStretch(channels: readonly Float32Array[], tempo: number): Promise<Float32Array[]> {
  if (!(tempo >= 0.5 && tempo <= 2)) throw new Error(`tempo ${tempo} is out of range (0.5-2)`);
  const count = channels.length;
  const length = channels[0]?.length ?? 0;
  const woven = new Float32Array(length * count);
  channels.forEach((x, ch) => {
    for (let i = 0; i < length; i++) woven[i * count + ch] = x[i]!;
  });
  const raw = ["-f", "f32le", "-ar", String(SAMPLE_RATE), "-ac", String(count)];
  const out = toFloats(await runFfmpeg([...raw, "-i", "pipe:0", "-af", `atempo=${tempo.toFixed(6)}`, ...raw], Buffer.from(woven.buffer)));
  return channels.map((_, ch) => Float32Array.from({ length: Math.floor(out.length / count) }, (_, i) => out[i * count + ch]!));
}

/** An area of a frame: the middle and the size, as parts of the frame (0..1). */
export type FrameArea = { x: number; y: number; w: number; h: number };

/** One frame of a video (a path or an https address) as a JPEG, with a red box around `area`. */
export async function frameJpeg(video: string, seconds: number, area: FrameArea | null): Promise<Buffer> {
  const part = (n: number) => Math.max(0, Math.min(1, n)).toFixed(4);
  const box = area
    ? ["-vf", `drawbox=x=iw*${part(area.x - area.w / 2)}:y=ih*${part(area.y - area.h / 2)}:w=iw*${part(area.w)}:h=ih*${part(area.h)}:color=red:t=4`]
    : [];
  return runFfmpeg(["-ss", Math.max(0, seconds).toFixed(3), "-i", video, "-frames:v", "1", ...box, "-c:v", "mjpeg", "-q:v", "4", "-f", "image2pipe"]);
}
