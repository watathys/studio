// SAMPLE: four shots that show how things are held, sat on and filmed. Replace the cast and every shot with your own.
import * as THREE from 'three';
import { ease, glide, orbit, type Shot } from '../../engine/camera';
import type { CastSpec } from '../../engine/cast';
import { Film, voiceClock } from '../../engine/stage';
import { lerp } from '../../engine/util';
import type { FilmDef } from '../../types';
import { buildWorld, P, rest, TABLE, type Made } from './world';
import words from './words.json';

const { WORDS, W, DURATION } = voiceClock(words);
type F = Film<Who, Made>;

const CAST = {
  ann: { body: '#e8a83a', shirt: '#ffffff', hat: 'none', hatColor: '#222', hair: '#8a3a22', hairStyle: 'bun', height: 1.62, headW: 1.0, headH: 1.05, headShape: 'egg', blush: true, trousers: '#3a4a7a', seed: 3 },
  bo: { body: '#2f7a6a', shirt: '#f6eeda', hat: 'none', hatColor: '#222', hair: '#5a5058', hairStyle: 'side', mustache: true, glasses: '#2a2a34', height: 1.8, headW: 1.18, headH: 0.98, headShape: 'square', belly: 0.4, seed: 4 },
} satisfies Record<string, CastSpec>;
type Who = keyof typeof CAST;

const K = P.at('kitchen'), S = P.at('street');
const KITCHEN = P.room('kitchen'), MORNING = P.day('kitchen'), STREET = P.out('street');
const up = (p: THREE.Vector3, x: number, y: number, z: number) => p.clone().add(new THREE.Vector3(x, y, z));

function shots(): Shot<F>[] {
  const L: Shot<F>[] = [];
  // sitting at a table, a phone in one hand: move the prop first, then give the hand the place it is held at
  L.push({
    id: 'kitchen: a message', a: 0, b: W(6), look: KITCHEN, aperture: 1.5, hand: 0.9,
    cam: (t) => ({ pos: orbit(t, 0, W(6), K(-0.3, 0, -0.4), 3.0, -8, 6, 1.35, 1.3), tgt: K(-0.3, 1.12, -0.4), fov: 48 }),
    act: (t, f) => {
      const see = t > W(3), p = K(-0.08, 1.02 + 0.02 * Math.sin(t * 2), -0.12);
      f.world.phone.set(p, [-0.25, -0.5, 0.05], 1, ease(t, 0, 1.5));
      f.put('ann', K(-0.45, -0.05, -0.64), { face: see ? 'laugh' : 'neutral', turn: 0.45, look: 0.8, tilt: see ? 0.08 * Math.sin(t * 14) : 0.05, hands: { r: f.grip('ann', f.world.phone, 1), l: K(-0.68, TABLE + 0.04, -0.12) } });
    },
  });
  // both hands on one thing, and a second person who reacts
  L.push({
    id: 'kitchen: the diary', a: W(6), b: W(12), look: MORNING, aperture: 1.2, hand: 0.8,
    cam: glide(W(6), W(12), K(0.7, 1.3, 3.3), K(0.2, 1.35, 3.3), K(0.15, 1.2, -0.3), K(0.05, 1.2, -0.3), 50),
    act: (t, f) => {
      const b = K(-0.35, lerp(0.9, 1.0, ease(t, W(7), 0.4)), 0.0);
      f.world.book.mid(b, [Math.PI / 2 - 0.2, 0, 0.04 * Math.sin(t * 3)], 1);
      f.put('ann', K(-0.35, 0, -0.42), { face: 'smile', turn: 0.3, look: 0.7, hands: { l: up(b, -0.17, -0.03, 0.05), r: up(b, 0.17, -0.03, 0.05) } });
      f.put('bo', K(0.5, 0, -0.6), { face: t > W(9) ? 'shock' : 'neutral', turn: -0.5, look: -0.9, arms: t > W(9) ? 'up' : 'hips', armsFrom: 'hips', armsK: ease(t, W(9), 0.25) });
    },
  });
  // close on a screen: no person, one big hand, the thumb's tip where it taps. Under 1 m away stays close; 1 to 2.6 m is moved back to 2.6
  L.push({
    id: 'street: she taps', a: W(12), b: W(16), look: STREET, aperture: 0.7, hand: 0.7,
    cam: (t) => ({ pos: orbit(t, W(12), W(16), S(0.5, 0, 1.4), 0.93, 7, -6, 1.34, 1.3), tgt: S(0.5, 1.18, 1.4), fov: 48 }),
    act: (t, f) => {
      const tap = ease(t, W(14) - 0.25, 0.25);
      f.world.phone.set(S(0.47, 1.28, 1.4), [-0.12, 0, 0.03], 1.5, ease(t, W(14), 0.6));
      f.bigHand('ann', f.world.phone, [lerp(0.05, 0.02, tap), lerp(-0.1, -0.06, tap), lerp(0.05, 0.02, tap)]);
    },
  });
  // walking side-on, the camera beside her
  L.push({
    id: 'street: home', a: W(16), b: DURATION, look: STREET, dissolve: true, aperture: 1.2, hand: 1,
    cam: (t) => { const x = lerp(-1.6, 1.0, (t - W(16)) / (DURATION - W(16))); return { pos: S(x + 0.3, 1.3, 3.6), tgt: S(x, 1.15, 0), fov: 50 }; },
    act: (t, f) => {
      const x = lerp(-1.6, 1.0, (t - W(16)) / (DURATION - W(16)));
      f.put('ann', S(x, 0, 0), { face: 'smile', turn: 0.6, look: 0.6, walk: x / 0.9, arms: 'down' });
    },
  });
  return L;
}

export const film: FilmDef = {
  id: 'Film', duration: DURATION, words: WORDS, bursts: [], captions: { lead: -0.01 },
  create: (canvas, o) => new Film<Who, Made>(canvas, o, { places: P, cast: CAST, world: buildWorld, rest, shots }),
};
