// The octopus shoe (the example): one composition, hook A + body. Every time comes from the voice's words by index, W(i).
import * as THREE from 'three';
import type { CastSpec, Pose } from '../../engine/cast';
import { Cam, ease, glide, hop, joinAt, keyPath, orbit, Shot } from '../../engine/camera';
import { Film, voiceClock } from '../../engine/stage';
import { easeInOutSine, lerp, remap } from '../../engine/util';
import type { FilmDef } from '../../types';
import { buildWorld, COURT, OctWorld } from './world';
import { P, V } from './kit';
import { DINNER, GINZA, GYM, HQ, KOBE, SHOP, WORK } from './looks';
import words from './words.json';

const { WORDS, DURATION, W } = voiceClock(words);
type F = Film<Who, OctWorld>;

// ---------------------------------------------------------------- the cast (heads of different sizes and shapes)
const CAST = {
  oni: { body: '#3a6a9a', shirt: '#ffffff', tie: '#c8402e', hat: 'none', hatColor: '#222', hair: '#1a1210', hairStyle: 'side', height: 1.66, seed: 11, headW: 0.98, headH: 1.1, headShape: 'egg' },
  oniw: { body: '#3a6a9a', shirt: '#ffffff', tie: '#c8402e', hat: 'none', hatColor: '#222', hair: '#1a1210', hairStyle: 'side', apron: '#a8703e', height: 1.66, seed: 11, headW: 0.98, headH: 1.1, headShape: 'egg' },
  coach: { body: '#8a2a2a', shirt: '#ffffff', hat: 'cap', hatColor: '#24407e', hair: '#2a1a14', mustache: true, belly: 0.5, height: 1.82, seed: 12, headW: 1.2, headH: 1.0, headShape: 'square' },
  mom: { body: '#7a5a8a', shirt: '#f6eeda', hat: 'none', hatColor: '#222', hair: '#5a5058', hairStyle: 'bun', apron: '#f4ead6', blush: true, height: 1.5, seed: 13, headW: 1.08, headH: 0.96, headShape: 'pear' },
  p1: { body: '#d8302e', shirt: '#ffffff', hat: 'none', hatColor: '#222', hair: '#1a1210', hairStyle: 'curly', height: 1.74, seed: 14, headW: 0.94, headH: 1.04, shoes: '#d8302e', num: '7' },
  p2: { body: '#d8302e', shirt: '#ffffff', hat: 'none', hatColor: '#222', hair: '#2a1a14', hairStyle: 'mop', height: 1.62, seed: 15, headW: 1.1, headH: 0.94, headShape: 'bean', shoes: '#d8302e', num: '4' },
  p3: { body: '#d8302e', shirt: '#ffffff', hat: 'none', hatColor: '#222', hair: '#17110f', hairStyle: 'side', height: 1.84, seed: 16, headW: 0.86, headH: 1.18, headShape: 'egg', shoes: '#d8302e', num: '9', eyeGap: 34 },
  p4: { body: '#2f62c8', shirt: '#ffffff', hat: 'none', hatColor: '#222', hair: '#1a1210', hairStyle: 'swoop', height: 1.68, seed: 17, headW: 1.04, headH: 1.0, headShape: 'square', shoes: '#2f62c8', num: '5' },
  p5: { body: '#2f62c8', shirt: '#ffffff', hat: 'none', hatColor: '#222', hair: '#3a2214', hairStyle: 'tuft', height: 1.58, seed: 18, headW: 1.12, headH: 1.04, headShape: 'pear', shoes: '#2f62c8', num: '8' },
  c1: { body: '#c8503a', shirt: '#ffffff', hat: 'none', hatColor: '#222', hair: '#17110f', hairStyle: 'bun', blush: true, height: 1.56, seed: 19, headW: 0.98, headH: 0.98, shoes: '#f6d02a' },
  c2: { body: '#2f7a6a', shirt: '#ffffff', hat: 'beanie', hatColor: '#f2c230', hair: '#1a1210', height: 1.68, seed: 20, headW: 1.1, headH: 0.98, headShape: 'bean', shoes: '#f4efe4' },
  c3: { body: '#5a4a9a', shirt: '#ffffff', hat: 'none', hatColor: '#222', hair: '#6a3a1a', hairStyle: 'swoop', height: 1.74, seed: 21, headW: 0.94, headH: 1.12, headShape: 'egg', shoes: '#f6d02a' },
  c4: { body: '#e8b84a', shirt: '#ffffff', hat: 'cap', hatColor: '#2f62c8', hair: '#1a1210', height: 1.36, seed: 22, headW: 0.98, headH: 0.94, eyeScale: 1.15, shoes: '#d8302e' },
  c5: { body: '#8a2a4a', shirt: '#ffffff', hat: 'none', hatColor: '#222', hair: '#c89048', hairStyle: 'curly', blush: true, height: 1.64, seed: 23, headW: 1.02, headH: 1.0, shoes: '#2f8a5a' },
} satisfies Record<string, CastSpec>;
type Who = keyof typeof CAST;

