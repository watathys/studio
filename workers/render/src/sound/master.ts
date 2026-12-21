import { MIX } from "@lore/shared";
import type { StereoClip } from "../voice/audio/ffmpeg";
import { dbToGain, measureStereoLufs, peakOf, SILENT_LUFS } from "./loudness";

/** The limiter sees a peak coming this early and is already down when it arrives. */
const LOOKAHEAD_S = 0.005;
const RELEASE_S = 0.08;

/** The gain still moves between the samples a peak was read from, so the limiter aims this far under the ceiling. */
const MARGIN_DB = 0.1;
/** In a looping video the limiter hears this much of the end before the start: by then a release is over. */
const LOOP_LEAD_S = 0.5;

/** Four times oversampling: the peaks between the samples, which a speaker plays and a sample meter misses. */
const PHASES = [0.25, 0.5, 0.75];
const HALF_TAPS = 8;
/** Between-sample peaks are only looked for near samples this close to the ceiling. */
const NEAR_CEILING = 0.6;

const KERNELS = PHASES.map((phase) =>
  Array.from({ length: HALF_TAPS * 2 }, (_, k) => {
    const d = k - (HALF_TAPS - 1) - phase;
    const window = 0.5 + 0.5 * Math.cos((Math.PI * d) / (HALF_TAPS + 1));
    return (Math.sin(Math.PI * d) / (Math.PI * d)) * window;
  }),
);

/** The highest value between sample i and i + 1. */
function peakAfter(x: Float32Array, i: number): number {
  let peak = 0;
  for (const kernel of KERNELS) {
    let v = 0;
    for (let k = 0; k < kernel.length; k++) v += (x[i + k - (HALF_TAPS - 1)] ?? 0) * kernel[k]!;
    peak = Math.max(peak, Math.abs(v));
  }
  return peak;
}

/** True peak at each sample of one channel, as a limiter needs it (exact near the ceiling, the sample value below). */
function truePeaks(x: Float32Array, near: number): Float32Array {
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) {
    const here = Math.abs(x[i]!);
    out[i] = Math.max(out[i]!, here);
    if (here < near && Math.abs(x[i + 1] ?? 0) < near) continue;
    const between = peakAfter(x, i);
    out[i] = Math.max(out[i]!, between);
    if (i + 1 < x.length) out[i + 1] = between;
  }
  return out;
}

const leftOf = ({ mid, side }: StereoClip) => mid.map((m, i) => m + side[i]!);
const rightOf = ({ mid, side }: StereoClip) => mid.map((m, i) => m - side[i]!);

/** The true peak of a stereo clip, linear. */
export function truePeakOf(clip: StereoClip): number {
  const channels = [leftOf(clip), rightOf(clip)];
  const near = Math.max(...channels.map(peakOf)) * NEAR_CEILING;
  return Math.max(...channels.map((x) => peakOf(truePeaks(x, near))));
}

/**
 * Holds the true peak under `ceiling` by turning down only the moments that need it. One gain for both channels, so
 * the stereo picture does not move.
 */
export function limit(clip: StereoClip, ceilingPeak: number, sr: number = MIX.sampleRate): StereoClip {
  const ceiling = ceilingPeak * dbToGain(-MARGIN_DB);
  const length = clip.mid.length;
  const near = ceiling * NEAR_CEILING;
  const l = truePeaks(leftOf(clip), near);
  const r = truePeaks(rightOf(clip), near);
  const need = l.map((v, i) => Math.min(1, ceiling / Math.max(v, r[i]!, 1e-9)));
  if (need.every((g) => g === 1)) return clip;

  const look = Math.max(1, Math.round(LOOKAHEAD_S * sr));
  const release = 1 - Math.exp(-1 / (RELEASE_S * sr));
  // Backwards: each sample takes the lowest gain needed in the `look` samples from it on.
  const held = new Float32Array(length);
  const queue: number[] = [];
  let head = 0;
  for (let i = length - 1; i >= 0; i--) {
    while (queue.length > head && need[queue[queue.length - 1]!]! >= need[i]!) queue.pop();
    queue.push(i);
    while (queue[head]! >= i + look) head++;
    held[i] = need[queue[head]!]!;
  }
  // Forwards: come back up slowly, and average over `look` so the gain never jumps. Every value averaged at sample i
  // already allows for sample i, so the average does too.
  const eased = new Float32Array(length);
  const gain = new Float32Array(length);
  let g = 1;
  let sum = look;
  for (let i = 0; i < length; i++) {
    g = Math.min(held[i]!, g + (1 - g) * release);
    eased[i] = g;
    sum += g - (i >= look ? eased[i - look]! : 1);
    gain[i] = Math.min(sum / look, i < look ? need[i]! : 1);
  }
  return { mid: clip.mid.map((v, i) => v * gain[i]!), side: clip.side.map((v, i) => v * gain[i]!) };
}

/** `x` with its own end before it and its own start after it. */
function wrapped(x: Float32Array, lead: number): Float32Array {
  const out = new Float32Array(x.length + 2 * lead);
  out.set(x.subarray(x.length - lead));
  out.set(x, lead);
  out.set(x.subarray(0, lead), lead + x.length);
  return out;
}

/** `limit` for a clip that repeats: the gain at the last sample carries on into the first. */
function limitLoop(clip: StereoClip, ceiling: number): StereoClip {
  const lead = Math.min(clip.mid.length, Math.round(LOOP_LEAD_S * MIX.sampleRate));
  const { mid, side } = limit({ mid: wrapped(clip.mid, lead), side: wrapped(clip.side, lead) }, ceiling);
  const end = lead + clip.mid.length;
  return { mid: mid.slice(lead, end), side: side.slice(lead, end) };
}

/** The gain (dB) that brings a finished stereo mix to MIX.masterLufs. */
export function masterGainDb(clip: StereoClip): number {
  const lufs = measureStereoLufs(clip.mid, clip.side);
  return lufs <= SILENT_LUFS ? 0 : MIX.masterLufs - lufs;
}

/** The finished mix: at the loudness the platforms play at, true peak under MIX.truePeakDb. */
export function master(clip: StereoClip, gainDb: number, loops = false): StereoClip {
  const gain = dbToGain(gainDb);
  return (loops ? limitLoop : limit)({ mid: clip.mid.map((v) => v * gain), side: clip.side.map((v) => v * gain) }, dbToGain(MIX.truePeakDb));
}
