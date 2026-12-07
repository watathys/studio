/** Changes tempo without changing pitch. `tempo` 1.05 plays 5% faster. */
export type TimeStretch = (samples: Float32Array, tempo: number) => Promise<Float32Array>;

/** Beyond this the stretch is audible, so the bed is used as it is. */
export const MAX_STRETCH = 0.1;
/** The seam at the loop point is blended over this long. */
export const WRAP_FADE_S = 0.25;
/** Closes the seam of a stretched loop. */
const SEAM_FADE_S = 0.05;
/** Joins between copies of a bed that does not loop on its own. */
export const JOIN_FADE_S = 0.5;
/** A bed in a non-looping format ends with this fade-out. */
export const END_FADE_S = 1.5;

export type BedInput = {
  /** One pass of the track, 48 kHz mono. */
  samples: Float32Array;
  loopable: boolean;
  /** Exact samples to return. */
  length: number;
  sr: number;
  /** The video loops: no fade, and the last sample flows into the first. */
  loopFormat: boolean;
  stretch?: TimeStretch;
};

export type Bed = { samples: Float32Array; tempo: number };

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

/**
 * The music bed for one mix: exactly `length` samples.
 *
 * Loop format: no fade. The bed is stretched (up to ±10%, pitch kept) so a whole number of its loops fits the
 * video, which makes the last sample flow into the first; whatever mismatch is left is blended over the final
 * 0.25 s with the bed's own continuation, so the music is mid-phrase at the loop point.
 * Other formats: the bed plays from its start and fades out over the last 1.5 s.
 */
export async function buildMusicBed(input: BedInput): Promise<Bed> {
  const { length, sr } = input;
  if (input.samples.length === 0) throw new Error("the music file is empty");
  let loop = input.samples;
  let tempo = 1;

  if (input.loopFormat && input.stretch && input.loopable) {
    const P = loop.length;
    const m = Math.max(1, Math.round(length / P));
    const wanted = (P * m) / length; // tempo that makes m loops exactly the video length
    if (Math.abs(wanted - 1) <= MAX_STRETCH && Math.abs(wanted - 1) > 1e-4) {
      // Stretch three copies and keep the middle one: the loop is periodic, so any whole period is a clean loop.
      const three = new Float32Array(P * 3);
      for (let c = 0; c < 3; c++) three.set(loop, c * P);
      const stretched = await input.stretch(three, wanted);
      const period = Math.round(length / m);
      const from = Math.max(0, Math.round(stretched.length / 3));
      const seam = Math.round(SEAM_FADE_S * sr);
      if (stretched.length >= from + period + seam) {
        // The stretched audio is only nearly periodic, so cutting one period leaves a seam. Close it: the loop's
        // head is blended with the audio that follows its end, which is what really comes after the last sample.
        const win = stretched.slice(from, from + period + seam);
        loop = win.slice(0, period);
        for (let i = 0; i < seam; i++) {
          const [out, inn] = eqPower(i, seam);
          loop[i] = win[i]! * inn + win[period + i]! * out;
        }
        tempo = wanted;
      }
    }
  }

  const bed = input.loopable ? tile(loop, length, Math.round(0.01 * sr)) : tile(loop, length, Math.round(JOIN_FADE_S * sr));

  if (input.loopFormat) {
    const X = Math.min(Math.round(WRAP_FADE_S * sr), Math.floor(length / 4), Math.floor(loop.length / 2));
    for (let i = 0; i < X; i++) {
      const t = length - X + i;
      // What the bed would play right after the last sample: the loop's own continuation, i.e. its start.
      const next = loop[mod(t - length, loop.length)]!;
      const [outG, inG] = eqPower(i, X);
      bed[t] = bed[t]! * outG + next * inG;
    }
  } else {
    const F = Math.min(Math.round(END_FADE_S * sr), length);
    for (let i = 0; i < F; i++) bed[length - F + i] = bed[length - F + i]! * Math.cos(((i + 0.5) / F) * (Math.PI / 2));
  }
  return { samples: bed, tempo };
}
