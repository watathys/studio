// The ground, the frame that every page has, sun and moon with faces, houses, and the animals.
import { at, brush, curve, ellipse, fill, inside, line, polar, rect, type C2, type P } from '../flat/pen';
import { comma, dots, F, flower, heart, petal, ring } from './paint';

export function board(c: C2, color: string = F.night): void { fill(c, rect(-20, -20, 1120, 1960), color); }
/** the painted frame: scallops, dots, a flower in each corner and in the middle of the sides. t turns the flowers */
export function frame(c: C2, t: number, o: { color?: string; flowers?: number } = {}): void {
  const col = o.color ?? F.rust, k = o.flowers ?? 1; fill(c, rect(-20, -20, 1120, 70), col); fill(c, rect(-20, 1870, 1120, 70), col); fill(c, rect(-20, -20, 66, 1960), col); fill(c, rect(1034, -20, 66, 1960), col);
  for (let i = 0; i < 14; i++) for (const y of [50, 1870]) { fill(c, ellipse(77 + i * 71.2, y, 35, 26), col); dots(c, [[77 + i * 71.2, y + (y < 100 ? 8 : -8)]], 6, F.gold); }
  for (let i = 0; i < 25; i++) for (const x of [46, 1034]) { fill(c, ellipse(x, 96 + i * 72, 26, 36), col); dots(c, [[x + (x < 100 ? 8 : -8), 96 + i * 72]], 6, F.gold); }
  if (k) for (const [x, y] of [[62, 62], [1018, 62], [62, 1858], [1018, 1858]] as const) flower(c, x, y, 78 * k, { kind: 'rose', spin: t * 0.4 * (x < 500 ? 1 : -1), colors: [F.gold, F.red, F.cream] });
}
/** a face for the sun, the moon, a flower: eyes, a long nose, red cheeks */
export function visage(c: C2, x: number, y: number, r: number, o: { eyes?: 'open' | 'shut' | 'side'; mouth?: 'smile' | 'sing' | 'o'; look?: number; line?: string } = {}): void {
  const col = o.line ?? F.rust; for (const s of [-1, 1]) {
    comma(c, [[x + s * r * 0.14, y - r * 0.36], [x + s * r * 0.36, y - r * 0.46], [x + s * r * 0.58, y - r * 0.32]], r * 0.09, col);
    if (o.eyes === 'shut') brush(c, curve([[x + s * r * 0.2, y - r * 0.14], [x + s * r * 0.36, y - r * 0.05], [x + s * r * 0.52, y - r * 0.14]]), col, () => r * 0.05);
    else { fill(c, ellipse(x + s * r * 0.36, y - r * 0.13, r * 0.17, r * 0.12), F.cream); dots(c, [[x + s * r * 0.36 + (o.look ?? 0) * r * 0.07, y - r * 0.13]], r * 0.085, F.deep); }
    fill(c, ellipse(x + s * r * 0.54, y + r * 0.17, r * 0.16, r * 0.16), F.red); ring(c, x + s * r * 0.54, y + r * 0.17, r * 0.08, r * 0.08, 5, r * 0.018, F.cream);
  }
  brush(c, curve([[x + r * 0.05, y - r * 0.3], [x + r * 0.09, y + r * 0.08], [x, y + r * 0.17], [x - r * 0.09, y + r * 0.1]]), col, () => r * 0.045);
  if (o.mouth === 'sing' || o.mouth === 'o') { fill(c, ellipse(x, y + r * 0.44, r * 0.13, r * (o.mouth === 'sing' ? 0.2 : 0.12)), F.rust); } else fill(c, [[x - r * 0.24, y + r * 0.36], [x, y + r * 0.42], [x + r * 0.24, y + r * 0.36], [x, y + r * 0.56]], F.red, true);
}
export function sunFace(c: C2, x: number, y: number, r: number, t: number, o: Parameters<typeof visage>[4] = {}): void { for (let i = 0; i < 16; i++) petal(c, x, y, t * 0.25 + (i / 16) * 6.283, r * (i % 2 ? 1.75 : 1.5), r * 0.42, i % 2 ? F.red : F.gold, { tip: F.cream }); fill(c, ellipse(x, y, r, r), F.gold); ring(c, x, y, r * 0.9, r * 0.9, 26, r * 0.03, F.cream); visage(c, x, y, r * 0.86, o); }
export function moonFace(c: C2, x: number, y: number, r: number, t: number, o: Parameters<typeof visage>[4] = {}): void {
  for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283 + t * 0.15; dots(c, [polar([x, y], a, r * 1.24)], r * (i % 2 ? 0.035 : 0.06), i % 2 ? F.gold : F.cream); }
  fill(c, ellipse(x, y, r, r), F.cream); ring(c, x, y, r * 0.88, r * 0.88, 30, r * 0.022, F.gold); for (let i = 0; i < 8; i++) comma(c, [polar([x, y], 2.2 + i * 0.27, r * 0.8), polar([x, y], 2.3 + i * 0.27, r * 0.66)], r * 0.07, F.sky); visage(c, x, y, r * 0.84, { line: '#34507a', ...o });
}
export function cottage(c: C2, x: number, y: number, w: number, o: { wall?: string; roof?: string; lit?: number } = {}): void {
  const h = w * 0.72; fill(c, rect(x - w / 2, y - h, w, h), o.wall ?? F.cream); fill(c, [[x - w * 0.62, y - h], [x, y - h * 1.95], [x + w * 0.62, y - h]], o.roof ?? F.red);
  inside(c, [[x - w * 0.62, y - h], [x, y - h * 1.95], [x + w * 0.62, y - h]], () => { for (let r = 0; r < 6; r++) for (let i = -5; i < 6; i++) { c.beginPath(); c.arc(x + (i + (r % 2) * 0.5) * w * 0.15, y - h - w * 0.02 - r * w * 0.12, w * 0.075, 0, Math.PI); c.strokeStyle = F.cream; c.lineWidth = w * 0.012; c.stroke(); } });
  fill(c, [[x - w * 0.13, y], [x - w * 0.13, y - h * 0.5], [x, y - h * 0.64], [x + w * 0.13, y - h * 0.5], [x + w * 0.13, y]], F.sea); heart(c, x, y - h * 0.4, w * 0.055, F.red);
  for (const s of [-1, 1]) { const q = x + s * w * 0.31; fill(c, rect(q - w * 0.1, y - h * 0.72, w * 0.2, h * 0.34), o.lit ? F.gold : F.night); line(c, [[q, y - h * 0.72], [q, y - h * 0.38]], F.cream, w * 0.015); line(c, [[q - w * 0.1, y - h * 0.55], [q + w * 0.1, y - h * 0.55]], F.cream, w * 0.015); for (const d of [-1, 1]) fill(c, rect(q + d * w * 0.125 - w * 0.025, y - h * 0.74, w * 0.05, h * 0.38), F.red); flower(c, q, y - h * 0.24, w * 0.055, { colors: [F.rose, F.gold, F.cream] }); }
}
/** the rooster. Its beak opens (sing 0 to 1), its neck stretches with it, its tail sways */
export function rooster(c: C2, x: number, y: number, h: number, o: { sing?: number; t?: number; flip?: number; eye?: 'open' | 'shut' } = {}): void {
  const { sing = 0, t = 0, flip = 1 } = o;
  at(c, x, y, { sx: flip, s: h / 1000 }, () => {
    const tail = [F.sea, F.gold, F.red, F.leaf, F.cream, F.sky]; tail.forEach((col, i) => { const s = Math.sin(t * 2.6 + i * 0.5) * 14, a: P[] = [[-190, -430], [-330 - i * 22, -640 + i * 20 + s], [-470 - i * 8, -640 + i * 74 + s], [-500 + i * 12, -470 + i * 76 + s]]; brush(c, curve(a), col, (k) => 26 + 54 * Math.sin(Math.min(1, k * 1.1) * Math.PI * 0.9)); comma(c, [a[3], a[2], [(a[2][0] + a[1][0]) / 2, (a[2][1] + a[1][1]) / 2]], 20, i === 4 ? F.red : F.cream); });
    for (const d of [-40, 70]) { line(c, [[d, -170], [d + 6, -30]], F.gold, 20); for (const f of [-46, 4, 54]) line(c, [[d + 6, -30], [d + 6 + f, 0]], F.gold, 15); }
    fill(c, [[-260, -420], [-190, -250], [0, -150], [180, -210], [270, -400], [230, -560], [60, -470], [-120, -470]], F.red, true);
    const up = -40 * sing, hx = 236 + 26 * sing, hy = -800 + up; fill(c, [[120, -330], [276, -400], [330, -600], [hx + 74, hy + 20], [hx, hy - 60], [hx - 76, hy + 10], [120, -620], [60, -470]], F.gold, true);
    for (let i = 0; i < 7; i++) comma(c, [[hx - 40 + i * 15, hy + 84], [170 + i * 20, -560], [110 + i * 32, -390 + (i % 2) * 34]], 25, i % 2 ? F.red : F.cream);
    // the wing is a flower garden
    fill(c, [[-190, -400], [-60, -480], [90, -420], [60, -300], [-60, -240], [-170, -300]], F.sea, true); flower(c, -40, -360, 74, { spin: t * 0.3, colors: [F.gold, F.red, F.cream] }); for (let i = 0; i < 5; i++) comma(c, [[-170 + i * 26, -290 + i * 14], [-220 + i * 22, -250 + i * 18], [-250 + i * 22, -196 + i * 14]], 22, i % 2 ? F.gold : F.cream); ring(c, -40, -360, 100, 88, 16, 6, F.cream);
    for (let i = 0; i < 4; i++) fill(c, ellipse(hx - 56 + i * 34, hy - 92 - (i === 1 || i === 2 ? 26 : 0), 27, 48, (i - 1.5) * 0.25), F.red);
    const g = 0.16 + 0.42 * sing; fill(c, [[hx + 58, hy - 28], [hx + 160, hy - 6 - 90 * g], [hx + 62, hy + 8]], F.cream); fill(c, [[hx + 56, hy + 4], [hx + 140, hy + 16 + 80 * g], [hx + 48, hy + 34]], F.gold); fill(c, [[hx + 50, hy + 30], [hx + 86, hy + 60], [hx + 66, hy + 122], [hx + 30, hy + 74]], F.red, true);
    if (o.eye === 'shut') line(c, [[hx - 4, hy - 20], [hx + 14, hy - 10], [hx + 34, hy - 20]], F.deep, 9, { round: true }); else { dots(c, [[hx + 14, hy - 16]], 26, F.cream); dots(c, [[hx + 18, hy - 16]], 14, F.deep); }
    ring(c, 0, -210, 150, 40, 12, 7, F.gold, 0.2);
  });
}
/** a small bird, to put in pairs on both sides of something */
export function dove(c: C2, x: number, y: number, s: number, color: string, flip = 1, wing = 0): void { at(c, x, y, { sx: flip * s, sy: s }, () => { fill(c, [[-120, 20], [-190, 70], [-210, 30], [-180, -10], [-60, -30], [20, -90], [80, -96], [110, -60], [150, -46], [106, -30], [70, 40], [-20, 66]], color, true); at(c, -20, -10, { rot: -0.6 * wing }, () => { fill(c, [[40, 0], [-30, -40], [-110, -30], [-60, 26], [10, 36]], F.cream, true); for (let i = 0; i < 3; i++) comma(c, [[10 - i * 20, 4 + i * 6], [-34 - i * 18, 0 + i * 4], [-70 - i * 10, -12 + i * 10]], 12, F.red); }); dots(c, [[78, -62]], 9, F.deep); dots(c, [[-10, 48], [16, 44], [40, 34]], 6, F.gold); }); }
export function hill(c: C2, y: number, h: number, color: string, dot: string = F.gold): void { const top: P[] = Array.from({ length: 41 }, (_, i) => [-40 + i * 29, y - Math.sin((i / 40) * Math.PI) * h] as P); fill(c, [...top, [1120, 1960], [-40, 1960]], color); dots(c, top.filter((_, i) => i % 2 === 0).map((p) => [p[0], p[1] + 26] as P), 7, dot); for (let i = 1; i < 40; i += 2) comma(c, [[top[i][0], top[i][1] + 44], [top[i][0], top[i][1] + 92]], 20, dot); }
