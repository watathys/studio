/** Changes tempo without changing pitch, all channels in step. `tempo` 1.05 plays 5% faster. */
export type TimeStretch = (channels: readonly Float32Array[], tempo: number) => Promise<Float32Array[]>;

/** Beyond this the stretch is audible, so the bed is used as it is. */
export const MAX_STRETCH = 0.1;
/** The seam at the loop point is blended over this long. */
export const WRAP_FADE_S = 0.25;
/** Closes the seam of a stretched loop. */
const SEAM_FADE_S = 0.05;
/** Hides the edit where a loop is cut short at a bar line. */
const CUT_FADE_S = 0.01;
const BEATS_PER_BAR = 4;
/** A loop cut short is cut after a whole number of these, the most natural place first. */
const BAR_GROUPS = [4, 2, 1];
/** How far from a whole number of bars a file may be and still count as one. */
const BAR_TOLERANCE = 0.02;
/** Joins between copies of a bed that does not loop on its own. */
export const JOIN_FADE_S = 0.5;
/** A bed in a non-looping format ends with this fade-out. */
export const END_FADE_S = 1.5;

export type BedInput = {
  /** One pass of the track, 48 kHz mono. */
  samples: Float32Array;
  /** The stereo side of the same pass (see StereoClip). Leave out for a mono bed. */
  side?: Float32Array;
  loopable: boolean;
  /** Lets a loop be cut at a bar line when no whole number of passes fits the video. */
  bpm?: number;
  /** Exact samples to return. */
  length: number;
  sr: number;
  /** The video loops: no fade, and the last sample flows into the first. */
  loopFormat: boolean;
  stretch?: TimeStretch;
};

export type Bed = { samples: Float32Array; side?: Float32Array; tempo: number };

const mod = (i: number, n: number) => ((i % n) + n) % n;

/** Equal-power crossfade of `a` into `b` over n samples: [cos, sin] gains at step i. */
const eqPower = (i: number, n: number): [number, number] => {
  const w = (i + 0.5) / n;
  return [Math.cos((w * Math.PI) / 2), Math.sin((w * Math.PI) / 2)];
};

/** Copies of `loop` laid end to end for `length` samples, crossfading `join` samples at each seam (overlap-add). */
function tile(loop: Float32Array, length: number, join: number): Float32Array {
  const out = new Float32Array(length);
  const P = loop.length;
  const j = Math.min(join, Math.floor(P / 3));
  const stride = P - j;
  for (let copy = 0, start = 0; start < length; copy++, start += stride) {
    const hasNext = start + stride < length;
    for (let i = 0; i < P && start + i < length; i++) {
      let g = 1;
      if (copy > 0 && i < j) g = eqPower(i, j)[1]; // fade in
      if (hasNext && i >= P - j) g = eqPower(i - (P - j), j)[0]; // fade out
      out[start + i] = out[start + i]! + loop[i]! * g;
    }
  }
  return out;
}

const tempoFor = (P: number, length: number) => (P * Math.max(1, Math.round(length / P))) / length;
const fits = (P: number, length: number) => Math.abs(tempoFor(P, length) - 1) <= MAX_STRETCH;

/** Bars in one pass, or null when the file is not a whole number of 4/4 bars at `bpm`. */
function barsOf(P: number, bpm: number | undefined, sr: number): number | null {
  if (!bpm) return null;
  const bars = (P * bpm) / (BEATS_PER_BAR * 60 * sr);
  const whole = Math.round(bars);
  return whole >= 1 && Math.abs(bars - whole) <= BAR_TOLERANCE ? whole : null;
}

/** How alike two stretches of audio are, 0 (unrelated) to 1 (the same). */
function likeness(x: Float32Array, a: number, b: number, n: number): number {
  let ab = 0, aa = 0, bb = 0;
  for (let i = 0; i < n; i++) {
    const p = x[a + i]!, q = x[b + i]!;
    ab += p * q;
    aa += p * p;
    bb += q * q;
  }
  return aa > 0 && bb > 0 ? Math.max(0, ab / Math.sqrt(aa * bb)) : 0;
}

/**
 * Plays `x` as a loop of its first `period` samples: its head is blended with the audio that follows the period.
 * The gains depend on how alike the two are, so the level holds (equal power would swell by 3 dB on equal audio).
 */
export function closeSeam(x: Float32Array, period: number, seam: number): Float32Array {
  const loop = x.slice(0, period);
  const alike = likeness(x, 0, period, seam);
  for (let i = 0; i < seam; i++) {
    const w = (i + 0.5) / seam;
    const level = Math.sqrt(w * w + (1 - w) * (1 - w) + 2 * alike * w * (1 - w));
    loop[i] = (x[i]! * w + x[period + i]! * (1 - w)) / level;
  }
  return loop;
}

