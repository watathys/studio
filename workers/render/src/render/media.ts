import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { FPS } from "@lore/shared";

/** ffmpeg and ffprobe. The Docker image and the Trigger.dev extension put them on PATH; FFMPEG_PATH overrides. */
export const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
export const FFPROBE = process.env.FFPROBE_PATH || (/ffmpeg$/.test(FFMPEG) ? FFMPEG.replace(/ffmpeg$/, "ffprobe") : "ffprobe");

type Run = { stdout: Buffer; stderr: string };

export function run(cmd: string, args: string[], opts: { stdin?: Buffer } = {}): Promise<Run> {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, { stdio: ["pipe", "pipe", "pipe"] });
    const out: Buffer[] = [];
    let stderr = "";
    proc.stdout.on("data", (c: Buffer) => out.push(c));
    proc.stderr.on("data", (c: Buffer) => (stderr = (stderr + c.toString()).slice(-4000)));
    proc.on("error", (e) => reject(new Error(`could not start ${cmd}: ${e.message}`)));
    proc.on("close", (code) => {
      if (code !== 0) return reject(new Error(`${cmd} exited ${code}: ${stderr.trim().slice(-400)}`));
      resolve({ stdout: Buffer.concat(out), stderr });
    });
    proc.stdin.on("error", () => {});
    proc.stdin.end(opts.stdin);
  });
}

export type VideoInfo = {
  frames: number;
  width: number;
  height: number;
  fps: number;
  durationS: number;
  audio: { durationS: number; codec: string } | null;
};

/** Counts the frames that really decode (not what the container claims), plus size, rate and audio. */
export async function probeVideo(file: string): Promise<VideoInfo> {
  const v = await run(FFPROBE, ["-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries", "stream=nb_read_frames,width,height,r_frame_rate,duration", "-of", "json", file]);
  const stream = (JSON.parse(v.stdout.toString()) as { streams?: Record<string, string | number>[] }).streams?.[0];
  if (!stream) throw new Error(`${path.basename(file)} has no video`);
  const [num, den] = String(stream.r_frame_rate).split("/").map(Number) as [number, number];
  const a = await run(FFPROBE, ["-v", "error", "-select_streams", "a:0", "-show_entries", "stream=codec_name,duration", "-of", "json", file]);
  const audio = (JSON.parse(a.stdout.toString()) as { streams?: Record<string, string>[] }).streams?.[0];
  return {
    frames: Number(stream.nb_read_frames),
    width: Number(stream.width),
    height: Number(stream.height),
    fps: den ? num / den : FPS,
    durationS: Number(stream.duration),
    audio: audio ? { codec: String(audio.codec_name), durationS: Number(audio.duration) } : null,
  };
}

