// The sample: one long page. He takes a balloon, the balloon takes him.
import { clamp01, easeInOutSine, easeOutBack, lerp, noise1, remap, smoothstep } from '../../core/util';
import { playFlat, type FlatShot } from '../../flat/engine';
import { at, type C2, type P } from '../../flat/pen';
import { between, type Pose } from '../../flat/rig';
import { talk } from '../../flat/talk';
import { balloon, bird, blot, burst, cat, cloud, house, LOOK, PAPER, pen, RED, stick, tree, type Plate } from '../../look';
import type { FilmDef } from '../../types';

const words = talk([['He only wanted one balloon.', 0.2, 1.5], ['The wind had other plans.', 1.75, 3], ['He saw his street.', 3.4, 4.4], ['He saw the sea.', 4.7, 5.6], ['Then he thought:', 6, 6.8], ["who's feeding the cat?", 6.9, 8.1]]);
const GROUND = 1330, LIFT = 1.35;

/** where he is: on the ground, then up and away */
const height = (t: number) => { const u = Math.max(0, t - LIFT); return -(u * u * 330) / (1 + u * 0.32) - 40 * Math.sin(u * 2.2) * Math.min(1, u); };
const across = (t: number) => { const u = Math.max(0, t - LIFT - 0.3); return u * u * 120 + 34 * Math.sin(u * 1.9); };

function flight(c: C2, t: number): void {
  const x = 470 + across(t), y = GROUND + height(t), up = smoothstep(LIFT, LIFT + 0.5, t);
  // the camera follows a little late, so he pulls ahead of it
  const cx = across(t - 0.16), cy = Math.min(0, height(t - 0.1) - 90 * up);
  at(c, -cx, -cy, {}, () => {
    pen(c, [[-700, GROUND + 4], [200, GROUND - 2], [900, GROUND + 6], [2600, GROUND]], { w: 13, seed: 2, k: smoothstep(-0.5, 0.42, t), wild: 4 });
    const later = (a: number) => smoothstep(a, a + 0.5, t);
    house(c, 700, GROUND, 210, 190, { k: later(0.7), seed: 21 });
    tree(c, 130, GROUND, 330, { k: later(0.85), seed: 31 });
    house(c, 960, GROUND, 170, 300, { k: later(1.2), seed: 25, roof: 0.35 });
    cloud(c, 230, GROUND - 1130, 380, { k: later(1.75), seed: 41 });
    cloud(c, 960, GROUND - 1480, 460, { k: later(2.1), seed: 45 });
    for (let i = 0; i < 3; i++) if (t > 1.8) bird(c, 720 + i * 110 + (t - 1.8) * 60, GROUND - 900 - i * 74, 46, Math.sin(t * 15 + i * 2), 50 + i);
    const swing = up * Math.sin(t * 7) * 0.16, r = lerp(150, 196, easeOutBack(remap(t, 0, 0.3), 3)), pull = up * 60;
    const stand: Pose = { x, y, h: 560, front: [0.17, 0.25], back: [-0.1, -0.33], face: 1, lean: -0.04 };
    const yank: Pose = { x, y, h: 560, face: 1, lean: -0.2, front: [0.05, 0.36], back: [-0.24, 0.2 + 0.1 * Math.sin(t * 17)], footF: [0.2 + swing, 0.03 + 0.08 * Math.sin(t * 13)], footB: [-0.06 - swing, -0.02 - 0.08 * Math.sin(t * 13)], elbow: -1 };
    const dip = smoothstep(LIFT - 0.28, LIFT - 0.04, t) * (1 - up);
    const now = { ...between(stand, yank, up), crouch: dip * 0.5 };
    const j = stick(c, now, { k: remap(t, -0.75, 0.32), mood: up > 0.3 ? 'oh' : 'happy', look: up > 0.3 ? [0.2, 0.7] : [0.5, -0.6], hair: 'tuft', seed: 5 });
    const top: P = [j.haF[0] + lerp(46, 20, up) + 14 * noise1(t * 1.4, 3), j.haF[1] - 470 - pull];
    balloon(c, top[0], top[1], r, j.haF, { lean: 0.08 * Math.sin(t * 3) - up * 0.12 });
    if (t > LIFT && t < LIFT + 0.4) burst(c, 470, GROUND - 10, 90, clamp01((t - LIFT) / 0.4), { n: 7 });
  });
}

/** him on his string, wherever the wind has him */
function dangle(c: C2, x: number, y: number, h: number, t: number, mood: 'oh' | 'happy' | 'worried', look: P, wave = false): void {
  const s = Math.sin(t * 2.2), j = stick(c, { x: x + 14 * s, y, h, face: 1, lean: -0.1 + 0.06 * s, front: [0.03, 0.36], back: wave ? [-0.26, 0.2 + 0.08 * Math.sin(t * 15)] : [-0.17, -0.2 + 0.05 * s], footF: [0.1 + 0.05 * s, 0.03], footB: [-0.03 + 0.06 * s, -0.01], elbow: wave ? -1 : 1 }, { mood, look, hair: 'tuft', seed: 5 });
  balloon(c, j.haF[0] + 26 * s, j.haF[1] - h * 0.66, h * 0.32, j.haF, { lean: 0.07 * s });
}
const crests = (y: number, n: number, high: number, t: number, seed: number): P[] => Array.from({ length: n * 6 + 1 }, (_, i) => [-80 + (i / (n * 6)) * 1260 + 26 * Math.sin(t * 1.4 + seed), y - Math.abs(Math.sin((i / 6) * Math.PI)) * high] as P);

