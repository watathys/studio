// The sample: six in the morning, and breakfast is up before anybody.
import { clamp01, easeOutBack, lerp, remap } from '../../core/util';
import { playFlat, type FlatShot } from '../../flat/engine';
import { at, type P } from '../../flat/pen';
import { talk } from '../../flat/talk';
import { beatAt, clockBody, cupBody, dip, eggBody, LOOK, note, pan, potBody, puffs, shelf, stove, sway, table, thing, toastBody, wall, windowPane, type Plate } from '../../look';
import type { FilmDef } from '../../types';

const words = talk([["Six A.M. and the whole", 0.15, 1.25], ["kitchen's up!", 1.35, 2.2], ['The toast is jumpy.', 3.1, 4.3], ['The eggs are cracking up.', 4.7, 6.1], ['And coffee runs the show.', 6.8, 8.6]]);
const shots: FlatShot<Plate>[] = [
  { id: 'alarm', a: 0, b: 1.3, draw({ set: s, cel: c }, t) {
    wall(s, 1390, t); windowPane(s, 90, 110, 380, 460, t); shelf(s, -40, 1180, 1180);
    const ring = Math.sin(t * 74), hop = Math.abs(Math.sin(t * 19)) * 60;
    at(c, 560 + ring * 9, 1180 - hop, { rot: ring * 0.06 }, () => thing(c, { x: 0, y: 0, h: 660, w: 330, t, legs: 130, faceAt: 0.56, faceSize: 0.62, armsAt: 0.42, pep: 0.5, hands: 'fist', face: { eyes: 'wide', mouth: 'yell', talk: 0.6 + 0.4 * Math.abs(ring), look: [0, -0.2] }, left: [-150 + ring * 30, 330 - ring * 40], right: [150 + ring * 30, 330 + ring * 40] }, clockBody(660)));
    for (const k of [-1, 1]) for (let i = 0; i < 3; i++) { const u = (t * 2.6 + i / 3) % 1; note(c, 560 + k * (330 + u * 210), 510 - i * 60 - u * 160, 0.7 + u * 0.6, k * 0.3 + ring * 0.1); }
  } },
  { id: 'up', a: 1.3, b: 2.95, enter: { time: 0.34, x: 560, y: 900 }, draw({ set: s, cel: c }, t, q) {
    wall(s, 1220, t); windowPane(s, 640, 90, 330, 380, t); stove(s, 540, 1300, 900, 500, t); pan(s, 830, 796, 120);
    const pour = lerp(0.55, 1, easeOutBack(remap(q, 0.1, 0.5)));
    puffs(c, 330, 250, t);
    thing(c, { x: 330, y: 780, h: 380 * pour, w: 150, t, legs: 90 * pour, faceAt: 0.5, faceSize: 0.72, face: { eyes: 'happy', mouth: 'grin', talk: 0.5 + 0.5 * dip(t) }, left: [-120, 130 + 40 * sway(t)], right: [130, 130 - 40 * sway(t)] }, potBody(380 * pour, 150));
    const j = beatAt(t) % 2, up = Math.sin((j / 2) * Math.PI);
    thing(c, { x: 800, y: 768 - up * 190, h: 250, w: 112, t, lag: 0.3, legs: 90, faceAt: 0.56, faceSize: 0.84, face: { eyes: 'wide', mouth: 'o', look: [-0.4, 0.4] }, left: [-90, 120], right: [90, 120] }, toastBody(250, 112));
    for (const [x, h, l] of [[190, 210, 0.2], [430, 180, 0.5], [660, 200, 0.1], [900, 190, 0.4]] as const) thing(c, { x: x + 20 * sway(t, l), y: 1296, h, w: h * 0.4, t, lag: l, faceAt: 0.52, faceSize: 0.86, legs: 70, strut: 1, face: { eyes: l > 0.3 ? 'happy' : 'open', mouth: 'grin', talk: dip(t, l) } }, eggBody(h, h * 0.4));
  } },
  { id: 'toast', a: 2.95, b: 4.55, enter: { time: 0.34, x: 560, y: 760 }, draw({ set: s, cel: c }, t) {
    wall(s, 1130, t); shelf(s, 60, 440, 420); table(s, 1170);
    for (let i = 0; i < 3; i++) { const u = (beatAt(t) + i * 0.66) % 2, k = Math.sin((u / 2) * Math.PI); thing(c, { x: 230 + i * 310, y: 1170 - k * 430, h: 330, w: 142, t, lag: i * 0.33, legs: 120, faceAt: 0.56, faceSize: 0.84, face: { eyes: k > 0.5 ? 'wide' : 'happy', mouth: k > 0.5 ? 'yell' : 'grin', look: [0, k > 0.5 ? 0.5 : 0] }, left: [-120, lerp(-60, 160, k)], right: [120, lerp(-60, 160, k)] }, toastBody(330, 142)); }
  } },
  { id: 'eggs', a: 4.55, b: 6.5, enter: { time: 0.34, x: 540, y: 800 }, draw({ set: s, cel: c }, t, q) {
    wall(s, 1130, t); windowPane(s, 350, 100, 380, 380, t); table(s, 1170);
    const crack = remap(q, 0.7, 1.1);
    for (const [i, x] of ([[0, 290], [1, 790]] as const)) {
      thing(c, { x, y: 1170, h: 470, w: 185, t, lag: i * 0.5, legs: 120, faceAt: 0.52, faceSize: 0.8, face: { eyes: 'happy', mouth: 'yell', talk: 0.4 + 0.6 * Math.abs(Math.sin(t * 16 + i)) }, left: i ? [-60, -120] : [-130, 40], right: i ? [130, 40] : [60, -120] }, (g) => { eggBody(470, 185)(g); const n = 7, z: P[] = Array.from({ length: n }, (_, m) => [lerp(-150, 150, m / (n - 1)), -375 + (m % 2 ? 26 : -20)] as P).slice(0, Math.ceil(crack * n)); if (z.length > 1) { g.beginPath(); z.forEach((p, m) => (m ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.strokeStyle = '#0d0a09'; g.lineWidth = 9; g.stroke(); } });
    }
  } },
  { id: 'coffee', a: 6.5, b: 10, enter: { time: 0.34, x: 540, y: 800 }, draw({ set: s, cel: c }, t, q) {
    wall(s, 1190, t); stove(s, 540, 1310, 940, 400, t, { eyes: 'happy' });
    puffs(c, 540, 220, t, 1.2); const wave = sway(t);
    thing(c, { x: 540, y: 894, h: 540, w: 215, t, legs: 120, faceAt: 0.5, faceSize: 0.76, hands: 'point', face: { eyes: 'wink', mouth: 'grin', talk: 0.6 + 0.4 * dip(t) }, left: [-190, 170 + 90 * wave], right: [200, 170 - 90 * wave] }, potBody(540, 215));
    for (const [i, x] of ([[0, 150], [1, 400], [2, 680], [3, 930]] as const)) { const inn = clamp01((q - 0.2 - i * 0.12) * 4); thing(c, { x, y: 1300 + (1 - easeOutBack(inn)) * 420, h: 190, w: 92, t, lag: i * 0.25, legs: 80, faceAt: 0.52, faceSize: 0.86, face: { eyes: i % 2 ? 'open' : 'happy', mouth: 'grin', talk: dip(t, i * 0.25), look: [0, -0.6] }, left: [-80, 90], right: [80, 90] }, i % 2 ? cupBody(190, 92) : eggBody(210, 86)); }
  } },
];
export const film: FilmDef = { id: 'Film', duration: 10, words, create: (canvas, o) => playFlat(canvas, o, { style: LOOK, shots, words }) };