const quoteForList = (p: string) => `'${p.replace(/'/g, `'\\''`)}'`;

export type ConcatResult = { reencoded: boolean };

/**
 * Joins clips into one video. First by copying the streams (no quality loss, very fast); every clip came from the same
 * encoder settings, so this normally works. The frame count of the result is checked against `expectedFrames`; if a join
 * dropped or doubled a frame, the video is encoded again from the clips instead.
 */
export async function concatClips(files: string[], out: string, expectedFrames: number, fps: number = FPS): Promise<ConcatResult> {
  if (files.length === 0) throw new Error("nothing to join");
  const list = `${out}.txt`;
  await fs.writeFile(list, files.map((f) => `file ${quoteForList(path.resolve(f))}`).join("\n"));
  try {
    await run(FFMPEG, ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", "-an", out]);
    if ((await probeVideo(out)).frames === expectedFrames) return { reencoded: false };
    await run(FFMPEG, ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", list, "-c:v", "libx264", "-crf", "12", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-r", String(fps), "-an", out]);
    const frames = (await probeVideo(out)).frames;
    if (frames !== expectedFrames) throw new Error(`joined video has ${frames} frames, expected ${expectedFrames}`);
    return { reencoded: true };
  } finally {
    await fs.rm(list, { force: true });
  }
}

/** Puts the mix on the video: the picture is copied, the audio is AAC. With no audio file the video is only repackaged. */
export async function muxAudio(video: string, wav: string | null, out: string, audioBitrate = "160k"): Promise<void> {
  const args = wav
    ? ["-y", "-v", "error", "-i", video, "-i", wav, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", audioBitrate, "-ar", "48000", "-movflags", "+faststart", out]
    : ["-y", "-v", "error", "-i", video, "-c", "copy", "-movflags", "+faststart", out];
  await run(FFMPEG, args);
}

/** Storage refuses files over 50 MB on this plan; a little under it, to be safe. */
export const MAX_UPLOAD_BYTES = 47 * 1024 ** 2;
/** Below this a video is not worth looking at. */
const MIN_VIDEO_KBPS = 300;

/**
 * The video itself when it is at most `maxBytes`, else a copy beside it that is (two passes, so the room goes to the
 * scenes that need it). Painted films are full of grain and come out far bigger than flat ones.
 */
export async function fitVideo(file: string, maxBytes: number = MAX_UPLOAD_BYTES): Promise<string> {
  if ((await fs.stat(file)).size <= maxBytes) return file;
  const { durationS, audio } = await probeVideo(file);
  const audioKbps = audio ? 192 : 0;
  const kbps = Math.floor((maxBytes * 8 * 0.94) / durationS / 1000) - audioKbps;
  if (!(kbps >= MIN_VIDEO_KBPS)) throw new Error(`the video is too long to be saved in ${(maxBytes / 1024 ** 2).toFixed(0)} MB`);
  const out = file.replace(/\.mp4$/, "") + ".fit.mp4";
  const log = `${out}.pass`;
  const encode = ["-c:v", "libx264", "-preset", "slow", "-b:v", `${kbps}k`, "-pix_fmt", "yuv420p", "-passlogfile", log];
  try {
    await run(FFMPEG, ["-y", "-v", "error", "-i", file, ...encode, "-pass", "1", "-an", "-f", "null", "-"]);
    await run(FFMPEG, ["-y", "-v", "error", "-i", file, ...encode, "-pass", "2", "-c:a", "copy", "-movflags", "+faststart", out]);
  } finally {
    for (const end of ["-0.log", "-0.log.mbtree"]) await fs.rm(log + end, { force: true });
  }
  const { size } = await fs.stat(out);
  if (size > maxBytes) throw new Error(`the video is still ${(size / 1024 ** 2).toFixed(0)} MB after making it smaller`);
  return out;
}

export const THUMB_W = 135;
export const THUMB_H = 240;

/** A small jpeg of the middle of a clip as a data URI, for the contact sheet on the page (4-8 KB). */
export async function thumbOf(clip: string, frames: number): Promise<string> {
  const mid = Math.max(0, Math.floor(frames / 2));
  const { stdout } = await run(FFMPEG, ["-v", "error", "-i", clip, "-vf", `select=eq(n\\,${mid}),scale=${THUMB_W}:${THUMB_H}`, "-frames:v", "1", "-fps_mode", "vfr", "-q:v", "7", "-f", "mjpeg", "pipe:1"]);
  if (stdout.length === 0) throw new Error("could not take a thumbnail");
  return `data:image/jpeg;base64,${stdout.toString("base64")}`;
}

/**
 * Decodes a video to small grey frames (THUMB_W x THUMB_H, one byte per pixel) for the QA checks, one at a time.
 * A generator so a long video never sits in memory all at once.
 */
export async function* grayFrames(file: string, size = { width: THUMB_W, height: THUMB_H }): AsyncGenerator<Uint8Array> {
  const frameBytes = size.width * size.height;
  const proc = spawn(FFMPEG, ["-v", "error", "-i", file, "-vf", `scale=${size.width}:${size.height}:flags=area,format=gray`, "-f", "rawvideo", "pipe:1"], { stdio: ["ignore", "pipe", "pipe"] });
  let stderr = "";
  proc.stderr.on("data", (c: Buffer) => (stderr = (stderr + c.toString()).slice(-2000)));
  const exited = new Promise<number>((resolve, reject) => {
    proc.on("error", (e) => reject(new Error(`could not start ffmpeg: ${e.message}`)));
    proc.on("close", (code) => resolve(code ?? 1));
  });

  let pending: Buffer = Buffer.alloc(0);
  try {
    for await (const chunk of proc.stdout) {
      pending = pending.length ? Buffer.concat([pending, chunk as Buffer]) : (chunk as Buffer);
      while (pending.length >= frameBytes) {
        yield new Uint8Array(pending.subarray(0, frameBytes));
        pending = pending.subarray(frameBytes);
      }
    }
    const code = await exited;
    if (code !== 0) throw new Error(`ffmpeg exited ${code}: ${stderr.trim().slice(-300)}`);
  } finally {
    proc.kill();
  }
}