/**
 * What to repeat so the video holds a whole number of repeats: the pass itself, or, when no whole number of passes
 * comes close, the passes cut after a whole number of 4, 2 or 1 bars. Null when nothing comes close enough.
 */
function loopThatFits(channels: readonly Float32Array[], length: number, bpm: number | undefined, sr: number): readonly Float32Array[] | null {
  const P = channels[0]!.length;
  if (fits(P, length)) return channels;
  const bars = barsOf(P, bpm, sr);
  if (bars === null) return null;
  const group = BAR_GROUPS.find((n) => fits((P / bars) * n, length));
  if (group === undefined) return null;
  const unit = (P / bars) * group;
  const cut = Math.round(unit * Math.max(1, Math.round(length / unit)));
  const seam = Math.round(CUT_FADE_S * sr);
  return channels.map((loop) => closeSeam(tile(loop, cut + seam, 0), cut, seam));
}

/** The loop, stretched (pitch kept) so a whole number of repeats is exactly `length` samples. Null when none fits. */
async function stretchToFit(input: BedInput, channels: readonly Float32Array[], stretch: TimeStretch): Promise<{ loops: readonly Float32Array[]; tempo: number } | null> {
  const { length, sr } = input;
  const loops = loopThatFits(channels, length, input.bpm, sr);
  if (!loops) return null;
  const P = loops[0]!.length;
  const m = Math.max(1, Math.round(length / P));
  if (P * m === length) return { loops, tempo: 1 };
  const tempo = tempoFor(P, length);

  // Stretch three copies and keep the middle one: the loop is periodic, so any whole period is a clean loop.
  const stretched = await stretch(loops.map((loop) => tile(loop, P * 3, 0)), tempo);
  const period = Math.round(length / m);
  const from = Math.max(0, Math.round(stretched[0]!.length / 3));
  const seam = Math.round(SEAM_FADE_S * sr);
  if (stretched[0]!.length < from + period + seam) return null;
  // The stretched audio is only nearly periodic, so cutting one period leaves a small seam.
  return { loops: stretched.map((x) => closeSeam(x.subarray(from, from + period + seam), period, seam)), tempo };
}

/** The last `WRAP_FADE_S` is blended with what the bed would play right after it: the loop's own start. */
function wrapEnd(bed: Float32Array, loop: Float32Array, sr: number): void {
  const length = bed.length;
  const X = Math.min(Math.round(WRAP_FADE_S * sr), Math.floor(length / 4), Math.floor(loop.length / 2));
  for (let i = 0; i < X; i++) {
    const t = length - X + i;
    const next = loop[mod(t - length, loop.length)]!;
    const [outG, inG] = eqPower(i, X);
    bed[t] = bed[t]! * outG + next * inG;
  }
}

function fadeEnd(bed: Float32Array, sr: number): void {
  const F = Math.min(Math.round(END_FADE_S * sr), bed.length);
  for (let i = 0; i < F; i++) bed[bed.length - F + i] = bed[bed.length - F + i]! * Math.cos(((i + 0.5) / F) * (Math.PI / 2));
}

/**
 * The music bed for one mix: exactly `length` samples.
 *
 * Loop format: no fade. The bed is stretched (up to ±10%, pitch kept) so a whole number of its loops, or else of its
 * bars, fits the video: the last sample flows into the first and the beat carries on. A bed that cannot be fitted has
 * its final 0.25 s blended into its start instead.
 * Other formats: the bed plays from its start and fades out over the last 1.5 s.
 * A stereo bed gets exactly the same treatment on its mid and its side.
 */
export async function buildMusicBed(input: BedInput): Promise<Bed> {
  const { length, sr } = input;
  if (input.samples.length === 0) throw new Error("the music file is empty");
  if (input.side && input.side.length !== input.samples.length) throw new Error("the music's two channels differ in length");
  const channels = input.side ? [input.samples, input.side] : [input.samples];

  const fitted = input.loopFormat && input.stretch && input.loopable ? await stretchToFit(input, channels, input.stretch) : null;
  const loops = fitted?.loops ?? channels;
  // A bed that repeats with no seam is laid end to end: overlapping the copies would pull every repeat off the beat.
  const join = input.loopable ? 0 : Math.round(JOIN_FADE_S * sr);

  const [samples, side] = loops.map((loop) => {
    const bed = tile(loop, length, join);
    if (!input.loopFormat) fadeEnd(bed, sr);
    else if (!fitted) wrapEnd(bed, loop, sr);
    return bed;
  });
  return { samples: samples!, ...(side ? { side } : {}), tempo: fitted?.tempo ?? 1 };
}
