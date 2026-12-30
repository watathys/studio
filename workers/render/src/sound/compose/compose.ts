// Writes the song of a spec ad around its moments: it opens thin, builds, comes in with everything when the product does,
// lifts once more, holds its breath before every press, and lands on the logo.
import type { AdLook } from "@lore/shared";
import { mixInto, pingPong, pump, reverb } from "./effects";
import { MOODS, type Pattern } from "./moods";
import { bass, bell, boom, clap, crash, hat, keys, kick, newTrack, noiseFrom, pad, pluck, riser, shaker, snap, SR, type Track } from "./synth";

export type SongPlan = {
  look: Pick<AdLook, "name" | "music">;
  /** How many beats each moment takes, and whether it ends on a press. */
  moments: readonly { beats: number; press: boolean }[];
  /** Exact samples to return. */
  length: number;
};
export type Shape = { edges: number[]; drop: number; lift: number; end: number; total: number };

const BAR = 4;
/** Where in an ad the product tends to come in. */
const DROP_AT = 0.28;

/** Where the song changes, always on a cut to a new moment. */
export function shapeOf(moments: SongPlan["moments"]): Shape {
  const edges = moments.reduce<number[]>((all, m) => [...all, all.at(-1)! + m.beats], [0]);
  const total = edges.at(-1)!;
  const end = edges.at(-2)!;
  const nearest = (want: number, among: readonly number[]) => [...among].sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0];
  const drop = nearest(total * DROP_AT, edges.slice(1, -2)) ?? edges[1]!;
  const lift = nearest((drop + end) / 2, edges.filter((e) => e > drop && e < end)) ?? end;
  return { edges, drop, lift, end, total };
}

const seedOf = (name: string) => [...name].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
/** Deep enough for a phone to follow and a car to feel: between F1 and E2. */
const low = (semitone: number) => { const n = ((semitone % 12) + 12) % 12; return n - 36 - (n > 7 ? 12 : 0); };
const TAIL_BEATS = 3.5;

