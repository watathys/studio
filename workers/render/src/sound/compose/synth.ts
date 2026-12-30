// The instruments of a composed song. Each adds one note or hit to a stereo track; nothing here is sampled.
export const SR = 48_000;
const TAU = Math.PI * 2;

export type Track = { left: Float32Array; right: Float32Array };
export const newTrack = (length: number): Track => ({ left: new Float32Array(length), right: new Float32Array(length) });

/** The same numbers for the same seed, so a song is the same every time it is made. */
export function noiseFrom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
  };
}

export const hz = (semitonesFromA4: number): number => 440 * 2 ** (semitonesFromA4 / 12);

/** Adds `sample(seconds, index)` from `at` seconds on. `pan` is -1 left to 1 right. */
function add(track: Track, at: number, seconds: number, pan: number, sample: (t: number) => number): void {
  const start = Math.round(at * SR);
  const n = Math.round(seconds * SR);
  const [l, r] = [Math.cos(((pan + 1) * Math.PI) / 4) * Math.SQRT2, Math.sin(((pan + 1) * Math.PI) / 4) * Math.SQRT2];
  for (let i = 0; i < n; i++) {
    const v = sample(i / SR);
    const k = start + i;
    if (k < 0 || k >= track.left.length) continue;
    track.left[k] = track.left[k]! + v * l;
    track.right[k] = track.right[k]! + v * r;
  }
}

/** A resonant filter (state variable, two poles). */
function filter() {
  let low = 0;
  let band = 0;
  return (x: number, cutoff: number, q: number): { low: number; band: number; high: number } => {
    const g = Math.tan((Math.PI * Math.min(cutoff, SR * 0.45)) / SR);
    const k = 1 / q;
    const a = 1 / (1 + g * (g + k));
    const v1 = a * (band + g * (x - low));
    const v2 = low + g * v1;
    band = 2 * v1 - band;
    low = 2 * v2 - low;
    return { low: v2, band: v1, high: x - k * v1 - v2 };
  };
}

/** A saw without the harsh aliasing of a plain one. */
function saw(freq: number, phase: number) {
  let p = phase;
  const step = freq / SR;
  return () => {
    p += step;
    if (p >= 1) p -= 1;
    const edge = p < step ? 2 * (p / step) - (p / step) ** 2 - 1 : p > 1 - step ? ((p - 1) / step) ** 2 + 2 * ((p - 1) / step) + 1 : 0;
    return 2 * p - 1 - edge;
  };
}

const attack = (t: number, s: number) => Math.min(1, t / s);

// ----------------------------------------------------------------- drums --

export function kick(track: Track, at: number, gain: number, { low = 46, seconds = 0.36 } = {}): void {
  let phase = 0;
  add(track, at, seconds, 0, (t) => {
    phase += (TAU * (low + 190 * Math.exp(-t * 42) + 60 * Math.exp(-t * 14))) / SR;
    const body = Math.sin(phase) * Math.exp(-t * (2.6 / seconds)) * Math.min(1, (seconds - t) / 0.03);
    const click = Math.sin(TAU * 2300 * t) * Math.exp(-t * 420) * 0.3;
    return Math.tanh((body * 1.7 + click) * attack(t, 0.0008)) * gain;
  });
}

export function clap(track: Track, at: number, gain: number, noise: () => number): void {
  for (const pan of [-0.45, 0.45]) {
    const f = filter();
    const late = pan > 0 ? 0.0015 : 0;
    add(track, at, 0.26, pan, (t) => {
      const bursts = [0, 0.011, 0.021].reduce((sum, b) => sum + (t >= b + late ? Math.exp(-(t - b - late) * 260) : 0), 0) * 0.7 + (t >= 0.028 ? Math.exp(-(t - 0.028) * 21) * 0.75 : 0);
      return f(noise(), 1650, 1.1).band * bursts * gain * 0.62;
    });
  }
}

export function snap(track: Track, at: number, gain: number, noise: () => number): void {
  const f = filter();
  add(track, at, 0.12, 0.12, (t) => f(noise(), 2400, 3.2).band * (Math.exp(-t * 60) + (t > 0.009 ? Math.exp(-(t - 0.009) * 90) : 0)) * gain);
}

export function hat(track: Track, at: number, gain: number, noise: () => number, { open = false, pan = 0.2 } = {}): void {
  const f = filter();
  const decay = open ? 15 : 75;
  add(track, at, open ? 0.24 : 0.07, pan, (t) => {
    const metal = Math.sign(Math.sin(TAU * 5430 * t)) * 0.22 + Math.sign(Math.sin(TAU * 8210 * t)) * 0.18;
    return f(noise() + metal, 7600, 0.8).high * Math.exp(-t * decay) * attack(t, 0.0006) * gain * 0.5;
  });
}

export function shaker(track: Track, at: number, gain: number, noise: () => number, pan = -0.35): void {
  const f = filter();
  add(track, at, 0.09, pan, (t) => f(noise(), 6200, 1.4).band * Math.sin(Math.PI * Math.min(1, t / 0.085)) ** 2 * gain);
}

