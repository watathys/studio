// The worked example of this style: ten seconds, four places. A whale leaps over a small boat; what is left of its light goes home.
import { easeInOutSine, easeOutCubic, lerp, noise1, remap, smoothstep } from '../../core/util';
import { talk } from '../../flat/talk';
import { bird, boat, book, chair, falling, flame, grass, house, land, lantern, LOOK, motes, person, place, playLight, put, room, shot, splash, starTrails, swell, table, trail, tree, water, whale, type V3 } from '../../look';
import type { FilmDef } from '../../types';

const WORDS = talk([['One night something enormous', 0.15, 1.5], ['came up for air.', 1.55, 2.6], ['She had never seen', 3.4, 4.3], ['so much light.', 4.35, 5.2], ['She wrote it all down.', 5.7, 6.9], ['And whenever', 7.9, 8.5], ['she looked up,', 8.55, 9.1], ['there it was.', 9.15, 9.8]]);

// ---- the sea: the leap is a wide circle, and the whale lies on it
const R = 5.4, AWAY = 0.72, way = (d: number): V3 => { const q = R - R * Math.cos(d / R); return [-4.4 + q * Math.cos(AWAY), -1.4 + R * 1.3 * Math.sin(d / R), -9.5 - q * Math.sin(AWAY)]; }, nose = (t: number) => R * (1.15 + t * 0.98), OUT = 1.75, IN: V3 = [-4, 0, -9.7], DOWN: V3 = [3.4, 0, -16.3];
const SEA = place({ low: 'teal', lowBright: 0.06, high: 'deep', highBright: 0.035, haze: 0.007, sea: 0.8 }, (n) => {
  const whaleOf = whale(9.6), drops = falling(1600, { life: 1.3, down: 7, width: 0.012 }), up = splash(1200, { power: 7, wide: 1 }), down = splash(2000, { power: 10, wide: 1.5 }), craft = put(boat(3.4), 0.9, 0, 0.4, 0.25), girl = person({ high: 1.45, cloth: 'rose', style: 'long', hair: 'amber' }), lamp = put(lantern(0.32), 1.2, 0.68, 0);
  craft.add(girl, lamp); n.add(water(), starTrails({ up: 0.5 }), whaleOf, craft, drops.form, up.form, down.form); return { whaleOf, drops, up, down, craft, girl };
});
const rock = (o: { craft: { position: { y: number }; rotation: { z: number; x: number } } }, t: number) => { o.craft.position.y = swell(0.9, 0.4, t, 0.8) + 0.02; o.craft.rotation.z = 0.05 * Math.sin(t * 1.1); o.craft.rotation.x = 0.05 * Math.sin(t * 0.9 + 1); };

// ---- a room: she writes, and it flies up out of the page
const ROOM = place({ low: 'deep', lowBright: 0, high: 'deep', highBright: 0.012, haze: 0.02, floor: 0 }, (n) => {
  const girl = person({ high: 1.45, cloth: 'rose', style: 'long', hair: 'amber' }), pages = put(book(0.26, 0.34), 0.02, 0.75, 0.12), flyer = bird(0.56), light = trail(0.9, { width: 0.0032, spread: 0.05 }), dust = motes(90, [-1.2, 1.4, 0.8, 2.6, -1.2, 0.8], { width: 0.006 }), sparks = falling(90, { life: 1.4, down: -0.5, width: 0.003, tip: 'cream' });
  n.add(room(6, 3.4, 2.2, { window: [-0.85, 1.95, 1.1, 1.4] }), table(1.5, 0.74, 0.8), put(chair(), 0, 0, -0.62), girl, pages, put(lantern(0.26), 0.52, 0.75, -0.12), flyer, light.form, dust.form, sparks.form); return { girl, pages, flyer, light, dust, sparks };
});
const flight = (t: number): V3 => { const s = Math.max(0, t - 6.05), k = Math.min(1, s / 1.9); return [0.02 + 0.56 * Math.sin(s * 1.75) * (0.3 + 0.7 * k), 0.84 + 0.86 * easeOutCubic(k) + 0.05 * s, 0.14 + 0.34 * Math.sin(s * 2.1 + 0.6) * k]; };

