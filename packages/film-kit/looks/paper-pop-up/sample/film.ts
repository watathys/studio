// The sample: a tiny town inside a book, and what the wind did.
import { easeInOutSine, easeOutBack, hash1, lerp, remap } from '../../core/util';
import { ellipse, fill, line, rect } from '../../flat/pen';
import { talk } from '../../flat/talk';
import { boat, bunting, bush, cheer, cloud, flap, folk, glue, gull, hang, house, lantern, lighthouse, LOOK, PAPER, place, playBook, rosette, sun, tower, tree, walked, wave, waves, whale, type Page } from '../../look';
import type { FilmDef } from '../../types';
import type * as THREE from 'three';

const words = talk([['Nobody noticed', 0.15, 1], ['the tiny town', 1.05, 1.75], ['inside the book.', 1.8, 2.6], ['Until the wind', 3.2, 4], ['turned a page.', 4.05, 4.85], ['And the sea came in.', 5.2, 6.4], ['So the town', 7.4, 8], ['learned to sail.', 8.05, 9.1]]);
const get = (g: THREE.Object3D, name: string) => g.getObjectByName(name)!, named = <T extends THREE.Object3D>(o: T, name: string): T => { o.name = name; return o; };

const TOWN: Page = {
  a: -0.88, turn: 1.5, paper: { ground: '#9ccf9f', back: '#a9dbe8' },
  ground(c, w, h, u) { fill(c, [[w * 0.36, 0], [w * 0.64, 0], [w * 0.7, h * 0.4], [w * 0.56, h * 0.7], [w * 0.66, h], [w * 0.3, h], [w * 0.34, h * 0.68], [w * 0.3, h * 0.36]], '#f0dcae', true); for (let i = 0; i < 90; i++) { const x = hash1(i) * w, y = hash1(i * 3) * h; if (Math.abs(x / w - 0.5) < 0.2) continue; line(c, [[x, y], [x + u * 0.08, y - u * 0.16]], '#6fb27c', u * 0.05); if (i % 4 === 0) fill(c, ellipse(x, y, u * 0.09, u * 0.09), ['#fffaf0', '#f58a6b', '#ffdf8e'][i % 3]); } },
  back(c, w, h, u) { for (let i = 0; i < 9; i++) fill(c, ellipse(w * 0.5, h * 1.02, w * (1.02 - i * 0.09), h * (0.92 - i * 0.09), 0, 60), i % 2 ? '#b9e3ec' : '#c8eaf0'); for (let i = 0; i < 40; i++) line(c, [[hash1(i) * w, hash1(i * 5) * h * 0.6], [hash1(i) * w + u * 0.24, hash1(i * 5) * h * 0.6]], 'rgba(255,255,255,0.7)', u * 0.05); },
  build(p) {
    p.add(named(place(sun(1.9), -2.7, 12.6, 0.5), 'sun')); p.add(named(hang(cloud(3.6), 3.2, 12.4, 1.2), 'c1')); p.add(named(hang(cloud(2.6), -0.4, 14.6, 0.8), 'c2'));
    p.add(place(house(2.5, 5.2, 1.7, { wall: PAPER.pink, roof: PAPER.plum, floors: 4, door: PAPER.moss }), -4.6, 0, 1.6), place(tower(1.8, 7.6), -2, 0, 1.4), place(house(2.7, 4.6, 1.8, { wall: PAPER.butter, roof: PAPER.blue, floors: 3 }), 1.1, 0, 1.5), place(house(2.4, 5.9, 1.6, { wall: PAPER.coral, roof: PAPER.navy, floors: 4, door: PAPER.butter }), 4.4, 0, 1.6));
    p.add(place(house(2.7, 2.5, 1.9, { wall: PAPER.white, roof: PAPER.red, sign: 'BAKERY' }), -4.4, 0, 4.9, 0.14), place(house(2.6, 2.7, 1.9, { wall: PAPER.mint, roof: PAPER.mustard, sign: 'BOOKS' }), 4.4, 0, 4.7, -0.14)); p.add(place(tree(3), -2.5, 0, 3.9), place(tree(3.4, 'pine', PAPER.moss), 2.6, 0, 3.6), place(tree(2.5), 5.3, 0, 7.4), place(tree(2.9, 'pine', PAPER.moss), -5.5, 0, 7.6), place(bush(1.6), -3.7, 0, 7.7), place(bush(1.3, PAPER.leaf), 3.5, 0, 7.2)); p.add(place(bunting(-3.4, 3.4, 4.5, 10), 0, 0, 5.6));
    p.add(named(place(folk(1.75, { coat: PAPER.red, style: 'bun' }), 0, 0, 7), 'ann'), named(place(folk(1.9, { coat: PAPER.navy, style: 'hat', hair: '#3a2c26', beard: true }), 1.5, 0, 6.3), 'bob'), named(place(folk(1.25, { coat: PAPER.mustard, style: 'short' }), -1.5, 0, 8.4), 'kid'), named(place(folk(1.7, { coat: PAPER.plum, dress: true, style: 'long', hair: '#c9762f' }), -1.3, 0, 5.6), 'eve'));
  },
  live(p, t) { get(p, 'sun').getObjectByName('fan')!.rotation.z = t * 0.5; get(p, 'c1').position.x = 3.2 - t * 0.25; get(p, 'c2').position.x = -0.4 - t * 0.18; const a = get(p, 'ann'), k = get(p, 'kid'); a.position.x = -1 + t * 0.55; walked(a, t * 2.4, 1.75); k.position.x = -2.6 + t * 0.95; k.position.z = 7.9; walked(k, t * 4, 1.25); wave(get(p, 'bob'), t); const e = get(p, 'eve'); e.position.x = 0.6 - t * 0.3; walked(e, t * 1.8, 1.7); },
};
const SEA: Page = {
  a: 2.5, turn: 1.25, paper: { ground: '#3e8fb8', back: '#ffd9a8' },
  ground(c, w, h, u) { for (let y = 0; y < 12; y++) for (let x = 0; x < 9; x++) line(c, [[(x + (y % 2) * 0.5) * (w / 8), y * (h / 11)], [(x + 0.25 + (y % 2) * 0.5) * (w / 8), y * (h / 11) - u * 0.2], [(x + 0.5 + (y % 2) * 0.5) * (w / 8), y * (h / 11)]], '#6db4d2', u * 0.07, { round: true }); },
  back(c, w, h) { for (let i = 0; i < 9; i++) fill(c, ellipse(w * 0.62, h * 0.62, w * (0.98 - i * 0.1), w * (0.98 - i * 0.1), 0, 60), i % 2 ? '#ffc98f' : '#ffd9a8'); },
  build(p) {
    p.add(named(place(rosette(2.3, PAPER.coral, { second: PAPER.red, folds: 22, heart: PAPER.butter }), 1.6, 6.4, 0.4), 'sun')); p.add(named(hang(cloud(3.4, PAPER.pink), -3.4, 13.2, 0.9), 'c1'), place(lighthouse(6.6), 4.6, 0, 2.6));
    [['#2f6f9e', 2.1, 1.9], ['#3e8fb8', 1.7, 3.7], ['#5aaccb', 1.45, 5.4], ['#3e8fb8', 1.2, 7.2], ['#26578c', 1.05, 9.1]].forEach(([c, h, z], i) => p.add(named(place(waves(15.5, h as number, c as string, 7 + i), 0, 0, z as number), `w${i}`))); p.add(named(place(whale(5.4), -2.3, 1.2, 2.9), 'whale')); const b = boat(3.3); glue(b, folk(1.2, { coat: PAPER.mustard, mood: 'oh' }), -0.75, 0.1, 0.1); p.add(named(place(b, 0.4, 1.6, 6.3), 'boat')); for (let i = 0; i < 3; i++) p.add(named(place(gull(0.75), -3 + i * 2.2, 9 + i, 3 + i), `g${i}`));
  },
  live(p, t, s) { get(p, 'sun').rotation.z = t * 0.3; const up = easeOutBack(remap(s, 0.8, 2.6), 1.05); for (let i = 0; i < 5; i++) { const w = get(p, `w${i}`); w.position.x = 0.7 * Math.sin(t * 1.7 + i * 1.9); w.position.y = lerp(-1.1, 0.12 * Math.sin(t * 2 + i), up); } const b = get(p, 'boat'); b.position.set(-1.6 + s * 0.55, lerp(0.4, 1.75, up) + 0.2 * Math.sin(t * 2.6), 6.3); b.rotation.z = 0.13 * Math.sin(t * 2.6 + 1); const wh = get(p, 'whale'), leap = remap(s, 2.2, 4.2); wh.position.set(-3.2 + leap * 1.6, lerp(-1.4, 3.6, Math.sin(leap * Math.PI)), 2.8); wh.rotation.z = lerp(0.5, -0.5, leap); for (let i = 0; i < 3; i++) { const g = get(p, `g${i}`); g.position.x = -3.6 + i * 2.1 + Math.sin(t * 0.8 + i) * 0.7; flap(g, t + i, 10); } },
};
const SAIL: Page = {
  a: 6.75, turn: 1.25, paper: { ground: '#1f4a7c', back: '#22315f' }, ground: SEA.ground,
  back(c, w, h, u) { for (let i = 0; i < 70; i++) { const x = hash1(i) * w, y = hash1(i * 7) * h * 0.8, r = u * (0.04 + 0.09 * hash1(i * 3)); fill(c, Array.from({ length: 8 }, (_, k) => [x + Math.cos(k * 0.785) * r * (k % 2 ? 0.4 : 1), y + Math.sin(k * 0.785) * r * (k % 2 ? 0.4 : 1)] as const), '#ffe9a8'); } },
  build(p) {
    p.add(place(rosette(1.9, PAPER.butter, { second: PAPER.white, folds: 24, heart: PAPER.white }), -2.6, 11.8, 0.5), place(lantern(26, '#fff0c0', 9), -2.6, 11.8, 2.6)); [['#2b5d94', 1.9, 1.8], ['#24528a', 1.6, 3.8], ['#2b6aa0', 1.35, 6], ['#1d4478', 1.1, 8.4]].forEach(([c, h, z], i) => p.add(named(place(waves(15.5, h as number, c as string, 7 + i, '#bcd8ee'), 0, 0, z as number), `w${i}`)));
    const list = [[-3.6, 2.7, 3.1], [3.5, 3, 3.3], [0, 7.2, 3.9]] as const; list.forEach(([x, z, l], i) => { const b = boat(l, { hull: [PAPER.moss, PAPER.plum, PAPER.red][i], sail: PAPER.white }); glue(b, house(1.05, 1, 0.7, { wall: [PAPER.pink, PAPER.butter, PAPER.white][i], roof: [PAPER.plum, PAPER.blue, PAPER.red][i], lit: true, floors: 1 }), -l * 0.2, l * 0.1, 0.05); const f = folk(1.3, { coat: [PAPER.red, PAPER.mustard, PAPER.navy][i], style: (['bun', 'short', 'hat'] as const)[i] }); f.name = 'f'; glue(b, lantern(14), l * 0.1, l * 0.45, 0.9); glue(b, f, l * 0.24, l * 0.1, 0.12); p.add(named(place(b, x, 1.4, z), `b${i}`)); });
  },
  live(p, t) { for (let i = 0; i < 4; i++) { const w = get(p, `w${i}`); w.position.x = 0.7 * Math.sin(t * 1.5 + i * 1.9); w.position.y = 0.12 * Math.sin(t * 2 + i); } for (let i = 0; i < 3; i++) { const b = get(p, `b${i}`); b.position.y = 1.35 + 0.2 * Math.sin(t * 2.3 + i * 2); b.rotation.z = 0.1 * Math.sin(t * 2.3 + i * 2 + 1); cheer(b.getObjectByName('f')!, t + i); } },
};
export const film: FilmDef = { id: 'Film', duration: 10, words, create: (canvas, o) => playBook(canvas, o, { style: LOOK, words, pages: [TOWN, SEA, SAIL], night: (t) => remap(t, 6.9, 7.7),
  eye(t) { const k = easeInOutSine(remap(t, -0.6, 2.7)), q = easeInOutSine(remap(t, 2.4, 6.6)), n = easeInOutSine(remap(t, 6.6, 10)); return { at: [lerp(0, 0.4, k) - q * 0.4, lerp(4, 2.5, k) + q * 1.9 - n * 1.2, 3.4], far: lerp(51, 38, k) + lerp(0, 5, Math.sin(q * Math.PI)) + n * 2.5 + q * 4, up: lerp(0.86, 0.5, k) + 0.12 * Math.sin(q * Math.PI) - 0.02 * n, round: lerp(-0.3, 0.2, k) - q * 0.42 + n * 0.3 }; } }) };
