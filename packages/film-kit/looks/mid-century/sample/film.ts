// The sample: Frank has eleven meetings. Frank also has legs.
import { clamp01, easeOutBack, easeSnap, lerp, remap } from '../../core/util';
import { playFlat, type FlatShot } from '../../flat/engine';
import { at, type P } from '../../flat/pen';
import { between, type Pose } from '../../flat/rig';
import { talk } from '../../flat/talk';
import { burst, C, clockFace, disc, folk, ground, leafTree, LOOK, snap, talker, town, type Folk, type Plate } from '../../look';
import type { FilmDef } from '../../types';

const words = talk([['Meet Frank.', 0.15, 0.95], ['Frank has eleven meetings today.', 1.25, 2.9], ['Frank also has legs.', 3.9, 5.2], ['Goodbye, Frank.', 7.2, 8.3]]);
const FRANK: Folk = { suit: C.blue, trousers: C.ink, hat: C.ink, tie: C.tomato, shape: 'wedge', holds: 'case' };
const BOX = [C.cream, C.mustard, C.pink, C.sky] as const;
const SPOTS: P[] = [[250, 330], [820, 300], [200, 640], [890, 610], [540, 240], [330, 900], [900, 900], [150, 1130], [600, 470], [840, 1160], [470, 690]];

const shots: FlatShot<Plate>[] = [
  { id: 'meet', a: 0, b: 1.12, draw({ flat: c, key: k }, t) {
    ground(c, C.mustard, C.tomato, 1226, 60);
    const turn_ = 9 + Math.floor(t * 8) / 8 * 1.2;
    clockFace(c, k, 600, 540, 420 * (0.9 + 0.1 * snap(t, -0.1, 0.2)), turn_, { face: C.cream });
    const tip = snap(t, 0.42, 0.2) - snap(t, 0.8, 0.16), y = 1306, x = lerp(300, 420, snap(t, -0.12, 0.3));
    const stand: Pose = { x, y, h: 1000, face: 1, lean: 0.02, front: [0.2, -0.36], back: [-0.15, -0.34] };
    folk(c, k, { ...between(stand, { ...stand, lean: 0.12, back: [0.02, 0.17], nod: 0.14 }, tip), squash: 1 + 0.05 * Math.sin(clamp01((t - 0.05) * 4) * Math.PI) }, { ...FRANK, eyes: tip > 0.5 ? 'shut' : 'open', mouth: 'smile' });
    burst(c, 900, 250, 120 * snap(t, 0.5), C.tomato, { rot: Math.floor(t * 8) * 0.2 });
  } },
  { id: 'meetings', a: 1.12, b: 3.7, enter: { time: 0.36, how: 0 }, draw({ flat: c, key: k }, t, s) {
    ground(c, C.teal, '#17565b', 1226, -40);
    const n = s < 0.25 ? 0 : Math.min(11, Math.floor((s - 0.25) / 0.135) + 1), press = remap(n, 0, 11);
    folk(c, k, { x: 540, y: 1312, h: lerp(860, 770, press), face: Math.floor(s * 4) % 2 ? -1 : 1, crouch: press * 0.6, front: [0.16, -0.3], back: [-0.16, -0.3], squash: 1 + press * 0.12 }, { ...FRANK, eyes: 'wide', mouth: n > 6 ? 'o' : 'grim', suit: C.tomato, tie: C.ink });
    for (let i = 0; i < n; i++) { const a = 0.25 + i * 0.135, [x, y] = SPOTS[i]; talker(c, k, x, y, 270, BOX[i % 4], Math.abs(Math.sin(s * 13 + i * 1.7)), { s: snap(s, a, 0.16), tail: x > 540 ? -0.25 : 0.12 }); }
  } },
  { id: 'legs', a: 3.7, b: 7, enter: { time: 0.36, how: 1 }, draw({ flat: c, key: k }, t, s) {
    ground(c, C.pink, C.olive, 1226, 0); disc(c, 800, 420, 170, C.cream);
    const go = Math.max(0, s - 0.9), step = go * 1.9, whole = Math.floor(step), u = whole + easeSnap(clamp01((step - whole) * 1.5)), tall = snap(s, 0.3, 0.32);
    at(c, 0, 0, {}, () => { town(c, k, 1230, [C.teal, C.mustard, C.tomato, C.blue], { x: -40 - u * 190, h: 380, n: 11 }); });
    const f = (v: number): P => { const m = ((v % 2) + 2) % 2, w = m < 1 ? lerp(0.26, -0.26, m) : lerp(-0.26, 0.26, m - 1); return [w, m < 1 ? 0 : Math.sin((m - 1) * Math.PI) * 0.14]; };
    folk(c, k, { x: 480, y: 1308, h: lerp(600, 1040, tall), face: 1, lean: 0.04, footF: go ? f(u) : [0.08, 0], footB: go ? f(u + 1) : [-0.08, 0], front: [0.2, -0.3], back: [-0.2, -0.2] }, { ...FRANK, legs: lerp(0.3, 0.66, tall), eyes: 'up', mouth: 'smile' });
  } },
  { id: 'bye', a: 7, b: 10, enter: { time: 0.36, how: 2 }, draw({ flat: c, key: k }, t, s) {
    ground(c, C.sky, C.mustard, 1140, 30); burst(c, 780, 380, 330, C.cream, { n: 16, rot: Math.floor(t * 6) * 0.1, k: snap(s, 0.1) }); disc(c, 780, 380, 130, C.mustard);
    leafTree(c, k, 180, 1186, 620, C.olive, 0.06); leafTree(c, k, 340, 1226, 420, C.teal, 0.04);
    const throw_ = snap(s, 1.1, 0.2), fly = remap(s, 1.15, 2.6);
    folk(c, k, { x: 590, y: 1306, h: 880, face: 1, lean: -0.08 * throw_, front: throw_ > 0.5 ? [0.2, 0.3] : [0.02, 0.17], back: throw_ > 0.5 ? [-0.22, 0.28] : [-0.15, -0.34], elbow: throw_ > 0.5 ? -1 : 1 }, { ...FRANK, hat: throw_ > 0.5 ? null : C.ink, hair: C.ink, hairdo: 'side', holds: null, eyes: throw_ > 0.5 ? 'shut' : 'open', mouth: 'smile', suit: C.tomato });
    if (throw_ > 0.5) at(k, 700 + fly * 260, 306 - 620 * fly + 700 * fly * fly, { rot: Math.floor(fly * 14) * 0.7 }, () => { k.fillStyle = C.ink; k.fillRect(-46, -56, 92, 62); k.fillRect(-90, 0, 180, 20); });
  } },
];
void easeOutBack;
export const film: FilmDef = { id: 'Film', duration: 10, words, create: (canvas, o) => playFlat(canvas, o, { style: LOOK, shots, words }) };