/** a walker on a straight path (normal pace, calm face, legs from the distance walked) */
function walkTo(f: F, who: Who, a: THREE.Vector3, z: THREE.Vector3, t: number, t0: number, speed = 1.1, extra: Partial<Pose> = {}) {
  const L = a.distanceTo(z);
  const s = Math.max(0, Math.min(L, (t - t0) * speed));
  f.put(who, a.clone().lerp(z, s / L), { face: 'smile', walk: s > 0 && s < L ? s / 1.12 : undefined, ...extra });
}
const SEAT = -0.4;

// ================================================================ the shot list
function shots(): Shot<F>[] {
  const L: Shot<F>[] = [];
  const S = P.at('shop'), Z = P.at('ginza'), G = P.at('gym'), K = P.at('kobe'), B = P.at('work'), D2 = P.at('dinner'), H = P.at('hq');

  // ---- the picture the loop starts and ends on: an octopus in the shop, a sneaker on every arm
  const octo = (t0: number, f: F) => {
    const t = t0 > 20 ? t0 - DURATION : t0; // the last shot runs into frame 0
    f.world.octoShop.set(V(0, 0.22, -0.5), t, { raise: 1, look: -0.5, s: 0.88 });
    f.put('oni', S(-1.0, 0, -0.35), { face: 'smile', arms: 'hips', turn: 0.6, look: 0.8 });
    f.put('c1', S(1.02, 0, -0.5), { face: 'shock', arms: 'up', turn: -0.6, look: -0.8 });
    f.put('c4', S(1.42, 0, -1.7), { face: 'laugh', arms: 'up', turn: -0.6 });
    f.put('c3', S(-1.45, 0, -1.8), { face: 'shock', arms: 'belly', turn: 0.6, look: 0.8 });
  };
  const octoCam = (t: number, a: number, b: number, g0: number, g1: number): Cam => ({ pos: orbit(t, a, b, S(0, 0, -0.4), 5.1, g0, g1, 1.45, 1.55), tgt: S(0, 1.22, -0.4), fov: 51 });
  L.push({ id: 'shop: octopus in sneakers (arc)', a: 0, b: W(5), look: SHOP, hand: 0, aperture: 0.6, keepMove: true, cam: (t) => octoCam(t, 0, W(5) + 0.3, -4, 9), act: octo });

  // ---- "shoe brands exists": tonight's flagship
  const street = (t: number, f: F, t0: number) => {
    walkTo(f, 'c1', Z(-3.4, 0, -0.9), Z(3.4, 0, -0.9), t, t0 - 1.7, 1.0, { turn: 0.7, arms: 'hold', prop: 'bag' });
    walkTo(f, 'c2', Z(3.6, 0, -1.7), Z(-3.6, 0, -1.7), t, t0 - 1.6, 0.95, { turn: -0.7 });
    f.put('c3', Z(-0.62, 0, -2.6), { face: 'laugh', arms: 'up', turn: 0.3 });
    f.put('c4', Z(0.1, 0, -2.4), { face: 'smile', arms: 'hold', prop: 'bag', turn: -0.2 });
    f.put('c5', Z(0.95, 0, -2.9), { face: 'laugh', arms: 'belly', turn: -0.4 });
  };
  L.push({ id: 'ginza: a famous brand (track)', a: W(5), b: W(8), look: GINZA, hand: 0.8, aperture: 0, cam: glide(W(5) - 0.2, W(8) + 0.2, Z(-0.5, 1.7, 5.6), Z(0.4, 1.7, 5.6), Z(-0.1, 3.0, -4), Z(0.1, 3.0, -4), 51), act: (t, f) => street(t, f, W(5)) });
  // ---- "because of an octopus."
  L.push({
    id: 'shop: because of him (low arc)', a: W(8), b: W(12), look: SHOP, hand: 0.8, aperture: 0.8,
    cam: (t) => ({ pos: orbit(t, W(8) - 0.2, W(12) + 0.2, S(0, 0, -0.5), 4.1, 16, 3, 0.75, 0.95), tgt: S(0, 1.12, -0.5), fov: 51 }),
    act: (t, f) => {
      f.world.octoShop.set(V(0, 0.22 + hop(t, W(11), 0.4, 0.14), -0.5), t * 1.2, { raise: 1.2, look: 0.3, blink: t > W(9) && t < W(9) + 0.12 });
      f.put('c3', S(-1.55, 0, -1.2), { face: 'laugh', arms: 'up', turn: 0.6 });
      f.put('c4', S(1.5, 0, -1.2), { face: 'laugh', arms: 'up', turn: -0.6 });
    },
  });

  // ---- "It's 1949 in Kobe, Japan. Kihachiro Onitsuka starts a shoe company,"
  const open = (t: number, f: F) => {
    f.put('oni', K(-0.36, hop(t, W(19), 0.4, 0.1), -0.75), { face: t > W(19) ? 'laugh' : 'smile', arms: 'up', armsFrom: 'hips', armsK: ease(t, W(19) - 0.1, 0.3), turn: 0.1 });
    walkTo(f, 'mom', K(-3.2, 0, 0.1), K(-1.5, 0, -0.35), t, W(14), 0.95, { turn: 0.6 });
  };
  L.push({
    id: 'kobe: 1949 (crane down)', a: W(12), b: W(17), look: KOBE, hand: 0.6, aperture: 0, keepMove: true,
    cam: keyPath([
      { t: W(12) - 0.3, pos: K(1.0, 7.0, 5.4), tgt: K(0.4, 5.6, -16), fov: 51 },
      { t: W(13) + 0.3, pos: K(0.9, 5.2, 5.0), tgt: K(0.35, 3.9, -6), fov: 51 },
      { t: W(15), pos: K(0.6, 2.4, 4.6), tgt: K(0.3, 2.0, -1.4), fov: 51 },
      { t: W(17) + 0.4, pos: K(0.4, 1.7, 4.5), tgt: K(0.26, 1.62, -1.0), fov: 51 },
    ]), act: open,
  });
  L.push({ id: 'kobe: his company (arc)', a: W(17), b: W(23), look: KOBE, hand: 0.9, aperture: 0.6, cam: (t) => ({ pos: orbit(t, W(17) - 0.2, W(23) + 0.2, K(-0.2, 0, -0.9), 4.7, 7, -8, 1.45, 1.5), tgt: K(0.12, 1.72, -0.9), fov: 51 }), act: open });
  joinAt(L, 'kobe: 1949', W(17), 0.8);

  // ---- "and his first goal is to make a basketball shoe."
  L.push({
    id: 'work: the drawing (track right)', a: W(23), b: W(33), look: WORK, hand: 0.9, aperture: 0.7,
    cam: glide(W(23) - 0.2, W(33) + 0.2, B(0.35, 1.5, 3.6), B(1.25, 1.6, 3.7), B(0.75, 1.55, -0.9), B(1.2, 1.62, -0.9), 51),
    act: (t, f) => {
      f.world.wip.visible = false;
      f.put('oniw', B(0.52, 0, -1.0), { face: t > W(31) ? 'laugh' : 'determined', arms: 'point', armsFrom: 'hips', armsK: ease(t, W(25), 0.3), turn: 0.6, look: 0.8 });
    },
  });

  // ---- "He shows his design to a high school coach. The coach throws it on the floor"
  const T0 = W(44) + 0.05, T1 = W(48) + 0.04;
  const pitch = (t: number, f: F) => {
    f.world.cheer(t, -1);
    const has = t > W(41) + 0.25;
    const thrown = t > T0;
    f.put('oni', G(-0.6, 0, 0), {
      face: thrown ? (t > W(49) ? 'worried' : 'shock') : 'smile', turn: 0.6, look: 0.8, tilt: t > W(53) ? -0.1 : 0,
      arms: has ? (t > W(49) ? 'belly' : thrown ? 'up' : 'belly') : 'offer', armsFrom: has ? (thrown ? 'belly' : 'offer') : 'belly', armsK: has ? (thrown ? ease(t, T0, 0.2) : ease(t, W(41) + 0.25, 0.25)) : ease(t, W(34) - 0.1, 0.25), prop: has ? undefined : 'shoe',
    });
    const c = G(0.62, 0, -0.1);
    f.put('coach', c, { face: 'angry', turn: 0.6, look: thrown && t < W(52) ? 0 : 0.8, arms: thrown ? 'hips' : has ? 'hang' : 'cross', armsFrom: thrown ? 'hang' : 'cross', armsK: thrown ? ease(t, T0, 0.22) : has ? ease(t, W(41) + 0.25, 0.3) : 1, flip: true });
    f.put('p3', G(-1.5, 0, -1.9), { face: has ? 'shock' : 'neutral', arms: 'down', turn: 0.5, look: 0.7 });
    f.put('p2', G(1.55, 0, -2.0), { face: has ? 'shock' : 'smile', arms: 'belly', turn: -0.5, look: -0.7 });
    // the shoe: in his raised hand, then onto the boards with one small bounce
    const s = f.world.proto;
    if (has) {
      s.visible = true;
      const hand = V(lerp(-0.1, 0.1, ease(t, W(41) + 0.25, 0.3)), lerp(1.0, 1.82, ease(t, W(41) + 0.25, 0.3)), 0.06), land = V(0.0, 0, 0.95);
      if (!thrown) { s.position.copy(hand); s.rotation.set(0, Math.PI / 2, 0.2); }
      else {
        const k = remap(t, T0, T1);
        s.position.copy(hand).lerp(land, k);
        s.position.y = t < T1 ? hand.y * (1 - k * k) : hop(t, T1, 0.3, 0.2) + hop(t, T1 + 0.3, 0.16, 0.05);
        const e = easeInOutSine(remap(t, T0, T1 + 0.3));
        s.rotation.set(0, Math.PI / 2 - 0.35 * e, 0.2 * (1 - e) - Math.PI * 2 * e);
      }
    }
    // his verdict, in a thought cloud
    const b = f.world.sandal, k = ease(t, W(55), 0.25);
    b.visible = k > 0.01;
    b.scale.setScalar(Math.max(0.01, k));
    b.position.set(0.02, 2.36 + 0.03 * Math.sin(t * 3), -0.35);
  };
  L.push({ id: 'gym: the coach (side track)', a: W(33), b: W(42), look: GYM, hand: 0.9, aperture: 0.7, cam: glide(W(33) - 0.2, W(42) + 0.2, G(-0.65, 1.45, 4.5), G(0.0, 1.5, 4.5), G(-0.1, 1.5, -0.1), G(0.04, 1.5, -0.1), 51), act: pitch });
  L.push({ id: 'gym: on the floor (arc down)', a: W(42), b: W(49) + 0.1, look: GYM, hand: 1, aperture: 0.4, cam: (t) => ({ pos: orbit(t, W(42), W(49), G(0.05, 0, 0), 4.6, 2, 13, 1.5, 1.0), tgt: G(0.08, 1.3, 0), fov: 51 }), act: pitch });
  L.push({ id: 'gym: a straw sandal (low arc)', a: W(49) + 0.1, b: W(58), look: GYM, hand: 0.9, aperture: 0.3, cam: (t) => ({ pos: orbit(t, W(49), W(58) + 0.2, G(0.05, 0, 0), 4.9, 13, -6, 1.0, 1.15), tgt: G(0.05, 1.36, 0), fov: 51 }), act: pitch });
  joinAt(L, 'gym: the coach', W(42), 0.7);
  joinAt(L, 'gym: the coach', W(49) + 0.1, 0.7);

  // ---- "But one night, while eating his mom's octopus and cucumber salad, Onitsuka notices something."
  const eat = (t: number, f: F) => {
    const see = t > W(70) - 0.05;
    f.put('oni', D2(0.58, SEAT, -0.98), { face: t > W(78) ? 'smile' : see ? 'shock' : 'smile', arms: 'raise', prop: undefined, turn: see ? -0.35 : 0.4, look: see ? -0.8 : 0.5, tilt: see ? -0.06 : 0, flip: true });
    f.put('mom', D2(-0.6, SEAT + 0.04, -0.98), { face: t > W(78) ? 'neutral' : 'laugh', arms: 'belly', turn: 0.4, look: 0.7 });
  };
  /** the morsel and its chopsticks: in his hand at the table, then up at the lens */
  const morsel = (f: F, t: number, p: THREE.Vector3, s: number) => { f.world.bite.g.visible = true; f.world.bite.g.position.copy(p); f.world.bite.g.scale.setScalar(s); f.world.bite.set(t); };
  L.push({
    id: 'dinner: the salad (arc)', a: W(58), b: W(69), look: DINNER, hand: 0.9, aperture: 0.5,
    cam: (t) => ({ pos: orbit(t, W(58) - 0.2, W(69) + 0.2, D2(0, 0, -0.3), 4.1, -13, 4, 1.75, 1.6), tgt: D2(0, 0.82, -0.3), fov: 51 }),
    act: (t, f) => { eat(t, f); morsel(f, t, V(0.80, 1.38, -0.88), 0.9); },
  });
  L.push({
    id: 'dinner: he notices (arc)', a: W(69), b: W(72), look: DINNER, hand: 0.8, aperture: 0.9,
    cam: (t) => ({ pos: orbit(t, W(69) - 0.3, W(72) + 0.3, D2(0.62, 0, -0.9), 3.0, 0, -9, 1.35, 1.25), tgt: D2(0.66, 0.92, -0.9), fov: 50 }),
    act: (t, f) => { eat(t, f); morsel(f, t, V(0.80, 1.38, -0.88), 0.9); },
  });
  // ---- "The octopus has tiny suction cups."
  L.push({
    id: 'dinner: suction cups (insert, arc)', a: W(72), b: W(78), look: DINNER, hand: 0.5, aperture: 0.7, keepMove: true,
    cam: (t) => ({ pos: orbit(t, W(72) - 0.2, W(78) + 0.2, D2(0.3, 0, 0.35), 0.98, -13, -1, 1.16, 1.12), tgt: D2(0.3, 1.0, 0.35), fov: 50 }),
    act: (t, f) => { eat(t, f); f.put('oni', D2(0.26, SEAT - 0.2, -1.1), { face: 'shock', arms: 'down', turn: 0, look: 0 }); f.hideWho('mom'); morsel(f, t, V(0.3, 1.13, 0.35), 0.9); },
  });
  // ---- "What if a basketball shoe"
  L.push({
    id: 'dinner: the idea (pull back)', a: W(78), b: W(83), look: DINNER, hand: 0.8, aperture: 0.3,
    cam: (t) => ({ pos: orbit(t, W(78) - 0.2, W(83) + 0.2, D2(0.25, 0, -0.9), 3.8, 9, -3, 1.45, 1.55), tgt: D2(0.2, 1.28, -0.9), fov: 51 }),
    act: (t, f) => {
      eat(t, f); f.hideWho('mom'); morsel(f, t, V(0.80, 1.38, -0.88), 0.9);
      f.world.idea.visible = true; f.world.idea.scale.setScalar(Math.max(0.01, ease(t, W(79), 0.25))); f.world.idea.position.set(-0.16, 1.9 + 0.02 * Math.sin(t * 3), -0.85);
    },
  });
  joinAt(L, 'dinner: the salad', W(69), 0.8);
  // ---- "could grip the court like that?" (he pictures it: nobody can shove this player)
  L.push({
    id: 'gym: the daydream (arc)', a: W(83), b: W(89), look: GYM, hand: 0.9, aperture: 0.4,
    cam: (t) => ({ pos: orbit(t, W(83) - 0.2, W(89) + 0.2, G(0.16, 0, -0.3), 5.6, -10, 2, 1.1, 1.3), tgt: G(0.16, 1.25, -0.3), fov: 51 }),
    act: (t, f) => {
      f.world.cheer(t, 1);
      const sh = 0.03 * Math.sin(t * 22);
      f.world.octoGym.set(V(-0.32, 0, -0.4), t, { raise: 0.8, look: 0.8, s: 0.9 });
      f.put('p4', G(1.22 + sh, 0, -0.1), { face: 'angry', arms: 'grope', turn: -0.7, look: -0.8, phase: t * 0.7, walk: t * 2.1, roll: 0.3 });
    },
  });

  // ---- "So he builds a shoe inspired by octopus suckers."
  const build = (t: number, f: F, tip: number) => {
    f.world.wip.visible = true;
    f.world.wip.rotation.set(tip, lerp(1.2, 0.3, remap(tip, 0.25, 0.95)) + 0.25 * Math.sin(t * 1.3), 0);
    f.put('oniw', B(-0.42, 0, -0.62), { face: 'determined', arms: 'hammer', phase: t * 2.0, turn: 0.5, look: 0.6 });
  };
  L.push({ id: 'work: he builds it (arc)', a: W(89), b: W(94), look: WORK, hand: 0.9, aperture: 0.8, cam: (t) => ({ pos: orbit(t, W(89) - 0.2, W(94) + 0.2, B(0, 0, -0.3), 4.0, -7, -15, 1.55, 1.65), tgt: B(0.02, 1.28, -0.3), fov: 51 }), act: (t, f) => build(t, f, 0.25) });
  L.push({ id: 'work: the sole (insert, arc)', a: W(94), b: W(98), look: WORK, hand: 0.5, aperture: 0.6, keepMove: true, cam: (t) => ({ pos: orbit(t, W(94) - 0.2, W(98) + 0.2, B(0.36, 0, 0.12), 1.35, -6, 12, 1.75, 1.7), tgt: B(0.36, 1.33, 0.12), fov: 50 }), act: (t, f) => build(t, f, lerp(0.25, 0.95, easeInOutSine(remap(t, W(94) - 0.3, W(95) + 0.2)))) });
  joinAt(L, 'work: he builds', W(94), 0.8);

  // ---- "And it works. A little too well."
  /** a pair of 3D shoes (i = 0..2) planted on the court under a player in socks */
  const pair = (f: F, i: number, x: number, z: number, ry = 0) => { for (const k of [0, 1]) { const s = f.world.stuck[i * 2 + k]; const o = V(k ? 0.105 : -0.105, 0, 0).applyAxisAngle(V(0, 1, 0), Math.abs(ry) > 1 ? 0 : ry); s.visible = true; s.position.set(x + o.x * (Math.abs(ry) > 1 ? 1.7 : 1), 0, z + 0.05 + (Math.abs(ry) > 1 ? k * 0.12 : 0)); s.rotation.set(0, Math.abs(ry) > 1 ? ry : ry + (k ? 0.45 : -0.45), 0); } };
  const works = (t: number, f: F) => {
    f.world.cheer(t, t > W(101) ? 0.2 : 1);
    pair(f, 0, 0, 0);
    const tug = t > W(101) + 0.05;
    const pull = tug ? Math.sin((t - W(101)) * 9) : 0;
    f.put('p1', G(0, tug ? 0.02 * Math.abs(pull) : 0, 0), { face: tug ? 'worried' : 'laugh', arms: tug ? 'flail' : 'up', phase: t * 0.5, barefoot: true, squash: tug ? 1 + 0.07 * Math.abs(pull) : 1, roll: 0.16 * pull });
    f.put('p2', G(-1.0, 0, -0.8), { face: tug ? 'shock' : 'laugh', arms: tug ? 'belly' : 'up', turn: 0.5, look: 0.7 });
    f.put('p4', G(1.0, 0, -0.8), { face: tug ? 'shock' : 'smile', arms: 'hips', turn: -0.5, look: -0.7 });
  };
  L.push({ id: 'gym: it works (arc)', a: W(98), b: W(101), look: GYM, hand: 0.9, aperture: 0.6, cam: (t) => ({ pos: orbit(t, W(98) - 0.2, W(101) + 0.2, G(0, 0, -0.1), 5.3, 9, 3, 1.25, 1.15), tgt: G(0, 1.3, -0.1), fov: 51 }), act: works });
  L.push({ id: 'gym: too well (tilt down)', a: W(101), b: W(105), look: GYM, hand: 0.9, aperture: 0.6, keepMove: true, cam: (t) => ({ pos: orbit(t, W(101) - 0.2, W(105) + 0.2, G(0, 0, 0), 5.0, 3, -7, 1.1, 0.7), tgt: G(0, lerp(1.25, 1.1, easeInOutSine(remap(t, W(101), W(104)))), 0), fov: 51 }), act: works });
  joinAt(L, 'gym: it works', W(101) + 0.05, 0.7);

  // ---- "When players try to stop, the shoes stop, but the players keep going."
  const TS = W(111) - 0.02, FLY = W(113) + 0.02, SPD = 3.0;
  const run = (t: number, f: F) => {
    f.world.cheer(t, 0.6);
    const x0 = 0;
    if (t < TS) f.put('p1', G(x0 + (t - TS) * SPD, 0, 0.1), { face: t > W(107) ? 'determined' : 'smile', arms: 'batup', phase: t * 1.3, turn: 0.7, look: 0.8, walk: ((t - TS) * SPD) / 1.15, roll: -0.12 });
    else {
      pair(f, 0, x0, 0.1, Math.PI / 2);
      if (t < FLY) f.put('p1', G(x0, 0.02, 0.1), { face: 'shock', arms: 'flail', phase: t * 0.8, turn: 0.7, look: 0.8, barefoot: true, squash: 1 + 0.1 * remap(t, TS, FLY), roll: -0.12 - 0.62 * easeInOutSine(remap(t, TS, FLY)) });
      else {
        const k = remap(t, FLY, W(117) + 0.1), q = 1 - (1 - k) * (1 - k) * 0.4 - 0.6 * (1 - k);
        f.put('p1', G(x0 + 1.2 * q, 0.02 + 0.26 * k + 0.75 * Math.sin(Math.PI * k), 0.1), { face: 'shock', arms: 'up', turn: 0.6, look: 0.8, barefoot: true, walk: k < 1 ? t * 2.4 : undefined, roll: -0.74 - 0.78 * easeInOutSine(Math.min(1, k * 1.3)) });
      }
    }
    walkTo(f, 'p4', G(-4.6, 0, -1.6), G(-0.9, 0, -1.6), t, W(105) - 0.6, 1.9, { turn: 0.7, face: 'neutral' });
    f.put('coach', G(0.85, 0, -2.3), { face: t > FLY ? 'shock' : 'neutral', arms: t > FLY ? 'up' : 'cross', turn: t > FLY ? 0.6 : -0.6, look: t > FLY ? 0.8 : -0.8 });
  };
  L.push({
    id: 'gym: the shoes stop (side track)', a: W(105), b: W(118), look: GYM, hand: 0.9, aperture: 0.3, keepMove: true,
    cam: keyPath([
      { t: W(105) - 0.3, pos: G(-3.7, 1.2, 4.4), tgt: G(-3.5, 1.12, 0), fov: 51 },
      { t: W(108), pos: G(-1.7, 1.15, 4.4), tgt: G(-1.55, 1.12, 0), fov: 51 },
      { t: W(110), pos: G(0.15, 1.1, 4.5), tgt: G(0.2, 1.1, 0), fov: 51 },
      { t: W(113), pos: G(0.95, 1.1, 5.6), tgt: G(0.95, 1.1, 0), fov: 51 },
      { t: W(115), pos: G(1.4, 1.2, 6.6), tgt: G(1.4, 1.1, 0), fov: 51 },
      { t: W(118) + 0.3, pos: G(1.5, 1.3, 7.2), tgt: G(1.45, 1.1, 0), fov: 51 },
    ]), act: run,
  });
  // ---- "They're falling all over the court."
  L.push({
    id: 'gym: all over the court (crane up)', a: W(118), b: W(124), look: GYM, hand: 0.7, aperture: 0, keepMove: true,
    cam: keyPath([
      { t: W(118) - 0.3, pos: G(-0.3, 2.3, 6.0), tgt: G(-0.1, 0.8, -0.6), fov: 51 },
      { t: W(121), pos: G(0, 3.4, 6.2), tgt: G(0, 0.35, -0.7), fov: 51 },
      { t: W(124) + 0.3, pos: G(0.25, 4.2, 6.4), tgt: G(0, 0.1, -0.7), fov: 51 },
    ]),
    act: (t, f) => {
      f.world.cheer(t, 0.2);
      const fall = (who: Who, i: number, x: number, z: number, side: number, t0: number) => {
        const k = remap(t, t0, t0 + 0.42), e = k * k * (3 - 2 * k);
        if (i < 3) pair(f, i, x, z);
        const bounce = hop(t, t0 + 0.42, 0.22, 0.1);
        f.put(who, G(x + side * (0.16 * (i < 3 ? 1 : 0) + 0.3 * e), 0.27 * e + 0.25 * Math.sin(Math.PI * k) + bounce, z), { face: k > 0.98 ? 'worried' : 'shock', arms: 'up', turn: side * 0.5, barefoot: i < 3, walk: k < 1 ? t * 2 : undefined, roll: -side * (0.1 + 1.4 * e) });
      };
      fall('p1', 0, -0.95, 0.95, 1, W(118) - 0.5);
      fall('p4', 1, 1.05, 0.05, -1, W(119) - 0.02);
      fall('p2', 2, -0.35, -0.85, 1, W(120));
      fall('p5', 3, 0.5, -1.75, -1, W(121) - 0.05);
      fall('p3', 4, -1.15, -2.3, -1, W(121) + 0.1);
    },
  });

  // ---- "So Onitsuka makes the suction cups shallower,"
  L.push({
    id: 'work: shallower (arc)', a: W(124), b: W(131), look: WORK, hand: 0.9, aperture: 0.5,
    cam: (t) => ({ pos: orbit(t, W(124) - 0.2, W(131) + 0.2, B(-1.4, 0, -1.1), 5.1, 9, 1, 1.5, 1.6), tgt: B(-1.38, 1.55, -1.1), fov: 51 }),
    act: (t, f) => {
      f.world.wip.visible = true; f.world.wip.rotation.set(0.3, 0, 0);
      f.world.cut.set({ d: Math.round(40 * (1 - easeInOutSine(remap(t, W(126), W(130) + 0.1)))) / 40 });
      f.put('oniw', B(-0.62, 0, -0.85), { face: t > W(130) ? 'laugh' : 'determined', arms: 'point', turn: 0.6, look: 0.8, flip: true });
    },
  });

  // ---- "giving players just enough grip to stop without falling over."
  const STOP = W(137) + 0.02;
  const team = (t: number, f: F) => {
    f.world.cheer(t, 1);
    if (t < STOP) f.put('p3', G(0.1 + (t - STOP) * 2.5, 0, 0.1), { face: 'determined', arms: 'batup', phase: t * 1.3, turn: 0.7, look: 0.8, walk: ((t - STOP) * 2.5) / 1.1, roll: -0.1 });
    else {
      const w = t - STOP;
      f.put('p3', G(0.1 + 0.12 * (1 - Math.exp(-w * 9)), hop(t, W(139), 0.35, 0.12), 0.1), { face: t > W(138) ? 'laugh' : 'determined', arms: t > W(138) ? 'up' : 'shrug', armsFrom: t > W(138) ? 'shrug' : 'batup', armsK: t > W(138) ? ease(t, W(138), 0.2) : ease(t, STOP, 0.15), turn: 0.3, roll: -0.34 * Math.exp(-w * 5) * Math.cos(w * 11) });
    }
    f.put('oni', G(1.2, 0, -1.1), { face: t > W(138) ? 'laugh' : 'smile', arms: t > W(138) ? 'up' : 'belly', turn: -0.5, look: -0.7 });
    // the winners' corner
    const P = COURT.podium, on = t > W(143);
    const j = (k: number) => (on ? 0.09 * Math.abs(Math.sin(t * 6 + k)) : 0);
    f.put('p1', G(P - 0.52, 0.24 + j(0), -1.4), { face: 'laugh', arms: 'up', turn: 0.2 });
    f.put('p2', G(P + 0.52, 0.24 + j(1.2), -1.4), { face: 'laugh', arms: 'up', turn: -0.2 });
    f.put('coach', G(P + 1.1, 0, -1.0), { face: 'laugh', arms: 'up', turn: -0.4 });
    f.put('p4', G(P - 1.1, 0, -1.0), { face: 'smile', arms: 'belly', turn: 0.4 });
    f.world.confetti(on ? t : null);
  };
  L.push({
    id: 'gym: just enough grip (side track)', a: W(131), b: W(141), look: GYM, hand: 0.9, aperture: 0.4, keepMove: true,
    cam: keyPath([
      { t: W(131) - 0.3, pos: G(-3.7, 1.25, 4.4), tgt: G(-3.55, 1.25, 0), fov: 51 },
      { t: W(134), pos: G(-1.2, 1.25, 4.4), tgt: G(-1.1, 1.25, 0), fov: 51 },
      { t: W(137), pos: G(0.3, 1.25, 4.4), tgt: G(0.36, 1.25, 0), fov: 51 },
      { t: W(141) + 0.4, pos: G(0.7, 1.3, 4.5), tgt: G(0.55, 1.27, 0), fov: 51 },
    ]), act: team,
  });
  // ---- "Soon, a high school team wins a championship wearing his shoes."
  L.push({
    id: 'gym: champions (pull back)', a: W(141), b: W(152), look: GYM, hand: 0.9, aperture: 0, keepMove: true,
    cam: keyPath([
      { t: W(141) - 0.4, pos: G(3.4, 1.35, 3.2), tgt: G(4.3, 1.5, -1.2), fov: 51 },
      { t: W(145), pos: G(4.4, 1.4, 4.7), tgt: G(COURT.podium, 1.6, -1.2), fov: 51 },
      { t: W(152) + 0.3, pos: G(5.0, 1.5, 5.4), tgt: G(COURT.podium, 1.62, -1.2), fov: 51 },
    ]), act: team,
  });
  joinAt(L, 'gym: just enough', W(141) + 0.2, 1.0);

  // ---- "That little shoe company would eventually become ASICS."
  L.push({
    id: 'hq: the little shop, the tower (crane up)', a: W(152), b: W(160), look: HQ, hand: 0.6, aperture: 0, keepMove: true,
    cam: keyPath([
      { t: W(152) - 0.3, pos: H(0.5, 1.6, 3.2), tgt: H(0.1, 1.75, -2.4), fov: 51 },
      { t: W(155), pos: H(0.4, 2.2, 4.8), tgt: H(0.05, 2.5, -3), fov: 51 },
      { t: W(158), pos: H(0.1, 5.2, 10.2), tgt: H(0, 7.6, -7), fov: 51 },
      { t: W(159) + 0.15, pos: H(-0.2, 6.4, 12.4), tgt: H(0, 9.1, -8), fov: 51 },
      { t: W(160) + 0.3, pos: H(-0.7, 6.7, 12.9), tgt: H(0, 9.2, -8), fov: 51 },
    ]),
    act: (t, f) => {
      f.put('oni', H(-0.4, 0, -0.75), { face: 'smile', arms: 'hips', turn: 0.2 });
      f.put('c5', H(2.2, 0, 0.2), { face: 'smile', arms: 'belly', turn: -0.5 });
      void t;
    },
  });
  // ---- "And its original brand, Onitsuka Tiger, is now one of Japan's most recognizable sneaker brands."
  L.push({ id: 'ginza: the brand tonight (side track)', a: W(160), b: W(166), look: GINZA, hand: 0.9, aperture: 0.3, cam: glide(W(160) - 0.2, W(166) + 0.2, Z(-0.5, 1.5, 5.0), Z(0.2, 1.55, 5.0), Z(-0.1, 2.0, -2.6), Z(0.05, 2.0, -2.6), 51), act: (t, f) => street(t, f, W(160) + 0.3) });
  L.push({
    id: 'ginza: the whole front (crane up, back)', a: W(166), b: W(175), look: GINZA, hand: 0.7, aperture: 0, keepMove: true,
    cam: keyPath([
      { t: W(166) - 0.4, pos: Z(0.2, 1.6, 5.0), tgt: Z(0.05, 2.0, -2.6), fov: 51 },
      { t: W(170), pos: Z(0.2, 2.2, 6.3), tgt: Z(0, 2.7, -4.4), fov: 51 },
      { t: W(175) + 0.3, pos: Z(-0.5, 2.7, 7.0), tgt: Z(0, 3.1, -4.4), fov: 51 },
    ]), act: (t, f) => street(t, f, W(160) + 0.3),
  });
  joinAt(L, 'ginza: the brand', W(166), 0.8);

  // ---- "All because one guy looked at his dinner and thought,"
  L.push({
    id: 'dinner: one guy (arc)', a: W(175), b: W(185), look: DINNER, hand: 0.9, aperture: 0.6,
    cam: (t) => ({ pos: orbit(t, W(175) - 0.2, W(185) + 0.2, D2(0.0, 0, -0.5), 4.0, 16, 4, 1.7, 1.5), tgt: D2(-0.02, 0.86, -0.5), fov: 51 }),
    act: (t, f) => {
      const th = t > W(183);
      f.put('oni', D2(0.28, SEAT, -0.98), { face: th ? 'smug' : 'neutral', arms: 'raise', turn: th ? -0.35 : 0.1, look: th ? -0.8 : 0.2, tilt: 0.06, flip: true });
      f.put('mom', D2(-0.72, SEAT + 0.04, -1.0), { face: 'smile', arms: 'belly', turn: 0.5, look: 0.9 });
      morsel(f, t, V(0.50, 1.38, -0.88), 0.9);
    },
  });
  // ---- "I'd wear that." (lands exactly on frame 0's picture)
  L.push({ id: "shop: I'd wear that (arc into frame 0)", a: W(185), b: DURATION + 0.1, look: SHOP, hand: 0, aperture: 0.6, keepMove: true, cam: (t) => octoCam(t, W(185) - 0.2, DURATION, -14, -4), act: octo });
  return L;
}

const rest = (w: OctWorld) => {
  for (const o of [w.octoShop.g, w.octoGym.g, w.proto, w.sandal, w.bite.g, w.idea, ...w.stuck]) o.visible = false;
  w.wip.visible = true;
  w.ball.position.set(-1.35, 0.125, 0.7);
  w.confetti(null);
  w.cut.set({ d: 1 });
};
/** every change of place fades here: this film is a tale through the years */
const faded = () => shots().map((s, i, all) => ({ ...s, dissolve: i > 0 && s.look.place !== all[i - 1].look.place }));

export const film: FilmDef = {
  id: 'Film', duration: DURATION, words: WORDS, bursts: [], captions: { lead: -0.01 },
  create: (canvas, o) => new Film<Who, OctWorld>(canvas, o, { places: P, cast: CAST, world: buildWorld, rest, shots: faded }),
};