export function compose({ look, moments, length }: SongPlan): Track {
  const { mood, bpm, key } = look.music;
  const plan = MOODS[mood];
  const seed = seedOf(look.name);
  const taste = seed % 2;
  const noise = noiseFrom(seed);
  const beat = 60 / bpm;
  const { edges, drop, lift, end } = shapeOf(moments);
  const [drums, low_, music, top] = [newTrack(length), newTrack(length), newTrack(length), newTrack(length)];

  /** Beats without drums: the last one before the drop and the logo, and half a one before a press. */
  const holds = [[drop - 1, drop], [end - 1, end], ...moments.flatMap((m, i) => (m.press ? [[edges[i + 1]! - 0.5, edges[i + 1]!]] : []))] as [number, number][];
  const held = (b: number) => holds.some(([from, to]) => b >= from - 1e-6 && b < to - 1e-6);
  const seconds = (bar: number, step: number) => (bar * BAR + step / 4 + (Math.floor(step) % 2 ? plan.swing / 4 : 0)) * beat;
  const kicks: number[] = [];
  /** The bass and the small drums join at the second moment. */
  const wakes = edges[1]!;

  // Bars are counted from the drop, so that it is the first beat of a round of chords.
  const firstBar = -Math.ceil(drop / BAR);
  const lastBar = Math.ceil((end - drop) / BAR);
  const play = (pattern: Pattern, bar: number, from: number, to: number, hit: (at: number, gain: number, b: number) => void, breathes = true) => {
    for (const [step, gain] of pattern) {
      const b = drop + bar * BAR + step / 4;
      if (b < from - 1e-6 || b >= to - 1e-6 || (breathes && held(b))) continue;
      hit(drop * beat + seconds(bar, step), gain, b);
    }
  };

  for (let bar = firstBar; bar < lastBar; bar++) {
    const n = ((bar % 4) + 4) % 4;
    const chord = plan.chords[n]!.map((s) => s + key);
    const root = low(plan.roots[n]! + key);
    const voiced = chord.map((s) => ((s % 12) + 12) % 12 - (((s % 12) + 12) % 12 > 7 ? 12 : 0)).sort((a, b) => a - b);
    const note = (i: number) => voiced[i % voiced.length]! + 12 * Math.floor(i / voiced.length);
    const inIntro = (b: number) => b < drop;
    /** 0 at the start of the build, 1 at the drop. */
    const build = (b: number) => Math.min(1, Math.max(0, b / drop));

    play(plan.stabs[taste as 0 | 1], bar, 0, end, (at, gain, b) => {
      const open = inIntro(b) ? 0.34 + 0.36 * build(b) ** 2 : b < lift ? 0.75 : 1;
      for (const [i, pitch] of voiced.entries()) {
        const one = { at, seconds: beat * 0.42, pitch, gain: gain * (inIntro(b) ? 0.5 : 0.42) };
        if (plan.lead === "keys") keys(music, { ...one, seconds: beat * 1.2, gain: one.gain * 0.62 }, (i - 1.5) / 4);
        else pluck(music, one, { open });
      }
    }, false);
    play([[0, 1]], bar, 0, end, (at, _gain, b) => {
      const until = Math.min(BAR, end - b) * beat;
      for (const pitch of voiced) pad(music, { at, seconds: until - 0.2, pitch, gain: 0.2 }, inIntro(b) ? 500 + 700 * build(b) : 1300);
    }, false);

    play(plan.bass, bar, wakes, end, (at, gain, b) => bass(low_, { at, seconds: beat * (mood === "heavy" ? 1.1 : 0.4), pitch: root, gain: gain * (inIntro(b) ? 0.36 : 0.46) }, { bright: b >= lift ? 1.3 : 0.8, glide: plan.bassGlide }));
    play(plan.kick, bar, drop, end, (at, gain) => { kick(drums, at, 0.78 * gain, mood === "heavy" ? { low: 40, seconds: 0.5 } : {}); kicks.push(at); });
    // Before the drop only every other kick, so that there is something to come.
    play([[0, 1], [8, 1]], bar, 0, drop - 1, (at) => { kick(drums, at, 0.6); kicks.push(at); });
    play(plan.snare, bar, 0, end, (at, gain, b) => (inIntro(b) ? snap(drums, at, 0.55 * gain, noise) : clap(drums, at, 0.85 * gain, noise)));
    play(plan.hats, bar, drop, end, (at, gain, b) => hat(drums, at, gain * (b >= lift ? 0.5 : 0.4), noise));
    play(plan.open, bar, lift, end, (at, gain) => hat(drums, at, gain * 0.4, noise, { open: true, pan: -0.25 }));
    play(plan.shaker, bar, wakes, end, (at, gain) => shaker(drums, at, gain * 0.24, noise));
    const tune = plan.tunes[taste as 0 | 1].map(([step, i]) => [step, i] as const);
    for (const [step, i] of tune) play([[step, 1]], bar, lift, end, (at) => bell(top, { at, seconds: 0.4, pitch: note(i), gain: 0.2 }, step % 4 ? 0.3 : -0.3));
  }

  // A roll into the drop.
  for (let i = 0; i < 8; i++) snap(drums, (drop - 2 + i / 4) * beat, 0.16 + 0.05 * i, noise);
  riser(top, Math.max(0, drop - BAR) * beat, drop * beat, 0.26, noise);
  riser(top, (end - 2) * beat, end * beat, 0.22, noise);

  // Every new moment is marked: two bright notes of the chord that is on.
  edges.slice(1, -2).forEach((b, i) => {
    const n = ((Math.floor((b - drop) / BAR) % 4) + 4) % 4;
    const tones = plan.chords[n]!.map((s) => ((s + key) % 12) + 12);
    bell(top, { at: b * beat, seconds: 0.7, pitch: tones[(i + 1) % tones.length]!, gain: 0.17 }, -0.2);
    bell(top, { at: (b + 0.25) * beat, seconds: 0.7, pitch: tones[(i + 2) % tones.length]!, gain: 0.13 }, 0.3);
    if (b === drop || b === lift) crash(drums, b * beat, 0.34, noise);
  });
  boom(low_, drop * beat, 0.5);

  // The logo: one last chord, everything at once, and a few notes that stay in the air.
  const home = plan.chords[mood === "chill" ? 2 : 0]!.map((s) => (((s + key) % 12) + 12) % 12).map((s) => (s > 7 ? s - 12 : s)).sort((a, b) => a - b);
  const homeRoot = low(plan.roots[mood === "chill" ? 2 : 0]! + key);
  kick(drums, end * beat, 0.85, { low: 44, seconds: 0.5 });
  crash(drums, end * beat, 0.42, noise, 3);
  boom(low_, end * beat, 0.42);
  bass(low_, { at: end * beat, seconds: beat * TAIL_BEATS, pitch: homeRoot, gain: 0.36 }, { bright: 0.8 });
  for (const pitch of home) {
    pluck(music, { at: end * beat, seconds: beat * TAIL_BEATS, pitch, gain: 0.42 }, { open: 1, decay: 1.6 });
    pad(music, { at: end * beat, seconds: beat * TAIL_BEATS, pitch, gain: 0.26 }, 1500);
  }
  [0, 1, 2, 3].forEach((i) => bell(top, { at: (end + 0.5 + i * 0.5) * beat, seconds: 1.1, pitch: home[i % home.length]! + 12 + (i === 3 ? 12 : 0), gain: 0.2 }, i % 2 ? 0.4 : -0.4));

  return finish({ drums, low: low_, music, top }, kicks, beat, plan.pump);
}

function finish(parts: { drums: Track; low: Track; music: Track; top: Track }, kicks: readonly number[], beat: number, depth: number): Track {
  const out = newTrack(parts.drums.left.length);
  const duck = pump(out.left.length, kicks, depth, beat * 0.62);
  const send = newTrack(out.left.length);
  mixInto(send, parts.music, 0.5, duck);
  mixInto(send, parts.top, 0.7);
  mixInto(send, parts.drums, 0.1);
  mixInto(out, parts.drums, 1);
  mixInto(out, parts.low, 0.9, duck);
  mixInto(out, parts.music, 0.95, duck);
  mixInto(out, parts.top, 0.9);
  mixInto(out, pingPong(parts.top, beat * 0.75), 0.4, duck);
  mixInto(out, reverb(send), 0.5, duck);
  // Pushed a little into the ceiling, as records are, and faded out over the last breath.
  const fade = Math.round(0.35 * SR);
  const glue = (x: Float32Array) => x.map((v, i) => Math.tanh(v * 1.15) * 0.86 * Math.min(1, (x.length - 1 - i) / fade));
  return { left: glue(out.left), right: glue(out.right) };
}