// ---- the hill above the sea: it is still there, for whoever looks up
const hill = (x: number, z: number) => 0.5 * Math.cos(x * 0.16) - 0.004 * (z + 2) ** 2 + 0.12 * noise1(x * 0.4, 3) - 0.5;
const HILL = place({ low: 'blue', lowBright: 0.05, high: 'blue', highBright: 0.022, haze: 0.0016, floor: -3 }, (n) => {
  const home = put(house(4.6, 2.7, 3.6), -2.3, hill(-2.3, -9) - 0.1, -9, 0.35), oak = put(tree(6.4, { leaf: 'gold' }), 2.5, hill(2.5, -7) - 0.1, -7), girl = person({ high: 1.45, cloth: 'rose', style: 'long', hair: 'amber' }), dad = person({ high: 1.75, cloth: 'amber', style: 'short', hair: 'rose' }), flyers = [0, 1, 2].map(() => ({ b: bird(1.3), l: trail(1.5, { width: 0.009, spread: 0.08 }) }));
  n.add(land(hill), grass(9000, [-7, 7, -9, 3.2], { ground: hill, high: 0.34, heads: 'gold' }), starTrails({ up: 0.75, n: 420, bright: 0.7, long: 0.75 }), home, oak, girl, dad); flyers.forEach((f) => n.add(f.b, f.l.form)); return { home, oak, girl, dad, flyers };
});
const loop = (i: number) => (t: number): V3 => { const q = t * 0.95 + i * 0.62 - 7.4; return [Math.sin(q * 1.15 + i) * 2.7, 4.6 + q * 0.75 - i * 0.5, -6.5 + Math.cos(q * 1.15 + i) * 2.4]; };
const ahead = (path: (t: number) => V3, t: number): V3 => { const a = path(t - 0.03), b = path(t + 0.03); return [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; };

const SHOTS = [
  shot(SEA, { id: 'the leap', a: 0, b: 3.3,
    live(o, t, _s, _k, n) {
      const d = nose(t); rock(o, t); o.whaleOf.swim(way, d, t * 2.2); o.girl.pose({ at: [-0.05, 0.02, 0], turn: 2.55, sit: 0.32, nod: 0.45, look: 0.25, left: [-0.2, 0.62, 0.3], right: [0.24, 0.66, 0.3], wind: -0.8, mood: 'oh' }, t);
      o.drops.live(t, (i, b) => { const v = (i * 0.618) % 1, p = o.whaleOf.skin(way, nose(b), (i * 0.383) % 1, v); return p[1] > 0.2 ? p : null; }, 0); o.up.live(t, -0.45, IN); o.down.live(t, OUT, DOWN);
      [0.05, 0.22, 0.4, 0.6, 0.8].forEach((v, i) => { const p = way(d - v * 9.6); n.lamp(i, p, p[1] > -0.6 ? 7 : 1.2, i % 2 ? 'gold' : 'amber', 1.8); }); flame(n, 5, [1.9, 1.1, 0.2], 0.9, t); n.ring(0, IN[0], IN[2], -0.3, 0.7); n.ring(1, DOWN[0], DOWN[2], OUT, 1);
    },
    eye: (t) => { const k = easeInOutSine(t / 3.3); return { from: [lerp(-0.2, 1.3, k), lerp(1.5, 2.2, k), 8.6], at: [lerp(-1.0, 1.1, k), lerp(3.0, 2.6, k), -6], wide: 44, focus: 14, lens: 0.02 }; } }),
  shot(SEA, { id: 'her face', a: 3.3, b: 5.5,
    live(o, t, s, k, n) {
      const d = nose(1.1 + s * 0.35); rock(o, t); o.whaleOf.swim((q) => { const p = way(q); return [p[0] + 1, p[1] + 1.4, p[2] - 6]; }, d, t * 2); o.girl.pose({ at: [-0.05, 0.02, 0], turn: -0.15, sit: 0.32, nod: 0.1 + 0.12 * k, look: -0.12 - 0.2 * k, tilt: 0.05, left: [-0.17, 0.52, 0.34], right: [0.3, 0.86 + 0.14 * easeOutCubic(k), 0.3], wind: 0.9, mood: k < 0.45 ? 'oh' : 'glad' }, t);
      o.drops.live(t, () => null); o.up.live(0, 99, [0, 0, 0]); o.down.live(0, 99, [0, 0, 0]); flame(n, 0, [2.1, 1.05, 0.6], 0.9, t); n.lamp(1, [2.4 - 4 * k, 3.4, 2.6], 1.6, 'gold', 1.4); n.lamp(2, [0.5, 7, -18], 12, 'amber', 3);
    },
    eye: (_t, s, k) => ({ from: [0.62 - 0.2 * k, 0.98 + 0.02 * Math.sin(s), 3.1], at: [0.9 - 0.02 * k, 0.86, 0.4], wide: 32, lens: 0.03 }) }),
  shot(ROOM, { id: 'the page', a: 5.5, b: 7.9,
    live(o, t, _s, k, n) {
      const p = flight(t), up = smoothstep(6.0, 6.5, t); o.girl.pose({ at: [0, 0, -0.62], sit: 0.45, lean: 0.16 - 0.1 * up, nod: lerp(-0.42, 0.16, up), look: p[0] * 0.5 * up, right: [lerp(0.1, 0.34, up), lerp(0.79, 0.86, up), lerp(0.66, 0.6, up)], left: [-0.22, 0.79, 0.68], mood: up > 0.5 ? 'joy' : 'shut', wind: 0.15 * up }, t);
      o.pages.open(1); o.pages.ink.forEach((f) => { f.drawn = remap(t, 5.4, 6.4); f.glow = 1 + up; }); o.flyer.visible = t > 6.02; o.flyer.scale.setScalar(1); o.flyer.fly(p, ahead(flight, t), t * 17); o.light.live(t, (q) => (q < 6.05 ? null : flight(q))); o.dust.live(t); o.sparks.live(t, (i, b) => (b < 5.9 ? null : [0.02 + ((i * 0.618) % 1 - 0.5) * 0.44, 0.79, 0.12 + ((i * 0.383) % 1 - 0.5) * 0.26]));
      flame(n, 0, [0.52, 0.9, -0.12], 0.8, t, 'gold', 0.3); n.lamp(1, p, 0.6 * up, 'gold', 0.35); n.lamp(2, [0.02, 0.86, 0.12], 0.16 + 0.35 * up, 'amber', 0.3); n.lamp(3, [-0.85, 1.9, -1.7], 0.5, 'blue', 0.6); void k;
    },
    eye: (_t, _s, k) => ({ from: [lerp(-0.55, 0.3, easeInOutSine(k)), lerp(1.7, 1.55, k), lerp(2.5, 2.9, k)], at: [0.02, lerp(0.9, 1.13, easeInOutSine(k)), -0.2], wide: lerp(30, 38, easeInOutSine(k)), lens: 0.012 }) }),
  shot(HILL, { id: 'it came back', a: 7.9, b: 10.2, enter: 'gather',
    live(o, t, _s, k, n) {
      o.home.panes.glow = 1.1 + 0.1 * noise1(t * 5, 2); o.girl.pose({ at: [-0.02, hill(0, -3), -3], turn: 2.9, nod: 0.4, right: [0.42, 1.42 + 0.06 * Math.sin(t * 3), 0.2], wind: 0.7 }, t); o.dad.pose({ at: [-0.72, hill(-0.7, -3.1), -3.1], turn: 3.3, nod: 0.36, wind: 0.4 }, t);
      o.flyers.forEach((f, i) => { const path = loop(i), p = path(t); f.b.fly(p, ahead(path, t), t * 9 + i * 2, { bank: 0.35, glide: 0.3 }); f.l.live(t, path); n.lamp(i, p, 3.2, 'gold', 0.8); }); n.lamp(4, [-1.6, 1.3, -6.6], 2.6, 'amber', 0.8); n.lamp(5, [2.5, 4.2, -7], 3.2, 'gold', 1.6); n.lamp(6, [-0.3, 0.5, -1.6], 0.7, 'gold', 0.8); void k;
    },
    eye: (_t, _s, k) => ({ from: [lerp(0.5, -0.1, k), lerp(0.9, 1.2, k), 3.4], at: [0, lerp(1.7, 2.3, easeInOutSine(k)), -5], wide: 50, focus: 7.5, lens: 0.008 }) }),
];

export const film: FilmDef = { id: 'Film', duration: 10, words: WORDS, create: (canvas, o) => playLight(canvas, o, { style: LOOK, shots: SHOTS, words: WORDS }) };
