// Ported from the Lantern Pro engine: templates/lantern-pro/perform.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Lantern Pro acting engine: time -> puppet Pose. Pure functions of (role, t) so any frame renders on its own.
// Layers, bottom to top (every number below was measured on the reference, see styles/lantern-pro/STYLE.md "Motion"):
//   1. IDLE      always on: two-sine head sway (roll +-2.2 deg listening / +-1.4 deg talking at .31 + .83 Hz),
//                breathing (.25 Hz, chest +-0.6 %), body lean +-0.6 deg at .19 Hz, slow weight shift, auto blinks
//   2. SPEECH    per word: a head dip-and-rebound (damped 3.2 Hz spring, 7.5 u stressed / 3 u light), a body
//                follow (40 % of the head), a 2 % squash, a brow lift on stressed words, a new head tilt and a
//                small turn per phrase, visemes from the word's letters, beat gestures on stressed words
//   3. ACTING    keyed expressions (blended over `ease` s with an optional overshoot), gestures (anticipation ->
//                spring overshoot -> hold -> settle), nods, looks with saccades, head turns
//   4. SECONDARY hair/hat lag = head roll 0.1 s ago minus now; hem lag = body lean velocity; forearms lag the
//                upper arms by 0.06 s (overlapping action)
import { EXPR, ExprName, Face, Pose, Arm, FACE0, POSE0, blendFace, rnd } from "./puppet";

export type Word = { w: string; s: number; e: number; who?: string };
export type ExprKey = { t: number; e: ExprName; ease?: number; over?: number; mix?: Partial<Face> };
export type GestName = "rest" | "open" | "point" | "raise" | "shrug" | "chin" | "chest" | "hips" | "wave" | "present" | "fists" | "cross";
export type GestKey = { t: number; d: number; g: GestName; side?: -1 | 1; amp?: number };
export type LookKey = { t: number; x: number; y?: number };
export type TurnKey = { t: number; v: number };
export type Role = {
  seed: number;
  words?: Word[];                 // this character's own words (speaking)
  energy?: number;                // speech motion gain (1 = reference average; 1.2 lively, .8 calm)
  exprs: ExprKey[];
  gest?: GestKey[];
  looks?: LookKey[];
  turns?: TurnKey[];
  nods?: number[];                // times of listener nods
  beats?: boolean;                // auto beat gestures on stressed words (default true when speaking)
  beatSide?: -1 | 1;              // which hand beats
  rest?: [Arm, Arm];
  blinkAt?: number[];             // extra forced blinks
};

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const sstep = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 -> 1 with a springy overshoot of `k` that settles by u = 1 */
export const springIn = (u: number, k = 0.15) => { const x = clamp01(u); if (x >= 1) return 1; return 1 - Math.exp(-6 * x) * Math.cos(x * Math.PI * 2.2) * (1 - x) + k * Math.sin(Math.PI * x) * Math.exp(-2 * x) * (x > 0.35 ? 1 : x / 0.35); };
/** damped head-dip impulse: starts at 0, peaks ~70 ms, rebounds and dies by ~0.45 s */
const dip = (a: number) => (a < 0 || a > 0.6 ? 0 : Math.exp(-a / 0.11) * Math.sin(2 * Math.PI * 3.2 * a) * 1.55);
const stressed = (w: string) => { const s = w.replace(/[^a-z]/gi, ""); return s.length >= 5 || /[!?.]$/.test(w) || /^(not|no|never|whole|year|week|bram|loaf|stale|well)$/i.test(s); };
const phraseEnd = (w: string) => /[,.!?;:]$/.test(w);