export function crash(track: Track, at: number, gain: number, noise: () => number, seconds = 2.2): void {
  for (const pan of [-0.8, 0.8]) {
    const f = filter();
    add(track, at, seconds, pan, (t) => f(noise(), 4200, 0.7).high * Math.exp(-t * (5.2 / seconds)) * Math.min(1, (seconds - t) / 0.1) * gain * 0.4);
  }
}

/** Air that rushes upwards and stops dead at `until`. */
export function riser(track: Track, from: number, until: number, gain: number, noise: () => number): void {
  const whole = until - from;
  for (const pan of [-0.6, 0.6]) {
    const f = filter();
    add(track, from, whole, pan, (t) => {
      const p = t / whole;
      return f(noise(), 500 * 16 ** p, 2.4).band * p ** 2.2 * Math.min(1, (whole - t) / 0.012) * gain;
    });
  }
}

/** A long low fall under a big change. */
export function boom(track: Track, at: number, gain: number): void {
  let phase = 0;
  add(track, at, 1.5, 0, (t) => {
    phase += (TAU * (34 + 62 * Math.exp(-t * 5))) / SR;
    return Math.tanh(Math.sin(phase) * 1.4) * Math.exp(-t * 2.7) * Math.min(1, (1.5 - t) / 0.1) * attack(t, 0.004) * gain;
  });
}

// ----------------------------------------------------------------- notes --

export type Note = { at: number; seconds: number; /** Semitones from A4. */ pitch: number; gain: number };

export function bass(track: Track, { at, seconds, pitch, gain }: Note, { bright = 1, glide = 0 } = {}): void {
  const f = filter();
  const osc = saw(hz(pitch), 0.25);
  let phase = 0;
  add(track, at, seconds + 0.05, 0, (t) => {
    phase += (TAU * hz(pitch + glide * Math.exp(-t * 26))) / SR;
    const gate = attack(t, 0.004) * Math.min(1, Math.max(0, seconds + 0.05 - t) / 0.05);
    const growl = f(osc(), 130 + 900 * bright * Math.exp(-t * 9), 1.3).low;
    return Math.tanh(Math.sin(phase) * 1.15 + growl * 0.75) * gate * gain;
  });
}

const VOICES = [-0.11, -0.065, -0.03, 0, 0.034, 0.07, 0.115] as const;
/** Seven saws a hair apart: wide, warm, and bright only at the start. `open` is how far the filter opens. */
export function pluck(track: Track, { at, seconds, pitch, gain }: Note, { open = 1, decay = 7 } = {}): void {
  VOICES.forEach((detune, v) => {
    const osc = saw(hz(pitch + detune), (v * 0.377) % 1);
    const f = filter();
    add(track, at, seconds + 0.12, (v - 3) / 3.4, (t) => {
      const cutoff = 260 + 5600 * open * Math.exp(-t * decay * 1.6) + 900 * open;
      const amp = attack(t, 0.003) * (0.32 + 0.68 * Math.exp(-t * decay)) * Math.min(1, Math.max(0, seconds + 0.12 - t) / 0.12);
      return f(osc(), cutoff, 1.1).low * amp * gain * 0.24;
    });
  });
}

/** An electric piano: a sine that bends another one, harder when it is hit harder. */
export function keys(track: Track, { at, seconds, pitch, gain }: Note, pan = 0): void {
  const f = hz(pitch);
  add(track, at, seconds + 0.25, pan, (t) => {
    const amp = attack(t, 0.003) * Math.exp(-t * 1.9) * Math.min(1, Math.max(0, seconds + 0.25 - t) / 0.25);
    const tine = Math.sin(TAU * f * 14 * t) * Math.exp(-t * 26) * 0.35;
    return (Math.sin(TAU * f * t + Math.sin(TAU * f * t) * (0.55 + 1.3 * Math.exp(-t * 7)) + tine) + 0.25 * Math.sin(TAU * f * 1.003 * t)) * amp * gain * (1 + 0.12 * Math.sin(TAU * 5.1 * t)) * 0.7;
  });
}

/** Glass: for a line on top, and for the logo. */
export function bell(track: Track, { at, seconds, pitch, gain }: Note, pan = 0): void {
  const f = hz(pitch);
  add(track, at, seconds + 0.6, pan, (t) => {
    const amp = attack(t, 0.0015) * Math.exp(-t * (3.4 / Math.max(0.25, seconds))) * Math.min(1, Math.max(0, seconds + 0.6 - t) / 0.2);
    return Math.sin(TAU * f * t + 1.5 * Math.exp(-t * 8) * Math.sin(TAU * f * 3.01 * t) + 0.4 * Math.exp(-t * 14) * Math.sin(TAU * f * 7.1 * t)) * amp * gain * 0.6;
  });
}

/** A soft bed that swells in. */
export function pad(track: Track, { at, seconds, pitch, gain }: Note, cutoff = 900): void {
  [-0.08, 0.02, 0.09].forEach((detune, v) => {
    const osc = saw(hz(pitch + detune), v * 0.31);
    const f = filter();
    add(track, at, seconds + 0.5, v - 1, (t) => f(osc(), cutoff * (0.7 + 0.3 * Math.sin(t * 1.7 + v)), 0.7).low * attack(t, 0.35) * Math.min(1, Math.max(0, seconds + 0.5 - t) / 0.5) * gain * 0.3);
  });
}
