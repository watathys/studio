// The sample: why your clock agrees with everybody else's.
import { easeInOutSine, lerp, remap, smoothstep } from '../../core/util';
import { playFlat, type FlatShot } from '../../flat/engine';
import type { C2, P } from '../../flat/pen';
import { talk } from '../../flat/talk';
import { arrow, big, burst, clock, ground, headline, INK, label, land, layer, LOOK, mapped, person, photo, pin, ring, scrap, stepped, sway, tape, thrown, torn, track, train, up, type Plate, type View, type Who } from '../../look';
import type { FilmDef } from '../../types';

const words = talk([['Every town used to have', 0.15, 1.35], ['its own time.', 1.4, 2.35], ['Noon in Boston', 2.95, 3.8], ['was 11:48 in New York.', 3.85, 5.25], ['Then came the trains.', 5.6, 6.8], ['So in 1883, they changed', 7.25, 8.6], ['every single clock.', 8.65, 9.6]]);
const MASTER: Who = { wear: 'suit', cloth: 0.2, trousers: 0.13, hair: 'short', beard: 'moustache', hat: 'cap', accent: INK.red, hairTone: 0.1 };
const flap = (t: number): number => [0, 0.8, 0.3, 1, 0.5, 0.9][Math.floor(t * 10) % 6];

// real places: [longitude, latitude]
const BOSTON: P = [-71.06, 42.36], NEW_YORK: P = [-74, 40.72];
const COAST: P[] = [[-66.6, 47.5], [-67, 44.85], [-68.3, 44.25], [-69.1, 44], [-69.8, 43.75], [-70.55, 43.2], [-70.8, 42.85], [-70.62, 42.64], [-71, 42.35], [-70.68, 42.02], [-70.52, 41.78], [-70.05, 41.78], [-70.05, 42.02], [-70.22, 42.08], [-69.96, 41.9], [-69.97, 41.67], [-70.65, 41.54], [-71.2, 41.5], [-71.38, 41.8], [-71.5, 41.38], [-72.4, 41.28], [-73.2, 41.14], [-73.75, 40.92], [-74, 40.72], [-74.05, 40.45], [-74.1, 39.75], [-74.9, 38.95], [-75.5, 39.5], [-75.1, 38.6], [-75.8, 37], [-86, 37], [-86, 47.5]], LONG_ISLAND: P[] = [[-74.02, 40.6], [-73.5, 40.59], [-72.5, 40.84], [-71.88, 41.07], [-72.4, 41.06], [-72.9, 40.96], [-73.72, 40.84]];

