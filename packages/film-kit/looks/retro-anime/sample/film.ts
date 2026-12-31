// The sample: every day at sunset she raced the last train.
import { easeInOutSine, easeOutBack, easeOutCubic, lerp, remap, smoothstep } from '../../core/util';
import { playFlat, type FlatShot } from '../../flat/engine';
import { at, ellipse, fill, rect } from '../../flat/pen';
import { talk } from '../../flat/talk';
import { bands, bounce, burst, bust, cloud, drift, fence, gleam, head, hero, LOOK, onThrees, panel, RACER, road, run, sky, skyline, streaks, sun, train, viaduct, wires, type Face, type Plate } from '../../look';
import type { FilmDef } from '../../types';

const words = talk([['Every day at sunset,', 0.15, 1.35], ['she raced the last train.', 1.65, 3.2], ['Every day,', 3.9, 4.5], ['she lost.', 4.7, 5.4], ['Today,', 6.3, 6.8], ['she did not.', 7.3, 8.3]]);
const HER: Face = { hair: 'wild', iris: ['#1b3f8f', '#58c8f0'] };

const shots: FlatShot<Plate>[] = [
  { id: 'eyes', a: 0, b: 1.55, draw({ bg, cel, glow }, t) {
    const d = onThrees(t), push = easeInOutSine(t / 1.6); sky(bg, 'sunset', 1250); sun(bg, glow, 800, 620, 250, t); cloud(bg, 240 - t * 14, 640, 760, { seed: 3 }); cloud(bg, 960 - t * 10, 960, 620, { seed: 8 }); bands(bg, 900, 5, '#ffcf8a', 2, t * 30); skyline(bg, glow, 1330, { high: 330, w: 92, color: '#7a3f78', seed: 4, dx: 200 + t * 26, lights: 0.25 }); skyline(bg, glow, 1500, { high: 420, w: 150, color: '#43265f', seed: 9, dx: 90 + t * 60, lights: 0.4 });
    const turn = t > 0.75; bust(cel, glow, 500 - push * 16, 860, 1.36, { ...HER, t: d, wind: 0.75, open: d > 0.6 && d < 0.75 ? 0.1 : turn ? 0.86 : 1, look: turn ? [0.9, 0] : [-0.2, -0.3], brow: turn ? 'fierce' : 'calm', mouth: turn ? 'smile' : 'calm', shine: 1 }, RACER, { tilt: turn ? 0.03 : -0.03 });
    drift(cel, t, { n: 16, color: '#ffb3b8', size: 15 }); if (t > 0.9) gleam(glow, 430, 800, 210, remap(t, 0.9, 1.5));
  } },
  { id: 'race', a: 1.55, b: 3.7, enter: { time: 0.36 }, draw({ bg, cel, glow }, t, s) {
    const d = onThrees(t, 12), v = t * 900; sky(bg, 'sunset', 1200); sun(bg, glow, 300, 450, 210, t); cloud(bg, 860 - s * 20, 330, 700, { seed: 5, lit: -1 }); bands(bg, 690, 4, '#ffcf8a', 5, -v * 0.04); skyline(bg, glow, 960, { high: 300, w: 84, color: '#8a4580', seed: 3, dx: v * 0.1, lights: 0.25 }); skyline(bg, glow, 1080, { high: 330, w: 140, color: '#54306e', seed: 6, dx: v * 0.22, lights: 0.35 });
    const lead = lerp(1010, 1180, easeInOutSine(s / 2.1)); wires(bg, 680, { dx: v * 0.6, high: 440 }); train(cel, glow, lead, 680, 236, { cars: 3 }); viaduct(cel, glow, 680, { dx: v * 0.6, tall: 560 }); road(cel, 1174, v); fence(cel, glow, 1194, v * 1.0);
    const ph = d * 1.9, x = lerp(330, 560, easeInOutSine(s / 2.1)), H = 780; fill(cel, ellipse(x, 1322, 150, 20), 'rgba(40,16,60,0.5)'); hero(cel, glow, { x, y: 1310 - bounce(ph) * H, h: H, face: 1, ...run(ph) }, { ...HER, t: d, wind: 1, brow: 'fierce', mouth: 'grit', look: [0.8, -0.2] }); streaks(glow, t, { n: 16, colors: ['rgba(255,240,210,0.55)'], speed: 5200, thick: 0.8 });
  } },
  { id: 'split', a: 3.7, b: 5.75, enter: null, draw({ bg, cel, glow }, t, s) {
    const d = onThrees(t, 12), all = [bg, cel, glow]; sky(bg, 'dusk'); streaks(bg, t, { colors: ['#5a2f8a', '#e0257a', '#2a1a5e'], n: 80, thick: 2.4 });
    panel(all, 40, 690, 60, easeOutBack(remap(s, 0, 0.24), 1.1), -1200, () => { fill(bg, rect(-20, -40, 1120, 900), '#e0452e'); streaks(bg, t, { n: 50, colors: ['#ffb04a', '#ff7a3c', '#fff0c0'] }); at(cel, 470, 400, { s: 2.5 }, () => { glow.save(); glow.setTransform(cel.getTransform()); head(cel, glow, { ...HER, t: d, wind: 1, brow: 'fierce', look: [0.9, -0.1], shine: 1 }); glow.restore(); }); });
    panel(all, 690, 1230, 60, easeOutBack(remap(s, 0.3, 0.54), 1.1), 1200, () => { sky(bg, 'dusk', 1230); streaks(bg, t, { n: 40, colors: ['#ff9a5a', '#8a3f94'] }); train(cel, glow, lerp(700, 1010, s / 2), 1190, 420, { cars: 2, stripe: '#ff6a2e' }); });
    panel(all, 1230, 1990, 60, easeOutBack(remap(s, 0.6, 0.84), 1.1), -1200, () => { sky(bg, 'sunset', 1900); road(bg, 1780, t * 1500); hero(cel, glow, { x: 480, y: 1810 - bounce(d * 1.9) * 1500, h: 1500, face: 1, ...run(d * 1.9) }, { ...HER, t: d, wind: 1, brow: 'fierce' }); streaks(glow, t, { n: 14, colors: ['rgba(255,240,210,0.6)'] }); });
  } },
  { id: 'leap', a: 5.75, b: 7.5, enter: { time: 0.36 }, draw({ bg, cel, glow }, t, s) {
    const d = onThrees(t, 12), k = easeOutCubic(s / 1.1), slow = remap(s, 0.5, 1.75); sky(bg, 'sunset', 1500); sun(bg, glow, 540, 820, 420, t); cloud(bg, 180, 1180, 700, { seed: 12 }); cloud(bg, 930, 1240, 640, { seed: 15, lit: -1 }); skyline(bg, glow, 1640, { high: 300, w: 100, color: '#54306e', seed: 7, dx: 300 + s * 30, lights: 0.4 }); burst(glow, 540, 820, 520, Math.floor(t * 12), { n: 60, color: 'rgba(255,238,200,0.5)' });
    hero(cel, glow, { x: lerp(120, 560, k) + slow * 40, y: lerp(1900, 1330, k) - 40 * Math.sin(slow * Math.PI), h: 1040, face: 1, lean: 0.3, nod: -0.24, front: [0.3, 0.2], back: [-0.28, 0.06], elbow: -1, footF: [0.3, 0.2], footB: [-0.34, 0.2] }, { ...HER, t: d, wind: 0.9, brow: 'fierce', mouth: 'shout', look: [0.7, -0.6], shine: 1 }); drift(cel, t, { n: 24, color: '#fff0d8', size: 10, vy: 500, vx: -300 }); void smoothstep;
  } },
  { id: 'won', a: 7.5, b: 10, enter: { time: 0.5, how: 1 }, draw({ bg, cel, glow }, t, s) {
    const d = onThrees(t); sky(bg, 'dusk', 1300); cloud(bg, 860, 520, 720, { seed: 21, tones: ['#4a2f86', '#b4549a', '#ffb48a'], lit: -1 }); skyline(bg, glow, 1240, { high: 420, w: 120, color: '#2b1a52', edge: '#e8657e', seed: 5, dx: 40 + s * 8, lights: 0.55 }); train(cel, glow, 760 - easeOutCubic(s / 2.4) * 250, 1190, 330, { cars: 2 }); fill(cel, rect(-20, 1190, 1120, 800), '#3a2050'); fill(cel, rect(-20, 1190, 1120, 20), '#ffb07a'); drift(glow, t, { n: 20, color: 'rgba(255,214,140,0.8)', size: 8, vy: -90, vx: -60 });
    const j = s > 0.9; bust(cel, glow, 640, 880, 1.2, { ...HER, t: d, wind: 0.35, happy: j, mouth: j ? 'grin' : 'open', brow: j ? 'up' : 'sad', blush: 0.9, sweat: 1, look: [0.6, -0.2], shine: 1 }, RACER, { tilt: j ? 0.1 : -0.02, face: -1 }); if (j) gleam(glow, 860, 610, 240, remap(s, 1, 1.9));
  } },
];
export const film: FilmDef = { id: 'Film', duration: 10, words, create: (canvas, o) => playFlat(canvas, o, { style: LOOK, shots, words }) };