// ---------------- visemes ----------------
type Vis = { open: number; wide: number; round: number; teeth: number };
const VIS: Record<string, Vis> = {
  A: { open: 0.78, wide: 1.1, round: 0, teeth: 0.55 }, E: { open: 0.42, wide: 1.28, round: 0, teeth: 0.85 },
  O: { open: 0.62, wide: 0.8, round: 0.9, teeth: 0 }, U: { open: 0.3, wide: 0.66, round: 1, teeth: 0 },
  M: { open: 0, wide: 0.95, round: 0, teeth: 0 }, F: { open: 0.14, wide: 1.0, round: 0, teeth: 1 },
  C: { open: 0.3, wide: 1.02, round: 0.1, teeth: 0.45 }, L: { open: 0.4, wide: 1.0, round: 0, teeth: 0.7 },
};
const visemes = (w: string): string[] => {
  const s = w.toLowerCase().replace(/[^a-z']/g, ""), out: string[] = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!; let v = "C";
    if ("a".includes(c)) v = "A"; else if ("ei".includes(c)) v = "E"; else if (c === "y") v = i === s.length - 1 ? "E" : "C";
    else if (c === "o") v = "O"; else if ("uw".includes(c)) v = "U"; else if ("mbp".includes(c)) v = "M"; else if ("fv".includes(c)) v = "F"; else if ("lt".includes(c)) v = "L";
    else if (c === "'") continue;
    if (out[out.length - 1] !== v) out.push(v);
  }
  // silent final e, consonant clusters: keep it readable (at most ~1 shape per 60 ms)
  if (out.length > 1 && s.endsWith("e") && out[out.length - 1] === "E") out.pop();
  return out.length ? out : ["C"];
};
function mouthAt(words: Word[], t: number): Vis | null {
  for (const w of words) {
    if (t < w.s - 0.04 || t > w.e + 0.06) continue;
    let seq = visemes(w.w); const d = Math.max(0.06, w.e - w.s);
    while (seq.length > 1 && d / seq.length < 0.06) {
      if (seq.length === 2) { seq = [seq.find((v) => "AEOU".includes(v)) ?? seq[0]!]; break; }
      seq = seq.filter((_, i) => i % 2 === 0 || i === seq.length - 1);
    }
    const u = clamp01((t - w.s) / d) * seq.length, i = Math.min(seq.length - 1, Math.floor(u)), f = u - i;
    const A = VIS[seq[i]!]!, B = VIS[seq[Math.min(seq.length - 1, i + 1)]!]!, k = sstep((f - 0.55) / 0.45);
    const env = sstep((t - (w.s - 0.04)) / 0.06) * (1 - sstep((t - w.e) / 0.06));
    const v: Vis = { open: lerp(A.open, B.open, k) * env, wide: lerp(A.wide, B.wide, k), round: lerp(A.round, B.round, k) * env, teeth: lerp(A.teeth, B.teeth, k) * env };
    return v;
  }
  return null;
}

// ---------------- gestures ----------------
const REST: [Arm, Arm] = [{ sh: 9, el: 8 }, { sh: 9, el: 8 }];
const GEST: Record<GestName, (sd: -1 | 1) => [Arm, Arm]> = {
  rest: () => REST,
  open: () => [{ sh: 38, el: 62, hand: "open" }, { sh: 38, el: 62, hand: "open" }],
  present: (sd) => sd < 0 ? [{ sh: 58, el: 40, hand: "open" }, REST[1]] : [REST[0], { sh: 58, el: 40, hand: "open" }],
  point: (sd) => sd < 0 ? [{ sh: 78, el: 6, hand: "point" }, REST[1]] : [REST[0], { sh: 78, el: 6, hand: "point" }],
  raise: (sd) => sd < 0 ? [{ sh: 25, el: 150, hand: "point" }, REST[1]] : [REST[0], { sh: 25, el: 150, hand: "point" }],
  shrug: () => [{ sh: 30, el: 95, hand: "open" }, { sh: 30, el: 95, hand: "open" }],
  chin: (sd) => sd < 0 ? [{ sh: -8, el: 160 }, { sh: -12, el: 105 }] : [{ sh: -12, el: 105 }, { sh: -8, el: 160 }],
  chest: (sd) => sd < 0 ? [{ sh: -6, el: 128, hand: "open" }, REST[1]] : [REST[0], { sh: -6, el: 128, hand: "open" }],
  hips: () => [{ sh: 42, el: -70 }, { sh: 42, el: -70 }],
  wave: (sd) => sd < 0 ? [{ sh: 120, el: 30, hand: "open" }, REST[1]] : [REST[0], { sh: 120, el: 30, hand: "open" }],
  fists: () => [{ sh: 20, el: 120, hand: "fist" }, { sh: 20, el: 120, hand: "fist" }],
  cross: () => [{ sh: -14, el: 112 }, { sh: -14, el: 112 }],
};
const blendArm = (a: Arm, b: Arm, k: number): Arm => ({ sh: lerp(a.sh, b.sh, k), el: lerp(a.el, b.el, k), fw: lerp(a.fw ?? 0, b.fw ?? 0, k), hand: k > 0.5 ? b.hand ?? "ball" : a.hand ?? "ball", prop: k > 0.5 ? b.prop : a.prop });

/** arms at time t from the gesture keys (anticipation 0.1 s, spring in, hold, ease out 0.3 s) */
function armsAt(R: Role, t: number): [Arm, Arm] {
  const base = R.rest ?? REST;
  let arms: [Arm, Arm] = [{ ...base[0] }, { ...base[1] }];
  for (const G of R.gest ?? []) {
    const a = t - G.t; if (a < -0.12 || a > G.d + 0.4) continue;
    const pose = GEST[G.g](G.side ?? 1), amp = G.amp ?? 1;
    const ant = a < 0 ? -Math.sin((Math.PI * (a + 0.12)) / 0.12) * 0.12 : 0;       // anticipation: dips the other way
    const kin = a < 0 ? ant : springIn(a / 0.32, 0.14);
    const kout = a > G.d ? 1 - sstep((a - G.d) / 0.4) : 1;
    const k = kin * kout * amp;
    arms = [blendArm(arms[0], pose[0], k), blendArm(arms[1], pose[1], k)];
  }
  return arms;
}

// ---------------- expressions ----------------
function faceAt(R: Role, t: number): { face: Face; change: number[] } {
  let face: Face = { ...FACE0 }; const change: number[] = [];
  const keys = [...R.exprs].sort((a, b) => a.t - b.t);
  for (const k of keys) {
    const ease = k.ease ?? 0.28, target: Face = { ...EXPR[k.e], ...(k.mix ?? {}) };
    change.push(k.t);
    if (t < k.t) break;
    const u = (t - k.t) / ease;
    const m = k.over ? springIn(u, k.over) : sstep(u);
    face = blendFace(face, target, m);
  }
  return { face, change };
}

const blinkCurve = (a: number) => (a < 0 || a > 0.2 ? 0 : a < 0.067 ? a / 0.067 : a < 0.1 ? 1 : 1 - (a - 0.1) / 0.1);
function blinkAt(R: Role, t: number, forced: number[]) {
  let b = 0;
  // auto blinks every 2.4-4.6 s (seeded), 15 % doubles
  let tt = -1 + 2 * rnd(R.seed, 1), i = 0;
  while (tt < t + 0.3 && i < 400) { b = Math.max(b, blinkCurve(t - tt)); if (rnd(R.seed, 50 + i) < 0.15) b = Math.max(b, blinkCurve(t - tt - 0.24)); tt += 2.4 + 2.2 * rnd(R.seed, 100 + i); i++; }
  for (const f of forced) b = Math.max(b, blinkCurve(t - f));
  return b;
}

/** a smooth piecewise value from keys (ease 0.35 s) */
const keyed = (keys: { t: number; v: number }[] | undefined, t: number, def: number, ease = 0.35) => {
  let v = def; for (const k of keys ?? []) { if (t < k.t) break; v = lerp(v, k.v, sstep((t - k.t) / ease)); } return v;
};

// ---------------- the whole performance ----------------
export function perform(R: Role, t: number): Pose {
  const s = R.seed, E = R.energy ?? 1, W = R.words ?? [];
  const speaking = W.some((w) => t >= w.s - 0.15 && t <= w.e + 0.35);
  const talkK = sstep(W.reduce((m, w) => Math.max(m, 1 - Math.max(0, Math.abs(t - (w.s + w.e) / 2) - (w.e - w.s) / 2) / 0.5), 0));
  // ---- 1. idle ----
  const swayA = lerp(2.2, 1.4, talkK);
  let roll = swayA * (0.6 * Math.sin(2 * Math.PI * 0.45 * t + 6 * rnd(s, 2)) + 0.4 * Math.sin(2 * Math.PI * 1.1 * t + 6 * rnd(s, 3)));
  let bob = 1.8 * Math.sin(2 * Math.PI * 0.27 * t + 6 * rnd(s, 4));
  const breath = Math.sin(2 * Math.PI * 0.25 * t + 6 * rnd(s, 5));
  let lean = 0.6 * Math.sin(2 * Math.PI * 0.19 * t + 6 * rnd(s, 6));
  let hip = 4 * Math.sin(2 * Math.PI * 0.11 * t + 6 * rnd(s, 7));
  let squash = 0, bodyBob = 0, brow = 0, turnAdd = 0;
  // ---- 2. speech ----
  let phrase = 0, lastEnd = -9;
  const beatSide = R.beatSide ?? 1, beats: GestKey[] = [];
  W.forEach((w, i) => {
    if (w.s - lastEnd > 0.22 || i === 0) phrase++;
    lastEnd = w.e;
    const st = stressed(w.w), a = t - w.s;
    bob += E * (st ? 12 : 5) * dip(a);
    squash += E * (st ? 0.02 : 0.008) * Math.max(0, dip(a));
    bodyBob += E * (st ? 3 : 1.2) * dip(a - 0.03);
    if (st) brow += 0.28 * E * (a > -0.05 && a < 0.5 ? Math.sin(Math.PI * clamp01((a + 0.05) / 0.55)) : 0);
    // phrase tilt: each phrase starts with a new head tilt + a small turn, eased in over 0.35 s
    const ph = phrase;
    if (t >= w.s - 0.1 && (i === 0 || w.s - W[i - 1]!.e > 0.22)) {
      const tilt = (ph % 2 ? 1 : -1) * (2.2 + 1.8 * rnd(s, 200 + ph)) * E;
      void tilt;
    }
    if (st && (R.beats ?? true) && w.e - w.s > 0.12 && rnd(s, 300 + i) < 0.6) beats.push({ t: w.s - 0.04, d: Math.min(0.35, w.e - w.s), g: rnd(s, 400 + i) < 0.5 ? "present" : "open", side: beatSide, amp: 0.45 * E });
    void phraseEnd;
  });
  // phrase tilts as a keyed curve (deterministic per phrase start)
  {
    let ph = 0, cur = 0;
    W.forEach((w, i) => {
      if (i === 0 || w.s - W[i - 1]!.e > 0.22) {
        ph++; const target = (ph % 2 ? 1 : -1) * (1.5 + 1.5 * rnd(s, 200 + ph)) * E, k = sstep((t - (w.s - 0.12)) / 0.4);
        if (t >= w.s - 0.12) cur = lerp(cur, target, k);
        if (t >= w.s - 0.12) turnAdd = lerp(turnAdd, (ph % 2 ? 1 : -1) * 0.06 * E, k);
      }
    });
    // relax the phrase tilt after speech ends
    roll += cur * lerp(0.35, 1, talkK);
  }
  // ---- 3. acting ----
  const { face: f0, change } = faceAt(R, t);
  const face: Face = { ...f0 };
  face.browL += brow; face.browR += brow * 0.85;
  const v = mouthAt(W, t);
  if (v) {
    face.open = Math.max(face.open * 0.4, v.open); face.wide = lerp(face.wide, v.wide, 0.8); face.round = Math.max(face.round * 0.3, v.round);
    face.teeth = Math.max(face.teeth * 0.5, v.teeth);
  }
  // listener nods: two quick dips with a little forward tilt, brows lift just before
  for (const n of R.nods ?? []) { const a = t - n; if (a > -0.1 && a < 0.9) { bob += 9 * dip(a) + 7 * dip(a - 0.32); face.browL += 0.15 * Math.sin(Math.PI * clamp01((a + 0.1) / 0.4)); face.browR += 0.15 * Math.sin(Math.PI * clamp01((a + 0.1) / 0.4)); } }
  // gestures (authored + auto beats); beats ride on whatever pose is active
  const all = [...(R.gest ?? []), ...beats].sort((a, b) => a.t - b.t);
  const arms = armsAt({ ...R, gest: all }, t);
  const armsLag = armsAt({ ...R, gest: all }, t - 0.06);
  arms.forEach((a, i) => { a.el = armsLag[i]!.el + (a.sh - armsLag[i]!.sh) * 0.15; a.sh += 2.5 * Math.sin(2 * Math.PI * 0.23 * t + i * 2 + s); });
  // a gesture lifts the shoulders and leans the body toward it a little
  const gEnergy = Math.max(0, ...arms.map((a) => (a.sh - 9) / 60));
  lean += (R.beatSide ?? 1) * 0.8 * gEnergy; squash -= 0.01 * gEnergy;
  // looks + saccades
  let lx = keyed(R.looks?.map((k) => ({ t: k.t, v: k.x })), t, 0, 0.08), ly = keyed(R.looks?.map((k) => ({ t: k.t, v: k.y ?? 0 })), t, 0, 0.08);
  const sac = Math.floor(t / (1.1 + 0.6 * rnd(s, 9)));
  lx += 0.12 * (rnd(s, 600 + sac) - 0.5) * (speaking ? 0.6 : 1); ly += 0.1 * (rnd(s, 700 + sac) - 0.5);
  const turn = keyed(R.turns, t, 0, 0.4) + turnAdd;
  // blinks: auto + on every expression change + on big turn changes
  const blink = blinkAt(R, t, [...change.map((c) => c - 0.02), ...(R.turns ?? []).map((k) => k.t), ...(R.blinkAt ?? [])]);
  // ---- 4. secondary ----
  const rollAt = (tt: number) => perfRoll(R, tt);
  const lag = (rollAt(t - 0.1) - rollAt(t)) * 0.8;
  const leanV = 0.6 * (Math.sin(2 * Math.PI * 0.19 * (t - 0.15) + 6 * rnd(s, 6)) - Math.sin(2 * Math.PI * 0.19 * t + 6 * rnd(s, 6)));
  return {
    ...POSE0, face, blink, look: [lx, ly], turn, headRoll: roll, headBob: bob, headSquash: squash, bodyLean: lean,
    bodyBob, bodySquash: squash * 0.5, breath, hairLag: lag, hemLag: leanV * 30 + gEnergy * 4, arms, hipShift: hip,
  };
}
/** the head roll alone (for the hair lag); same idle + phrase terms as perform() */
function perfRoll(R: Role, t: number) {
  const s = R.seed, E = R.energy ?? 1, W = R.words ?? [];
  const talkK = sstep(W.reduce((m, w) => Math.max(m, 1 - Math.max(0, Math.abs(t - (w.s + w.e) / 2) - (w.e - w.s) / 2) / 0.5), 0));
  const swayA = lerp(2.2, 1.4, talkK);
  let roll = swayA * (0.6 * Math.sin(2 * Math.PI * 0.45 * t + 6 * rnd(s, 2)) + 0.4 * Math.sin(2 * Math.PI * 1.1 * t + 6 * rnd(s, 3)));
  let ph = 0, cur = 0;
  W.forEach((w, i) => { if (i === 0 || w.s - W[i - 1]!.e > 0.22) { ph++; const target = (ph % 2 ? 1 : -1) * (1.5 + 1.5 * rnd(s, 200 + ph)) * E; if (t >= w.s - 0.12) cur = lerp(cur, target, sstep((t - (w.s - 0.12)) / 0.4)); } });
  roll += cur * lerp(0.35, 1, talkK);
  return roll;
}
