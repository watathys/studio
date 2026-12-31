// The sample: why nobody comes to the shop any more, and what to do about it.
import { easeInOutSine, lerp, remap } from '../../core/util';
import { playFlat, type FlatShot } from '../../flat/engine';
import { talk } from '../../flat/talk';
import { layer, LOOK, person, place, prop, stepped, up, type Plate, type View } from '../../look';
import type { FilmDef } from '../../types';

const words = talk([['Your best customers', 0.2, 1.2], ['just left.', 1.25, 1.95], ['And you never', 2.75, 3.5], ['asked them why.', 3.55, 4.5], ['So make a list,', 5.15, 6.1], ['and ask every one.', 6.2, 7.2], ['Some of them', 7.75, 8.4], ['will come back.', 8.45, 9.4]]);
const sit = (t: number, a: number, b: number): number => easeInOutSine(remap(stepped(t), a, b));

const shots: FlatShot<Plate>[] = [
  { id: 'shop: where is everyone', a: 0, b: 2.55, draw({ page: c }, t, s, k) {
    const v: View = { x: lerp(500, 575, easeInOutSine(k)), y: 960, zoom: 1.04 + 0.05 * k };
    place(c, v, 'shop', { sign: ['WHERE IS', 'EVERYONE?'], write: remap(s, 0.5, 1.2), t });
    layer(c, v, 1, () => person(c, 'shopkeeper', { x: 330, y: 1580, h: 930, pose: 'hips', then: 'shrug', k: sit(s, 1.15, 1.45), face: s > 1.15 ? 'worried' : 'neutral', look: s < 0.55 ? -1 : 1, facing: 1, crouch: 0.12 * Math.sin(Math.PI * remap(stepped(s), 1.05, 1.5)) }, t));
  } },
  { id: 'home: she has moved on', a: 2.55, b: 4.95, enter: { time: 0.7 }, draw({ page: c }, t, s, k) {
    const v: View = { x: lerp(590, 520, k), y: lerp(930, 950, k), zoom: 1.1 }, tap = Math.sin(stepped(s) * 9) * 5;
    place(c, v, 'living_room', { light: 'night', land: (s + 0.2) / 0.55, t });
    layer(c, v, 1, () => person(c, 'neighbour', { x: 440, y: 1610, h: 1010, face: s > 1.3 ? 'smug' : 'deadpan', facing: 1, look: 1, hand: [690, 1010 + tap], holds: 'phone', tilt: 0.05, light: 'day' }, t));
  } },
  { id: 'wall: make a list', a: 4.95, b: 7.5, enter: { time: 0.7, how: 1 }, draw({ page: c }, t, s, k) {
    const v: View = { x: lerp(500, 580, easeInOutSine(k)), y: 950, zoom: 1.04 }, w = remap(s, 0.35, 1.25);
    place(c, v, 'idea_wall', { sign: ['1. MAKE', 'A LIST'], write: w, t });
    layer(c, v, 1, () => { prop(c, 'paper_stack', 900, 1600, { s: 1.5 }); person(c, 'editor', { x: 330, y: 1585, h: 790, facing: 1, face: s > 1.7 ? 'happy' : 'thinking', hand: s > 1.7 ? [600, 1010] : [lerp(500, 600, w) + 30 * Math.sin(stepped(s) * 11) * (w > 0 && w < 1 ? 1 : 0), lerp(960, 850, w)], holds: 'marker', talk: s > 1.2 && s < 2.2 }, t); });
  } },
  { id: 'shop: they come back', a: 7.5, b: 10, enter: { time: 0.7, how: 3 }, draw({ page: c }, t, s, k) {
    const v: View = { x: lerp(560, 530, k), y: lerp(975, 955, k), zoom: lerp(1.12, 1.03, easeInOutSine(k)) }, q = stepped(s), go = (from: number, to: number, a: number, b: number): [number, number | null] => { const u = easeInOutSine(remap(q, a, b)), x = lerp(from, to, u); return [x, u > 0 && u < 1 ? Math.abs(x - from) : null]; };
    place(c, v, 'shop', { light: 'golden', sign: ['WELCOME', 'BACK'], t });
    const [ax, aw] = go(1500, 800, 0.1, 1.25), [bx, bw] = go(1650, 985, 0.3, 1.5);
    layer(c, v, 0.97, () => { person(c, 'grandmother', { x: bx, y: 1530, h: 790, facing: -1, face: 'happy', walk: bw, news: true, light: 'golden' }, t); });
    layer(c, v, 1, () => {
      person(c, 'shopkeeper', { x: 270, y: 1590, h: 860, facing: 1, pose: 'chest', then: 'open', k: sit(s, 0.7, 1), face: s > 0.6 ? 'joy' : 'surprised', crouch: 0.16 * Math.sin(Math.PI * remap(q, 0.6, 1)), talk: s > 1.5 && s < 2.1 }, t);
      person(c, 'neighbour', { x: ax, y: 1600, h: 800, facing: -1, face: 'happy', pose: 'rest', then: 'wave', k: sit(s, 1.1, 1.4), walk: aw }, t);
    });
    layer(c, v, 1.12, () => person(c, 'kid', { x: 545, y: up((s - 0.5) / 0.4, 1700), h: 860, facing: 1, look: -1, face: 'excited', pose: 'raise' }, t));
  } },
];
export const film: FilmDef = { id: 'Film', duration: 10, words, create: (canvas, o) => playFlat(canvas, o, { style: LOOK, shots, words }) };
