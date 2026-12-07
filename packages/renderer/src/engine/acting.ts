// Ported from the Lantern Pro engine: templates/lantern-pro/getup-kit/src/acting.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Character acting helpers (lookdev 2026-11). Pure functions of time -> pose numbers for toon.ts bodyFront
// (headBob, headTilt, tilt, talk, wave, tears, clutch, expr) plus card-level squash / roll for cast placement.
// Principles: anticipation before big actions, overshoot + settle, squash on accents, a head bounce on every
// stressed syllable, and a full-body laugh (lean back, shake, cry, keel over clutching the belly).
import type { Expr, FrontOpts } from "./toon";

export type Word = { w: string; s: number; e: number };
export type Pose = { fo: FrontOpts; sx: number; sy: number; roll: number };

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
/** damped overshoot 0 -> 1 (back-ease spring), k = overshoot amount */
export const springTo = (u: number, k = 0.18) => { const x = clamp01(u); return x >= 1 ? 1 : 1 - Math.cos(x * Math.PI * 1.5) * Math.exp(-3 * x) + k * Math.sin(Math.PI * x) * x; };
const syllables = (w: string) => Math.max(1, Math.round(w.replace(/[^a-z]/gi, "").length / 3));
const stressed = (w: string) => w.replace(/[^a-z]/gi, "").length >= 5 || /[.!?,]$/.test(w);

/** talking: mouth flaps per syllable, a head dip-and-rise on each word onset (bigger on stressed words),
 *  a head tilt that alternates per phrase, a beat gesture of the right arm and a tiny squash on accents */
export function talk(words: Word[], t: number, gain = 1): Pose {
  let mouth = 0, bob = 0, squash = 0, gesture = 0, tiltSum = 0, i = 0;
  for (const w of words) {
    const d = Math.max(0.08, w.e - w.s), u = (t - w.s) / d;
    if (u >= 0 && u <= 1.05) mouth = Math.max(mouth, Math.abs(Math.sin(Math.PI * Math.min(u, 1) * syllables(w.w))) * (0.55 + 0.45 * Math.min(1, d / 0.35)));
    const a = t - w.s, A = stressed(w.w) ? 15 : 8;
    if (a >= -0.03 && a < 0.32) {
      const k = (a + 0.03) / 0.35;                                 // dip on the onset, rise past rest, settle
      bob += A * (Math.sin(Math.PI * Math.min(1, k * 1.6)) * (k < 0.62 ? 1 : 0) - 0.35 * Math.sin(Math.PI * clamp01((k - 0.62) / 0.38)));
      squash += (stressed(w.w) ? 0.025 : 0.012) * Math.sin(Math.PI * clamp01(k * 1.6));
    }
    if (stressed(w.w) && a >= -0.1 && a < 0.6) gesture = Math.max(gesture, Math.sin(Math.PI * clamp01((a + 0.1) / 0.7)));
    if (t >= w.s) tiltSum = (i % 4 < 2 ? 1 : -1);
    i++;
  }
  const speaking = words.some((w) => t >= w.s - 0.1 && t <= w.e + 0.25);
  return {
    fo: { talk: speaking ? mouth : 0, headBob: bob * gain, headTilt: 3.5 * tiltSum * gain * (speaking ? 1 : 0.4), wave: gesture > 0.05 ? gesture : undefined },
    sx: 1 + squash * 0.6 * gain, sy: 1 - squash * gain, roll: 0,
  };
}

/** a laugh that builds: t0 = start. 0-.18 s anticipation (squash, lean in), then burst (lean back + shake),
 *  tears from +.35 s, at +keel s the body doubles over (forward bend + card roll) clutching the belly; dir = which way
 *  the character keels (+1 screen right). */
export function laugh(t: number, t0: number, dir = 1, keel = 1.0): Pose {
  const a = t - t0;
  if (a < 0) return { fo: {}, sx: 1, sy: 1, roll: 0 };
  const shakeHz = 2.6, sh = Math.sin(2 * Math.PI * shakeHz * a);
  const ant = a < 0.18 ? Math.sin((Math.PI * a) / 0.18) : 0;                     // anticipation pulse
  const burst = springTo((a - 0.12) / 0.45);                                        // 0 -> 1 with overshoot
  const dbl = smooth((a - keel) / 0.5);                                              // doubling over
  const build = clamp01((a - 0.1) / 0.4);
  const leanBack = -14 * dir * burst * (1 - dbl), bend = 26 * dir * dbl;            // upper-body tilt (deg)
  const expr: Expr = a < 0.12 ? "grin" : "laugh";
  return {
    fo: {
      expr, tilt: leanBack + bend + 2.5 * sh * build * dir, headTilt: (-8 * (1 - dbl) + 10 * dbl) * dir + 3 * sh * build,
      headBob: -10 * burst * (1 - dbl) + 9 * sh * build + 6 * ant, tears: smooth((a - 0.35) / 0.5), tearPhase: (a * 1.6) % 1,
      clutch: a > keel * 0.75, blink: 0,
    },
    sx: 1 + 0.07 * ant + 0.02 * Math.abs(sh) * build, sy: 1 - 0.08 * ant - 0.025 * Math.abs(sh) * build + 0.03 * burst * (1 - dbl),
    roll: -0.2 * dir * dbl - 0.03 * dir * sh * dbl,                                // card roll about the feet (rad)
  };
}

/** suppressed giggle before the laugh: small shakes and a closed smile */
export function giggle(t: number, t0: number, t1: number): Pose {
  if (t < t0 || t >= t1) return { fo: {}, sx: 1, sy: 1, roll: 0 };
  const k = clamp01((t - t0) / (t1 - t0)), sh = Math.sin(2 * Math.PI * 3.2 * (t - t0));
  return { fo: { expr: k < 0.5 ? "smile" : "smile_closed", headBob: 3 * sh * k, tilt: 1.2 * sh * k }, sx: 1, sy: 1 - 0.01 * Math.abs(sh) * k, roll: 0 };
}

/** merge poses (later ones win for discrete fields, numeric offsets add) */
export function mix(...ps: Pose[]): Pose {
  const out: Pose = { fo: {}, sx: 1, sy: 1, roll: 0 };
  for (const p of ps) {
    for (const [k, v] of Object.entries(p.fo)) {
      const cur = (out.fo as Record<string, unknown>)[k];
      (out.fo as Record<string, unknown>)[k] = typeof v === "number" && typeof cur === "number" && ["headBob", "headTilt", "tilt"].includes(k) ? cur + v : v;
    }
    out.sx *= p.sx; out.sy *= p.sy; out.roll += p.roll;
  }
  return out;
}
