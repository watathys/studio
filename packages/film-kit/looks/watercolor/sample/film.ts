// The sample: Grandma walks home the long way.
import { lerp, noise1, smoothstep } from '../../core/util';
import { playFlat, type FlatShot } from '../../flat/engine';
import { at, ellipse, type P } from '../../flat/pen';
import { walk } from '../../flat/rig';
import { talk } from '../../flat/talk';
import { cloud, dog, drops, grass, LOOK, moon, ridge, sky, soul, stroke, tree, under, wash, water, wood, yOn, type Plate, type Soul } from '../../look';
import type { FilmDef } from '../../types';

const words = talk([['Every evening, Grandma walked', 0.2, 1.75], ['the long way home.', 1.85, 3], ['Nobody asked why.', 3.7, 4.9], ['Then one night,', 5.5, 6.5], ['the stars walked with her.', 6.7, 8.6]]);
const GRANDMA: Soul = { coat: '#c8574a', hair: '#b9b3b6', hairdo: 'bun', scarf: '#e9b44c', long: true, holds: 'stick' };

const far = ridge(985, 90, 4, 420), mid = ridge(1130, 80, 9, 520), near = ridge(1322, 46, 14, 700, -300, 1500), front = ridge(1610, 46, 20, 460, -300, 1700), first = ridge(1775, 40, 27, 380, -300, 1800);
const shots: FlatShot<Plate>[] = [
  { id: 'hill', a: 0, b: 2.55, draw({ wash: c, pencil: ink }, t, s) {
    const d = s * 13, wind = 0.6 + 0.4 * Math.sin(t * 1.7);
    sky(c, 1080, '#8fb6cf', '#f3d9b8', '#f6b28a');
    wash(c, ellipse(800 - d * 0.1, 850, 96), '#fff3c9', { over: true, a: 1 });
    cloud(c, 280 + d * 0.5, 330, 620, { seed: 3 }); cloud(c, 900 + d * 0.3, 560, 420, { seed: 8, a: 0.6 });
    at(c, -d * 0.4, 0, {}, () => { wash(c, under(far), '#a9b8cf', { a: 0.75, round: false }); });
    at(c, -d * 0.8, 0, {}, () => { wash(c, under(mid), '#9fb98a', { a: 0.85, round: false }); wood(c, mid, 74, 70, ['#7f9f74', '#91ad79'], 3); });
    for (const g of [c, ink]) { g.save(); g.translate(-d * 1.6, 0); }
    wash(c, under(near), '#d9c46a', { a: 0.95, round: false, over: true }); wash(c, under(near.map((p) => [p[0], p[1] + 90 + noise1(p[0] / 80, 2) * 40] as P)), '#b7b356', { a: 0.6, round: false });
    tree(c, ink, 800, yOn(near, 800) + 10, 1060, ['#e39a4e', '#d9743f', '#edbb5a', '#c9603f'], { sway: 10 * Math.sin(t * 1.2), seed: 5 });
    const x = lerp(250, 560, s / 2.9), y = yOn(near, x) + 6;
    soul(c, ink, { x, y, h: 236, lean: 0.16, ...walk(t * 1.15, { stride: 0.1, lift: 0.035, swing: 0.05, arm: 0.27 }), front: [0.17, -0.12] }, { ...GRANDMA, wind });
    dog(c, ink, x + 190 + 12 * Math.sin(t * 1.5), yOn(near, x + 190) + 6, 78, t * 2.1);
    grass(c, near, 40, 90, '#b3b04c', wind, 3);
    for (const g of [c, ink]) g.restore();
    for (let i = 0; i < 9; i++) { const u = (t * 0.16 + i / 9) % 1, lx = 900 - u * 760 + 40 * Math.sin(t * 2 + i * 2), ly = 520 + i * 40 + u * 720; wash(c, ellipse(lx, ly, 11, 6, t * 3 + i, 8), '#d9743f', { over: true, a: 0.95 }); }
    at(c, -d * 2.6, 0, {}, () => { wash(c, under(front), '#8b9a4e', { a: 0.95, round: false, over: true }); grass(c, front, 150, 80, '#6d8340', wind, 7); });
    // tall grass and late flowers right before us, at the foot of the page
    at(c, -d * 3.8, 0, {}, () => { wash(c, under(first), '#4f6a3c', { a: 1, round: false, over: true }); grass(c, first, 170, 150, '#5b7a40', wind, 13); for (let i = 0; i < 22; i++) { const fx = -40 + i * 66 + 24 * noise1(i, 5), fy = yOn(first, fx) - 70 - 60 * Math.abs(noise1(i * 2.3, 8)), lean = wind * 9 * Math.sin(t * 1.6 + i); wash(c, ellipse(fx + lean, fy, 13, 11, i, 9), ['#d9743f', '#f3d9b8', '#c8574a', '#edbb5a'][i % 4], { over: true, a: 0.95, seed: i }); } });
  } },
  { id: 'lake', a: 2.55, b: 10, enter: { time: 1.1, x: 620, y: 1150 }, draw({ wash: c, pencil: ink }, t, s) {
    const d = s * 9, low = ridge(940, 60, 31, 480), bank = ridge(1352, 26, 33, 500, -300, 1500), reeds = ridge(1740, 50, 37, 420, -300, 1800), falls = smoothstep(4, 6.4, s);
    sky(c, 960, '#2f4a78', '#6d7fa8', '#e2b7a6'); moon(c, 330, 370, 74);
    drops(c, 540, 380, 640, 420, 60, ['#fffbe6'], 5, { over: true, a: 0.9, seed: 4 });
    at(c, -d * 0.4, 0, {}, () => { wash(c, under(low, 980), '#53698f', { a: 0.95, round: false, over: true }); wood(c, low, 60, 80, ['#42587c', '#4c6488'], 6); });
    water(c, 980, 1600, ['#c9a7a8', '#3f5c8a'], t);
    for (let i = 0; i < 12; i++) { const w = 70 - i * 2 + 22 * Math.sin(t * 1.3 + i * 2); stroke(c, [[330 - w, 1002 + i * 26], [330 + w, 1004 + i * 26]], '#fff6d8', 11, { over: true, a: 0.7, min: 0.1 }); }
    for (let i = 0; i < 26; i++) { const u = Math.min(1, Math.max(0, falls * 2.2 - i * 0.045)), x = 120 + (i * 137) % 860, y = lerp(160 + (i * 71) % 500, 1120 + (i * 53) % 210 + 12 * Math.sin(t * 2 + i), u * u); if (falls > 0) { wash(c, ellipse(x, y, 34), '#ffe9a0', { wet: 14, over: true, a: 0.5 }); wash(c, ellipse(x, y, 10), '#fffbe0', { over: true, a: 1 }); } }
    for (const g of [c, ink]) { g.save(); g.translate(-d * 1.6, 0); }
    wash(c, under(bank), '#3d5a57', { a: 1, round: false, over: true }); grass(c, bank, 60, 80, '#52706a', 0.3, 5);
    const x = 300 + s * 62, y = yOn(bank, x) + 6;
    soul(c, ink, { x, y, h: 250, lean: 0.12, ...walk(t * 1.05, { stride: 0.1, lift: 0.035, swing: 0.05, arm: 0.27 }), front: [0.17, -0.12] }, { ...GRANDMA, wind: 0.2 });
    dog(c, ink, x - 170, yOn(bank, x - 170) + 6, 78, t * 1.9, { up: falls });
    for (const g of [c, ink]) g.restore();
    at(c, -d * 3, 0, {}, () => { wash(c, under(reeds), '#22383f', { a: 1, round: false, over: true }); grass(c, reeds, 150, 210, '#2c4a4d', 0.35 + 0.2 * Math.sin(t), 17); for (let i = 0; i < 9; i++) { const u = (t * 0.07 + i * 0.137) % 1, fx = 80 + (i * 211) % 1200, fy = 1640 - 130 * Math.sin(u * 3.1) - (i * 37) % 120; wash(c, ellipse(fx, fy, 26), '#ffe9a0', { wet: 12, over: true, a: 0.45 * Math.sin(u * 3.14) }); wash(c, ellipse(fx, fy, 6), '#fffbe0', { over: true, a: Math.sin(u * 3.14) }); } });
  } },
];

export const film: FilmDef = { id: 'Film', duration: 10, words, create: (canvas, o) => playFlat(canvas, o, { style: LOOK, shots, words }) };
