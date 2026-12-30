// What makes the instruments sound like one record: a room, an echo, and music that ducks under the kick.
import { newTrack, SR, type Track } from "./synth";

const COMBS = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116] as const;
const PASSES = [556, 441, 341, 225] as const;
const WIDTH = 23;

function room(input: Float32Array, feedback: number, damp: number, spread: number): Float32Array {
  const scaled = (n: number) => Math.round(((n + spread) * SR) / 44_100);
  const out = new Float32Array(input.length);
  for (const size of COMBS) {
    const line = new Float32Array(scaled(size));
    let held = 0;
    for (let i = 0, k = 0; i < input.length; i++, k = k + 1 === line.length ? 0 : k + 1) {
      const y = line[k]!;
      held = y * (1 - damp) + held * damp;
      line[k] = input[i]! + held * feedback;
      out[i] = out[i]! + y / COMBS.length;
    }
  }
  return PASSES.reduce((signal, size) => {
    const line = new Float32Array(scaled(size));
    const next = new Float32Array(signal.length);
    for (let i = 0, k = 0; i < signal.length; i++, k = k + 1 === line.length ? 0 : k + 1) {
      const held = line[k]!;
      line[k] = signal[i]! + held * 0.5;
      next[i] = held - signal[i]!;
    }
    return next;
  }, out);
}

/** The sound of a room around a track. `size` 0 to 1. */
export function reverb(track: Track, size = 0.75): Track {
  const mono = track.left.map((l, i) => (l + track.right[i]!) / 2);
  // No rumble in the room: it would blur the kick.
  let low = 0;
  const thin = mono.map((x) => { low += 0.032 * (x - low); return x - low; });
  const feedback = 0.7 + 0.26 * size;
  return { left: room(thin, feedback, 0.32, 0), right: room(thin, feedback, 0.32, WIDTH) };
}

/** An echo that goes from side to side. */
export function pingPong(track: Track, seconds: number, feedback = 0.42): Track {
  const out = newTrack(track.left.length);
  const d = Math.round(seconds * SR);
  let dull = 0;
  for (let i = d; i < out.left.length; i++) {
    dull += 0.35 * ((track.left[i - d]! + track.right[i - d]!) / 2 + out.right[i - d]! * feedback - dull);
    out.left[i] = dull;
    out.right[i] = out.left[i - d]! * feedback * 1.5;
  }
  return out;
}

/** How loud the music may be: down on every kick, back up well before the next. */
export function pump(length: number, kicks: readonly number[], depth: number, seconds: number): Float32Array {
  const gain = new Float32Array(length).fill(1);
  for (const at of kicks) {
    const start = Math.max(0, Math.round(at * SR));
    const n = Math.round(seconds * SR);
    for (let i = 0; i < n && start + i < length; i++) {
      const p = i / n;
      gain[start + i] = Math.min(gain[start + i]!, 1 - depth * (1 - p * p * (3 - 2 * p)));
    }
  }
  return gain;
}

/** Adds one track to another. */
export function mixInto(into: Track, from: Track, level: number, gain?: Float32Array): void {
  for (let i = 0; i < into.left.length; i++) {
    const g = level * (gain ? gain[i]! : 1);
    into.left[i] = into.left[i]! + from.left[i]! * g;
    into.right[i] = into.right[i]! + from.right[i]! * g;
  }
}
