// The sample: the rooster who sang to the moon.
import { clamp01, easeOutBack, lerp, remap, smoothstep } from '../../core/util';
import { playFlat, type FlatShot } from '../../flat/engine';
import { at, type C2, type P } from '../../flat/pen';
import { talk } from '../../flat/talk';
import { board, cottage, doll, dots, dove, F, flower, frame, heart, hill, LOOK, moonFace, open, rooster, speckle, sprig, sunFace, type Plate } from '../../look';
import type { FilmDef } from '../../types';

const words = talk([['Long ago, a rooster', 0.15, 1.3], ['fell in love', 1.4, 2], ['with the moon.', 2.05, 2.9], ['He sang all night.', 3.5, 4.6], ['The village did not sleep.', 5, 6.5], ['So the moon came down', 7, 8.1], ['for breakfast.', 8.15, 9]]);
/** left and right the same: that is the whole idea of this style */
const both = (c: C2, f: (s: number) => void): void => { for (const s of [1, -1]) at(c, 540, 0, { sx: s }, () => f(s)); };
const song = (t: number) => Math.max(0, Math.sin(t * 5.4)) ** 0.6;

const shots: FlatShot<Plate>[] = [
  { id: 'love', a: 0, b: 2.95, draw({ paint: c }, t) {
    board(c); speckle(c, 90, 60, 1200, '#33507a', 4); hill(c, 1260, 130, F.moss);
    both(c, (s) => { const k = clamp01(0.35 + t * 0.7), sway = 14 * Math.sin(t * 2 + s); const tip = sprig(c, [[430, 1500], [470 - sway, 1240], [390 + sway, 1010], [440 + sway * 1.5, 760]], { k, leaf: 120, w: 18, pairs: 6, berries: F.red }); flower(c, tip[0], tip[1], 120, { k: open(t, 0.5), kind: 'rose', spin: t * 0.4, colors: [F.red, F.gold, F.cream] }); flower(c, 330 + sway * 0.5, 1130, 66, { k: open(t, 0.2), spin: -t * 0.6, colors: [F.sky, F.gold, F.cream] }); dove(c, 330, 560 - 16 * Math.abs(Math.sin(t * 5.4)), 0.8, F.sea, -1, Math.abs(Math.sin(t * 5.4))); });
    moonFace(c, 640, 262 + 12 * Math.sin(t * 1.6), 150, t, { eyes: t > 1.5 ? 'open' : 'shut', look: 0, mouth: t > 1.5 ? 'o' : 'smile' });
    cottage(c, 540, 1356, 390, { lit: 1 }); rooster(c, 486, 880 + 14 * song(t), 480, { sing: song(t), t });
    for (let i = 0; i < 4; i++) { const u = (t * 0.55 + i / 4) % 1; heart(c, 720 - u * 40 + 50 * Math.sin(u * 6 + i), 510 - u * 120, 28, F.red, Math.sin(u * Math.PI) * 1.2); }
    frame(c, t);
  } },
  { id: 'sing', a: 2.95, b: 4.8, enter: { time: 0.8, x: 540, y: 1000 }, draw({ paint: c }, t, s) {
    board(c, '#7d1f1b'); for (let r = 3; r >= 0; r--) { const n = 8 + r * 4, R = 190 + r * 190, k = open(s, 0.1 + r * 0.16); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + (r % 2 ? 1 : -1) * t * 0.18, p: P = [540 + Math.cos(a) * R * k, 760 + Math.sin(a) * R * k]; flower(c, p[0], p[1], 70 + r * 16, { k: k * (0.9 + 0.12 * Math.sin(t * 10.8 - r)), kind: r % 2 ? 'daisy' : 'star', spin: a + t, colors: r % 2 ? [F.gold, F.red, F.cream] : [F.cream, F.gold, F.red] }); } }
    dots(c, [[540, 760]], 250, F.night); rooster(c, 520, 980, 470, { sing: song(t), t, eye: 'shut' }); frame(c, t, { color: F.night });
  } },
  { id: 'village', a: 4.8, b: 6.85, enter: { time: 0.8, x: 540, y: 800 }, draw({ paint: c }, t, s) {
    board(c); speckle(c, 80, 60, 900, '#33507a', 9); moonFace(c, 840, 250, 110, t, { eyes: 'open', look: -1 }); rooster(c, 300, 470, 330, { sing: song(t), t });
    cottage(c, 300, 800, 370, { roof: F.sea, lit: 1 }); cottage(c, 780, 826, 410, { lit: 1 }); hill(c, 850, 70, F.moss);
    const beat = Math.sin(t * 5.4), people = [{ x: 230, h: 560, coat: F.sea, scarf: F.red }, { x: 540, h: 640, coat: F.red, man: true }, { x: 850, h: 560, coat: F.gold, scarf: F.leaf }] as const;
    people.forEach((p, i) => doll(c, p.x, 1346, p.h, { ...p, rock: 0.11 * Math.sin(t * 5.4 + i * 1.6), hop: 26 * Math.max(0, beat * (i % 2 ? 1 : -1)), eyes: i === 1 ? 'cross' : s > 0.8 ? 'cross' : 'wide', mouth: 'grim', look: -1, holds: 'pillow' })); frame(c, t);
  } },
  { id: 'breakfast', a: 6.85, b: 10, enter: { time: 0.8, x: 540, y: 900 }, draw({ paint: c }, t, s) {
    board(c, '#1f6f72'); hill(c, 1452, 34, F.rust); sunFace(c, 540, 290, 115, t, { eyes: 'side', look: 0 }); both(c, () => { sprig(c, [[450, 1210], [420, 900], [460, 540]], { leaf: 100, w: 16, pairs: 5, color: '#2b9a78', berries: F.gold, k: clamp01(s * 1.4) }); });
    const down = easeOutBack(remap(s, 0.2, 0.9), 1.2); moonFace(c, 760, lerp(-300, 790, down) + 8 * Math.sin(t * 3), 190, t, { eyes: s > 1.4 ? 'shut' : 'open', look: -1, mouth: 'smile' }); rooster(c, 270, 1030, 540, { sing: 0.2 * song(t), t, eye: s > 1.6 ? 'shut' : 'open' });
    c.fillStyle = F.cream; c.fillRect(40, 1020, 1000, 90); for (let i = 0; i < 14; i++) { dots(c, [[76 + i * 71, 1110]], 36, F.cream); flower(c, 76 + i * 71, 1076, 25, { colors: [F.red, F.gold, F.cream] }); } c.fillStyle = F.rust; c.fillRect(140, 1140, 40, 330); c.fillRect(900, 1140, 40, 330);
    for (const [x, k] of ([[470, 0.6], [600, 0.8]] as const)) { const o = open(s, k); at(c, x, 1018, { s: o }, () => { c.fillStyle = F.sky; c.beginPath(); c.ellipse(0, -14, 46, 24, 0, 0, Math.PI); c.fill(); c.beginPath(); c.ellipse(0, -44, 28, 40, 0, 0, 7); c.fillStyle = F.cream; c.fill(); dots(c, [[-8, -52], [10, -44], [0, -30]], 4, F.red); }); }
    if (s > 1.3) heart(c, 530, 650 - 20 * smoothstep(1.3, 2.4, s), 44, F.red, open(s, 1.3)); frame(c, t, { color: F.rust });
  } },
];
export const film: FilmDef = { id: 'Film', duration: 10, words, create: (canvas, o) => playFlat(canvas, o, { style: LOOK, shots, words }) };