const shots: FlatShot<Plate>[] = [
  { id: 'up', a: 0, b: 3.3, draw: (g, t) => flight(g.ink, t) },
  { id: 'street', a: 3.3, b: 4.6, enter: { time: 0.5 }, draw({ ink: c }, t, s) {
    pen(c, [[-60, 1204], [500, 1194], [1140, 1206]], { w: 13, seed: 3, wild: 4 }); const go = s * 70;
    [[90, 130, 150, 0.6], [270, 120, 230, 0.5], [450, 150, 130, 0.7], [660, 120, 210, 0.45], [860, 140, 150, 0.6], [1050, 130, 240, 0.5], [1230, 140, 150, 0.6]].forEach(([x, w, h, roof], i) => house(c, x - go, 1200, w, h, { seed: i + 60, roof, k: smoothstep(-0.3 + i * 0.05, 0.2 + i * 0.05, s) })); tree(c, 366 - go, 1200, 150, { seed: 71 }); tree(c, 960 - go, 1200, 170, { seed: 74 });
    [[180, 1], [560, -1], [760, 1]].forEach(([x, f], i) => stick(c, { x: x - go, y: 1334, h: 112, face: f, front: [0.2, 0.3 + 0.08 * Math.sin(t * 14 + i)], back: [-0.12, -0.3], elbow: -1 }, { mood: 'oh', look: [0.2, -0.9], seed: i + 80 })); cloud(c, 880 - s * 50, 300, 330, { seed: 41 }); dangle(c, 400 + s * 90, 920 - s * 40, 450, t, 'happy', [0.2, 0.9], true);
  } },
  { id: 'sea', a: 4.6, b: 5.9, enter: { time: 0.5 }, draw({ ink: c }, t, s) {
    cloud(c, 210 - s * 40, 420, 300, { seed: 47 }); for (let i = 0; i < 3; i++) bird(c, 160 + i * 100 + s * 60, 700 - i * 60, 42, Math.sin(t * 14 + i * 2), 90 + i);
    const b = 14 * Math.sin(t * 2.6); [0, 1, 2].forEach((i) => { const l = crests(1050 + i * 88, 8 - i, 40 + i * 8, t * (i % 2 ? -1 : 1), i * 2); blot(c, [...l, [1180, 1372], [-80, 1372]], PAPER, { seed: i }); if (i === 1) at(c, 250, 1096 + b, { rot: 0.05 * Math.sin(t * 2.6) }, () => { blot(c, [[-120, -60], [120, -60], [80, 20], [-80, 20]], PAPER, {}); pen(c, [[-120, -60], [120, -60], [80, 20], [-80, 20], [-120, -60]], { w: 11, seed: 6 }); pen(c, [[0, -60], [0, -230], [92, -90], [4, -90]], { w: 11, seed: 8 }); }); pen(c, l, { w: 12, seed: i + 5, wild: 3, k: smoothstep(-0.3 + i * 0.1, 0.35 + i * 0.1, s) }); });
    const u = remap(s, 0.35, 1.2), fx = 470 + u * 190, fy = 1076 - 230 * Math.sin(u * Math.PI); if (u > 0 && u < 1) at(c, fx, fy, { rot: lerp(-0.9, 0.9, u) }, () => { pen(c, [[-60, 0], [-20, -30], [44, 0], [-20, 30], [-60, 0], [-92, -28], [-90, 28], [-60, 0]], { w: 10, seed: 4 }); pen(c, [[20, -6], [22, -4]], { w: 12 }); }); dangle(c, 650 + s * 40, 910, 450, t, 'happy', [-0.4, 0.8]);
  } },
  { id: 'cat', a: 5.9, b: 10, enter: { time: 0.5 }, draw({ ink: c }, t, s) {
    cloud(c, 190 - s * 26, 330, 320, { seed: 51 }); cloud(c, 980 - s * 34, 1330, 380, { seed: 55 }); const oh = s > 0.55; dangle(c, 350, 1326, 700, t, oh ? 'worried' : 'happy', oh ? [0.6, -0.1] : [0.2, 0.4]);
    // the cat has looked after itself
    const k = easeInOutSine(remap(s, 1.7, 3.1)), x = 850 + 12 * Math.sin(t * 1.9), y = lerp(2300, 1150, k); if (k > 0) { cat(c, x, y, 300, { look: s > 3 ? [-0.9, 0] : [0, 0], tail: Math.sin(t * 3), blink: Math.sin(t * 1.7) > 0.95, mouth: 'flat', seed: 9 }); balloon(c, x + 14 + 18 * Math.sin(t * 2), y - 700, 132, [x + 4, y - 268], { lean: 0.06 * Math.sin(t * 2), seed: 7 }); }
  } },
];
void RED;

export const film: FilmDef = { id: 'Film', duration: 10, words, create: (canvas, o) => playFlat(canvas, o, { style: LOOK, shots, words }) };
