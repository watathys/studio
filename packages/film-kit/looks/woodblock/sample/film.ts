// The sample: a fisherman follows one fish along a whole scroll.
import { lerp, smoothstep } from '../../core/util';
import { playFlat, type FlatShot } from '../../flat/engine';
import { ellipse, fill, type C2, type P } from '../../flat/pen';
import { talk } from '../../flat/talk';
import { boat, bokashi, BLUE, fish, greatWave, INDIGO, INK, knife, LOOK, mist, mountain, PALE, pine, rain, RED, robed, SNOW, splash, swellLine, type Plate, type Robe } from '../../look';
import type { FilmDef } from '../../types';

const words = talk([['A fisherman chased', 0.15, 1.2], ['one fish', 1.25, 1.8], ['across the whole sea.', 1.85, 3], ['Through the rain.', 3.7, 4.7], ['Past the mountain.', 5.4, 6.5], ['The fish was only', 7.4, 8.3], ['being polite.', 8.35, 9.2]]);
const MAN: Robe = { cloth: '#3d6a94', print: 'stripe', printColor: '#a9c9cf', sash: RED, hat: 'straw' };
/** the man in the boat: he leans on his line */
const crew = (t: number, eyes: Robe['eyes'], pull: number) => (c: C2, k: C2): void => {
  const j = robed(c, k, { x: -40, y: 6, h: 330, face: 1, lean: 0.1 - pull * 0.36, crouch: 0.3 + pull * 0.2, front: [0.3, 0.05 + 0.03 * Math.sin(t * 7)], back: [0.24, -0.02], footF: [0.12, 0], footB: [-0.14, 0] }, { ...MAN, eyes, mouth: eyes === 'wide' ? 'open' : 'line' });
  const tip: P = [j.haF[0] + 270, j.haF[1] - 190 + pull * 40]; knife(k, [[j.haB[0] - 30, j.haB[1] + 26], j.haF, tip], 9);
};
const line_ = (k: C2, a: P, b: P, sag: number) => knife(k, [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag], b], 3);

const shots: FlatShot<Plate>[] = [
  { id: 'wave', a: 0, b: 3.35, draw({ color: c, key: k }, t, s) {
    const run = s * 150; c.fillStyle = '#efd9ae'; c.fillRect(-60, -60, 1200, 1300); bokashi(c, -20, 330, '#3f6f9c', 'rgba(79,134,180,0)'); bokashi(c, 1240, 820, '#e3a487', 'rgba(230,165,143,0)');
    mountain(c, k, 860 - run * 0.12, 1130, 560, 250); mist(c, k, 560 - run * 0.2, 930, 420, SNOW, 2);
    swellLine(c, k, 1180, 70, 330, run * 0.5, [BLUE, INDIGO], 0.3);
    const curl = 0.55 + 0.45 * smoothstep(0, 3.2, s); greatWave(c, k, 470 - run * 0.42, 1500, 1010 + 60 * Math.sin(s * 1.1), curl, t);
    const bob = Math.sin(t * 2.6), bx = 450 + run * 0.12, by = 1330 + bob * 26, tilt = -0.2 + 0.1 * Math.sin(t * 2.6 + 1);
    boat(c, k, bx, by, 0.86, tilt, crew(t, 'wide', 0.5 + 0.5 * Math.sin(t * 3)));
    const u = (s * 0.55 + 0.34) % 1, fx = 770 + u * 200, fy = 1260 - Math.sin(u * Math.PI) * 430; fish(c, k, fx, fy, 0.86, lerp(-1, 1, u) * 0.95, Math.sin(t * 14));
    line_(k, [bx + 232, by - 400], [fx + 60, fy], 60);
    swellLine(c, k, 1440, 120, 460, run * 1.4 + 60, [INDIGO, BLUE], 0.7); if (u > 0.86 || u < 0.16) splash(c, k, u > 0.5 ? 975 : 775, 1400, 200, 1);
    swellLine(c, k, 1640, 90, 380, run * 2.1, ['#1f3a66', BLUE], 0.1);
  } },
  { id: 'rain', a: 3.35, b: 5.2, enter: { time: 0.7 }, draw({ color: c, key: k }, t, s) {
    const run = s * 170; c.fillStyle = '#b9c2bd'; c.fillRect(-60, -60, 1200, 1400); bokashi(c, -20, 520, '#3a4a60', 'rgba(90,110,130,0)');
    pine(c, k, 120 - run * 0.4, 1240, 1.35); swellLine(c, k, 1230, 60, 300, run * 0.6, ['#6d8ea0', PALE], 0.2);
    boat(c, k, 520 + run * 0.16, 1370 + 18 * Math.sin(t * 2.4), 1, 0.05 * Math.sin(t * 2.4), crew(t, 'cross', 0.1));
    swellLine(c, k, 1450, 70, 380, run * 1.3, [INDIGO, BLUE], 0.6); fish(c, k, 860, 1540 + 14 * Math.sin(t * 3), 0.7, -0.2, Math.sin(t * 12)); swellLine(c, k, 1640, 70, 330, run * 1.9, ['#1f3a66', BLUE], 0.4); rain(k, t);
  } },
  { id: 'mountain', a: 5.2, b: 7.2, enter: { time: 0.7 }, draw({ color: c, key: k }, t, s) {
    const run = s * 150; c.fillStyle = '#f0c98f'; c.fillRect(-60, -60, 1200, 1300); bokashi(c, -20, 420, RED, 'rgba(194,65,47,0)');
    mountain(c, k, 420 - run * 0.15, 1220, 1420, 660, '#7d3a34'); mist(c, k, 60 - run * 0.4, 880, 460, SNOW, 3); mist(c, k, 700 - run * 0.4, 1040, 480, SNOW, 2);
    swellLine(c, k, 1240, 26, 260, run * 0.5, [PALE, BLUE], 0.2); boat(c, k, 380 + run * 0.2, 1390 + 8 * Math.sin(t * 2), 0.82, 0.03 * Math.sin(t * 2), crew(t, 'calm', 0)); fish(c, k, 830 + run * 0.2, 1440 + 8 * Math.sin(t * 2.4), 0.6, 0, Math.sin(t * 9)); swellLine(c, k, 1500, 40, 340, run, [BLUE, INDIGO], 0.5);
  } },
  { id: 'polite', a: 7.2, b: 10, enter: { time: 0.7 }, draw({ color: c, key: k }, t, s) {
    c.fillStyle = '#f2dfb6'; c.fillRect(-60, -60, 1200, 1300); bokashi(c, 1240, 700, '#e9b08d', 'rgba(230,165,143,0)'); const sun = ellipse(380, 620, 210, 210, 0, 50); fill(c, sun, RED); mist(c, k, 60, 660, 420, SNOW, 2);
    swellLine(c, k, 1240, 30, 300, s * 40, [PALE, BLUE], 0.1); boat(c, k, 330, 1400 + 8 * Math.sin(t * 2), 0.95, 0.03 * Math.sin(t * 2), crew(t, s > 1 ? 'wide' : 'calm', 0));
    const bow = smoothstep(0.6, 1.3, s); fish(c, k, 850, 1290 + 10 * Math.sin(t * 2.4), 0.95, lerp(-1.25, -1.9, bow) + Math.PI, 0.3 * Math.sin(t * 6), { eye: 'polite', flip: -1 }); swellLine(c, k, 1470, 60, 420, s * 90, [INDIGO, BLUE], 0.4);
  } },
];
void INK;
export const film: FilmDef = { id: 'Film', duration: 10, words, create: (canvas, o) => playFlat(canvas, o, { style: LOOK, shots, words }) };