const shots: FlatShot<Plate>[] = [
  { id: 'town: the tower rises', a: 0, b: 2.6, draw({ page: c }, t) {
    const s = stepped(t), k = easeInOutSine(t / 2.7), v: View = { x: 540, y: lerp(1090, 800, k), zoom: lerp(1, 1.16, k) }, open = smoothstep(-0.5, 0.75, s);
    layer(c, v, 0.35, () => ground(c, 'sky', 60 * k, -260)); layer(c, v, 0.5, () => { photo(c, 'cloud', 210 + t * 14, 560, 210); photo(c, 'cloud', 900 - t * 10, 330, 170, { flip: true }); });
    layer(c, v, 0.75, () => { torn(c, -1500, lerp(520, 40, open), 'night', { seed: 3 }); torn(c, lerp(640, 1010, open), null, 'night', { seed: 8 }); });
    layer(c, v, 0.9, () => { photo(c, 'houses', 130, up(s / 0.5 + 0.35, 1560), 430, { rot: sway(1, t, 0.004) }); photo(c, 'houses', 960, up(s / 0.5 + 0.25, 1540), 400, { flip: true, rot: sway(2, t, 0.004) }); });
    layer(c, v, 1, () => {
      photo(c, 'hall', 540, up(s / 0.55 + 0.42, 1700), 1330, { rot: sway(4, t, 0.003) });
      ring(c, 541, 687, 74, 80, remap(t, 1.5, 1.95), { w: 9 });
    });
    // every town its own: clocks that do not agree
    for (const [i, x, y, r, time] of [[0, 210, 610, 118, 722], [1, 868, 560, 104, 708], [2, 905, 950, 132, 731], [3, 170, 1010, 108, 697]] as const) { const q = s - 0.55 - i * 0.16; if (q > 0) layer(c, v, 1.12, () => clock(c, `t${i}`, x + sway(i, t, 1.6), y, r, time + t * 1.5, { s: 0.55 + 0.45 * thrown(q / 0.25 + 0.3), rot: (i - 1.5) * 0.09 + sway(i + 9, t, 0.012) })); }
    layer(c, v, 1.35, () => { photo(c, 'cypress', 28, up(s / 0.5 + 0.2, 1980), 900, { rot: sway(6, t, 0.006) }); photo(c, 'oak', 1010, up(s / 0.5 + 0.1, 1990), 640, { rot: sway(7, t, 0.006) }); });
    layer(c, v, 1.2, () => { for (let i = 0; i < 3; i++) photo(c, 'bird', 200 + i * 230 + s * 95, 420 - i * 60 - s * 60 + sway(i + 20, t, 5), 92 + i * 14, { rot: -0.1 + sway(i + 30, t, 0.09) }); });
  } },
  { id: 'map: two noons', a: 2.6, b: 5.45, enter: { time: 0.62 }, draw({ page: c }, t, z) {
    const s = stepped(z), at_ = mapped([-72.5, 41.5], 240, 540, 620), B = at_(BOSTON), N = at_(NEW_YORK), go = easeInOutSine(remap(z, 0.75, 1.9)), v: View = { x: lerp(B[0] - 90, 548, go), y: lerp(B[1] + 330, 930, go), zoom: lerp(1.5, 1.0, go) + z * 0.012, rot: lerp(-0.03, 0.012, go) };
    layer(c, v, 1, () => {
      ground(c, 'map'); land(c, COAST.map(at_), '#ecdcae', 2); land(c, LONG_ISLAND.map(at_), '#ecdcae', 5);
      track(c, [B, at_([-71.4, 41.85]), at_([-72.1, 41.36]), at_([-72.9, 41.32]), at_([-73.6, 41.02]), N], remap(z, 0.7, 1.75));
      pin(c, B[0], B[1], 20); if (go > 0.7) pin(c, N[0], N[1], 20);
    });
    layer(c, v, 1.1, () => {
      clock(c, 'boston', B[0] - 30 + sway(1, t, 1.2), B[1] + 270, 165, 720, { rot: sway(2, t, 0.01), s: thrown(s / 0.3 + 0.5) }); label(c, 'BOSTON', B[0] - 10, B[1] + 74, 56, { rot: -0.03, k: (s - 0.1) / 0.2 });
      const q = s - 1.35; if (q > 0) { clock(c, 'york', N[0] + 96 + sway(3, t, 1.2), N[1] + 300, 190, 708, { rot: 0.05 + sway(4, t, 0.01), s: thrown(q / 0.3 + 0.4) }); label(c, 'NEW YORK', N[0] + 70, N[1] + 78, 56, { rot: 0.025, k: q / 0.2 }); }
    });
    layer(c, v, 1.14, () => { ring(c, N[0] + 92, N[1] + 312, 200, 194, remap(z, 1.95, 2.4), { w: 11 }); label(c, '12 MINUTES', N[0] + 520, N[1] + 300, 62, { paper: INK.yellow, rot: -0.035, k: (s - 2.05) / 0.2 }); label(c, 'BEHIND', N[0] + 560, N[1] + 392, 62, { rot: 0.02, k: (s - 2.2) / 0.2, seed: 4 }); });
  } },
  { id: 'station: the train comes through', a: 5.45, b: 7.1, enter: { time: 0.5, how: 2 }, draw({ page: c }, t, z) {
    const s = stepped(z, 15), run = lerp(-160, 2500, z / 1.75), v: View = { x: 540 + z * 46, y: 960, zoom: 1.03 + z * 0.02 };
    layer(c, v, 0.3, () => { ground(c, 'grid'); burst(c, 620, 610, 470, t, INK.orange, 16); });
    layer(c, v, 0.6, () => { torn(c, 880, null, INK.blue, { seed: 12 }); for (let i = 0; i < 4; i++) photo(c, i % 2 ? 'oak' : 'cypress', 40 + i * 330, 1040, i % 2 ? 330 : 420, { print: 'dots', rot: sway(i, t, 0.006) }); });
    layer(c, v, 1, () => {
      for (let i = 0; i < 7; i++) { const age = i * 0.13 + (z % 0.13), x = run - 205 - age * 830; photo(c, 'cloud', x, 655 - age * 190 + sway(i + 4, t, 5), 120 + age * 210, { print: 'grey', flip: i % 2 === 0, rot: sway(i + 14, t, 0.05) }); }
      train(c, run + sway(1, t, 2), 1262 + sway(2, t, 2.5), 1420, run); torn(c, 1264, null, 'kraft', { seed: 21, deep: 0.35 });
    });
    layer(c, v, 1.3, () => person(c, 'master', { x: 880, y: 1640, h: 900, face: -1, lean: -0.1 + sway(6, t, 0.006), front: [0.13, 0.25], back: [-0.25, 0.1], elbow: -1 }, MASTER, { mood: 'oh', look: [-0.9, -0.2], turn: -0.8, tilt: 0.06 })); void s;
  } },
  { id: 'news: every clock', a: 7.1, b: 10, enter: { time: 0.62 }, draw({ page: c }, t, z) {
    const s = stepped(z), k = easeInOutSine(z / 2.9), v: View = { x: 540, y: lerp(900, 985, k), zoom: lerp(1.13, 1.0, k), rot: lerp(-0.035, 0.012, k) }, set = easeInOutSine(remap(s, 1.35, 1.8)), n = thrown(s / 0.3 + 0.35);
    layer(c, v, 1, () => {
      ground(c, 'desk'); scrap(c, [[470, 60], [1060, 84], [1040, 700], [450, 680]], 'grid', { seed: 4, lift: 14 }); big(c, '1883', 752, 330, 250, { ink: INK.red, w: 470, k: remap(z, 0.45, 0.8) });
      headline(c, lerp(-700, 452, n), 420, 730, { rot: -0.045 + (1 - n) * 0.5, date: 'NOVEMBER 18, 1883', lines: ['ALL CLOCKS', 'CHANGE AT NOON'], marks: [{ line: 0, k: remap(z, 1.35, 1.75) }, { line: 1, from: 2, k: remap(z, 1.8, 2.0) }] }); tape(c, 130, 452, 180, -0.6); photo(c, 'typewriter', 700, 2090, 520, { rot: -0.05 });
    });
    layer(c, v, 1.12, () => {
      const x = 750, y = 1120; clock(c, 'last', x + sway(3, t, 1), y, 236, 724 - 4 * set, { s: thrown((s - 0.3) / 0.3 + 0.2) * (s > 0.24 ? 1 : 0), rot: 0.05 + sway(4, t, 0.006), hand: INK.red });
      if (z > 1.75) arrow(c, [980, 800], [835, 905], -40, remap(z, 1.95, 2.35));
    });
    layer(c, v, 1.24, () => { if (s > 0.6) person(c, 'master', { x: 245, y: up((s - 0.6) / 0.35 + 0.1, 1730), h: 820, face: 1, lean: 0.03 + sway(6, t, 0.005), front: [0.34, 0.2 + 0.03 * set], back: [-0.17, -0.19], elbow: 1 }, MASTER, { mood: 'glad', look: [0.8, 0.1], turn: 0.7, talk: z > 1.4 && z < 2.5 ? flap(t) * 0.7 : 0 }); });
  } },
];
export const film: FilmDef = { id: 'Film', duration: 10, words, create: (canvas, o) => playFlat(canvas, o, { style: LOOK, shots, words }) };
export type { C2 };
