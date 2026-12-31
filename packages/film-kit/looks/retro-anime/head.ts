// The head, three quarters to the right (flip it for the left). Drawn about 400 high with the hair; (0, 0) is between the eyes.
// The eyes do the acting: how open, where they look, how big the light in them is.
import { clamp01, lerp, noise1 } from '../core/util';
import { at, curve, ellipse, fill, inside, line, type C2, type P } from '../flat/pen';
import { cel, INK, ink, lock, TONES, type Tone } from './cel';

export interface Face {
  skin?: Tone;
  hair?: 'wild' | 'long' | 'short' | 'bob' | 'spiky' | 'tail' | 'bald' | 'bun';
  hairTone?: Tone;
  iris?: readonly [string, string];
  /** 1 open, 0 shut; over 1 is shock */
  open?: number;
  /** eyes shut upwards, happy */
  happy?: boolean;
  /** where the eyes look, -1 to 1 each way */
  look?: P;
  brow?: 'calm' | 'fierce' | 'sad' | 'up';
  mouth?: 'calm' | 'smile' | 'grin' | 'open' | 'shout' | 'grit' | 'small';
  /** 0 to 1: how wet and big the lights in the eyes are */
  shine?: number;
  blush?: number;
  tear?: number;
  sweat?: number;
  /** a man or an older person: smaller eyes, a longer face, lines */
  man?: boolean;
  old?: boolean;
  glasses?: boolean;
  /** seconds, for the wind in the hair, and how hard it blows (0 to 1) */
  t?: number;
  wind?: number;
}
export const HAIR = { navy: { base: '#3d3a7c', shade: '#1e1a4a', light: '#8fb4ff' }, red: { base: '#c9412c', shade: '#76192f', light: '#ffb070' }, black: { base: '#33294a', shade: '#171128', light: '#8c86c8' }, blond: { base: '#ffc95a', shade: '#cf7f36', light: '#fff3b8' }, brown: { base: '#8a4a2c', shade: '#4e2224', light: '#e0a064' }, mint: { base: '#4fc0a8', shade: '#1f6e7e', light: '#d3ffe6' }, grey: { base: '#c9c2d6', shade: '#857a9c', light: '#ffffff' } } as const satisfies Record<string, Tone>;

function eye(c: C2, glow: C2, x: number, w: number, o: Face, near: boolean): void {
  const open = o.open ?? 1, s = near ? -1 : 1, H = (o.man ? 40 : 66) * Math.min(1.15, open), y = 6, top = y - H * 0.56, low = y + H * 0.44, shine = o.shine ?? 0.6;
  const lid: P[] = [[x - w * 0.52, y - (near ? 2 : -4) + (1 - open) * 8], [x - w * 0.34, top + H * 0.15], [x, top], [x + w * 0.32, top + H * 0.14], [x + w * 0.52, y - (near ? -4 : 2) + (1 - open) * 8]];
  if (open < 0.16 || o.happy) { const up = o.happy ? -1 : 1; ink(c, [[x - w * 0.54, y + 8 - (up < 0 ? 0 : 6)], [x - w * 0.2, y + 8 + up * 11], [x + w * 0.2, y + 8 + up * 11], [x + w * 0.54, y + 8 - (up < 0 ? 0 : 6)]], 12); for (const k of [0.3, 0.46]) ink(c, [[x + s * w * k, y + 8 + up * 6], [x + s * w * (k + 0.2), y + 12 + up * 2]], 6); return; }
  const white = curve([...lid, [x + w * 0.36, low - H * 0.08], [x, low], [x - w * 0.36, low - H * 0.08]], true, 6); fill(c, white, '#fff8ee');
  inside(c, white, () => {
    fill(c, [[x - w, top - 10], [x + w, top - 10], [x + w, top + H * 0.24], [x, top + H * 0.16], [x - w, top + H * 0.24]], '#b9a3c8');
    const lx = x + 6 + (o.look?.[0] ?? 0) * w * 0.17, ly = y - H * 0.04 + (o.look?.[1] ?? 0) * H * 0.14, rx = w * (o.man ? 0.27 : 0.39) * (open > 1.02 ? 0.72 : 1), ry = Math.min(H * 0.56, rx * 1.42), [dark, bright] = o.iris ?? ['#1b3f8f', '#58c8f0'];
    const g = c.createLinearGradient(0, ly - ry, 0, ly + ry); g.addColorStop(0, '#160b26'); g.addColorStop(0.36, dark); g.addColorStop(0.74, bright); g.addColorStop(1, '#e8fbff'); fill(c, ellipse(lx, ly, rx + 3, ry + 3), '#160b26'); fill(c, ellipse(lx, ly, rx, ry), g);
    fill(c, ellipse(lx, ly - ry * 0.06, rx * 0.42, ry * 0.42), '#12081f');
    // rays in the iris, and light that lives
    for (let i = 0; i < 7; i++) { const a = 0.5 + (i / 6) * 2.15; line(c, [[lx + Math.cos(a) * rx * 0.55, ly + Math.sin(a) * ry * 0.55], [lx + Math.cos(a) * rx * 0.86, ly + Math.sin(a) * ry * 0.86]], 'rgba(255,255,255,0.45)', 2.6); }
    const q = 1 + 0.07 * Math.sin((o.t ?? 0) * 21) * shine; fill(c, ellipse(lx - rx * 0.36, ly - ry * 0.42, rx * 0.4 * q * (0.7 + 0.5 * shine), ry * 0.33 * q * (0.7 + 0.5 * shine), -0.3), '#ffffff'); fill(c, ellipse(lx + rx * 0.4, ly + ry * 0.42, rx * 0.2 * q, ry * 0.17 * q), '#ffffff'); if (shine > 0.7) { fill(c, ellipse(lx + rx * 0.3, ly - ry * 0.56, rx * 0.12, ry * 0.09), '#ffffff'); fill(c, ellipse(lx - rx * 0.2, ly + ry * 0.66, rx * 0.42, ry * 0.12), 'rgba(255,255,255,0.75)'); }
    fill(glow, ellipse(lx - rx * 0.36, ly - ry * 0.42, rx * 0.3 * shine, ry * 0.24 * shine), 'rgba(255,255,255,0.8)');
  });
  // the upper lash is one heavy stroke that ends in a wing on the outside
  const wing: P[] = near ? [[x - w * 0.72, y - 10 + (1 - open) * 8], ...lid.slice(1)] : [...lid.slice(0, -1), [x + w * 0.68, y - 12 + (1 - open) * 8]]; const up = curve(wing); fill(c, [...up, ...[...up].reverse().map((p, i, all) => { const k = i / (all.length - 1), m = Math.sin(Math.PI * Math.min(1, 0.1 + k * 0.86)); return [p[0], p[1] - (o.man ? 8 : 12) * m - 1] as P; })], INK);
  if (!o.man) for (const k of [0, 0.14]) { const bx = x + s * w * (0.5 - k), by = y - 12 - k * 60 + (1 - open) * 8; ink(c, [[bx, by], [bx + s * 13, by - 9]], 7); }
  ink(c, [[x - w * 0.4, low - H * 0.1], [x, low + 1], [x + w * 0.38, low - H * 0.1]], 4.5); ink(c, [[x - w * 0.44, top - 9], [x, top - 19], [x + w * 0.42, top - 9]], 3, { color: '#a3503f' });
  if (o.glasses) { line(c, ellipse(x + 2, y, w * 0.72, 44), INK, 6, { closed: true }); fill(c, ellipse(x + 2, y, w * 0.72, 44), 'rgba(255,240,220,0.16)'); }
}

const wave = (t: number, i: number, w: number): number => w * (Math.sin(t * 9 - i * 0.9) * 0.55 + (noise1(t * 2.4 + i, 3) - 0.5) * 1.1);
function strands(c: C2, tone: Tone, list: readonly { pts: readonly P[]; w: number }[], L = 4.5): void { for (const { pts, w } of list) { const s = lock(pts, w); cel(c, s, tone, { w: L, round: false, shade: [lock(pts.map((p) => [p[0] + w * 0.2, p[1] + w * 0.24] as P), w * 0.7)] }); } }
/** the back of the hair: behind the face, and the neck stands before it */
export function hairBack(c: C2, o: Face): void {
  const h = o.hair ?? 'wild', T = o.hairTone ?? HAIR.navy, t = o.t ?? 0, w = o.wind ?? 0.4, blow = (i: number, x: number, y: number): P => [x - w * 150 * (y + 120) / 260 + wave(t, i, 26 * w), y - w * 60 * (y + 120) / 260 + wave(t, i + 3, 18 * w)];
  if (h === 'bald' || h === 'short' || h === 'spiky') { if (h !== 'bald') cel(c, [[-150, -40], [-140, -140], [-60, -206], [40, -206], [116, -140], [80, -40], [-60, 70], [-128, 40]], T, { shade: [[[-160, 0], [-60, -40], [40, 20], [-60, 100], [-160, 90]]] }); return; }
  const long = h === 'long' ? 330 : h === 'wild' ? 250 : h === 'bob' ? 95 : h === 'tail' || h === 'bun' ? 20 : 120;
  if (h === 'tail') strands(c, T, [0, 1, 2, 3].map((i) => ({ pts: [[-120, -110], blow(i, -210, -120 + i * 22), blow(i + 1, -290, -10 + i * 40), blow(i + 2, -330 - i * 14, 130 + i * 40)] as P[], w: 74 - i * 8 })));
  if (h === 'bun') cel(c, ellipse(-128, -176, 66, 60), T, { shade: [ellipse(-140, -150, 50, 40)] });
  strands(c, T, Array.from({ length: 8 }, (_, i) => { const x = lerp(-166, 60, i / 7), k = 1 - Math.abs(i - 2.6) * 0.09; return { pts: [[x * 0.72, -70], blow(i, x * 1.04, 20 + long * 0.22), blow(i + 1.5, x * 1.12 - 6, 20 + long * 0.62 * k), blow(i + 3, x * 1.05 - 26, 30 + long * k)] as P[], w: 88 }; }));
  cel(c, [[-170, 40], [-190, -80], [-140, -196], [-20, -240], [80, -210], [130, -120], [114, -20], [0, 40], [-90, 80]], T, { shade: [[[-190, 90], [-120, -20], [0, 0], [60, 100]]] });
}
export function head(c: C2, glow: C2, o: Face = {}): void {
  const skin = o.skin ?? TONES.skin, T = o.hairTone ?? HAIR.navy, t = o.t ?? 0, w = o.wind ?? 0.4, h = o.hair ?? 'wild', chin = o.man ? 168 : 146, jaw = o.man ? 1.08 : 1;
  const face: P[] = [[-122, -60], [-118, 20], [-104 * jaw, 74], [-52 * jaw, chin - 26], [14, chin], [40, chin - 6], [70 * jaw, chin - 48], [92, 52], [97, 26], [89, 2], [99, -34], [96, -100], [40, -160], [-70, -150]];
  const shape = cel(c, face, skin, { w: 5, shade: [[[-150, -60], [-86, -40], [-84, 40], [-44, chin - 40], [6, chin - 16], [30, chin + 30], [-150, chin + 30]]] });
  inside(c, shape, () => {
    // the hair throws a jagged shadow on the brow, and the sun edges the far cheek
    fill(c, [[-130, -170], [110, -170], [110, -52], [86, -34], [70, -62], [40, -30], [20, -66], [-16, -34], [-40, -70], [-74, -30], [-90, -62], [-130, -20]], skin.shade); fill(c, [[86, 20], [104, 10], [104, 60], [70, chin - 40], [62, chin - 44], [84, 52]], skin.light ?? skin.base, true);
    if (o.blush) for (const [x, k] of [[-34, 1], [72, 0.6]] as const) { fill(c, ellipse(x, 56, 34 * k, 16), `rgba(255,96,96,${0.42 * o.blush})`); for (let i = 0; i < 4; i++) line(c, [[x - 18 * k + i * 12 * k, 64], [x - 8 * k + i * 12 * k, 48]], `rgba(214,60,70,${0.75 * o.blush})`, 3); }
  });
  cel(c, [[-122, -14], [-150, -20], [-152, 20], [-132, 52], [-112, 46]], skin, { w: 4.5, shade: [[[-140, -4], [-122, 4], [-118, 40], [-134, 36]]] });
  const b = o.brow ?? 'calm', bw = o.man ? 15 : 10, lift = { calm: [0, 0], fierce: [-4, 24], sad: [10, -18], up: [-20, -22] }[b];
  eye(c, glow, -32, 78, o, true); eye(c, glow, 63, 54, o, false);
  // brows: outside end, inside end
  ink(c, [[-80, -56 + lift[0]], [-42, -72 + (lift[0] + lift[1]) / 2], [2, -54 + lift[1]]], bw); ink(c, [[38, -54 + lift[1]], [66, -72 + (lift[0] + lift[1]) / 2], [94, -58 + lift[0]]], bw * 0.9);
  ink(c, [[33, 40], [44, 62], [34, 68]], 4.5); fill(c, [[22, 50], [33, 66], [18, 70]], skin.shade);
  const mx = 26, my = 98 + (o.man ? 10 : 0), m = o.mouth ?? 'calm', teeth = '#fff8f0', red = '#8f1836';
  if (m === 'calm') { ink(c, [[mx - 20, my], [mx + 2, my + 3], [mx + 20, my - 1]], 5); ink(c, [[mx - 6, my + 15], [mx + 8, my + 15]], 3, { color: '#b3583f' }); } else if (m === 'small') ink(c, [[mx - 9, my + 2], [mx + 2, my - 3], [mx + 12, my + 2]], 5);
  else if (m === 'smile') { ink(c, [[mx - 34, my - 6], [mx - 6, my + 9], [mx + 28, my - 8]], 6); ink(c, [[mx - 38, my - 12], [mx - 32, my - 2]], 4); ink(c, [[mx - 4, my + 22], [mx + 10, my + 21]], 3, { color: '#b3583f' }); }
  else if (m === 'grin') { const g: P[] = [[mx - 38, my - 10], [mx, my - 1], [mx + 32, my - 12], [mx + 20, my + 24], [mx - 4, my + 32], [mx - 26, my + 20]]; cel(c, g, red, { w: 4.5 }); inside(c, curve(g, true), () => { fill(c, [[mx - 50, my - 20], [mx + 50, my - 20], [mx + 40, my + 7], [mx, my + 11], [mx - 40, my + 7]], teeth); fill(c, ellipse(mx + 2, my + 34, 24, 13), '#ff7f7a'); }); }
  else if (m === 'grit') { const g: P[] = [[mx - 36, my - 8], [mx, my - 6], [mx + 30, my - 12], [mx + 28, my + 14], [mx, my + 20], [mx - 32, my + 14]]; cel(c, g, teeth, { w: 4.5 }); line(c, [[mx - 34, my + 4], [mx + 28, my + 1]], INK, 3); for (const k of [-18, 0, 16]) line(c, [[mx + k, my - 6], [mx + k, my + 16]], INK, 2.2); }
  else { const big = m === 'shout' ? 1 : 0.55, g: P[] = [[mx - 30, my - 12], [mx, my - 16], [mx + 26, my - 14], [mx + 24, my + 26 * big], [mx, my + 44 * big], [mx - 24, my + 26 * big]]; cel(c, g, red, { w: 4.5 }); inside(c, curve(g, true), () => { fill(c, [[mx - 40, my - 26], [mx + 40, my - 26], [mx + 30, my - 5], [mx - 30, my - 5]], teeth); fill(c, ellipse(mx, my + 42 * big, 22, 16 * big), '#ff7f7a'); }); }
  if (o.old) { ink(c, [[-60, 56], [-44, 82], [-46, 104]], 3.4, { color: '#a3503f' }); ink(c, [[-66, 40], [-36, 50], [-8, 44]], 3, { color: '#a3503f' }); ink(c, [[-40, -104], [10, -110], [60, -102]], 3, { color: '#a3503f' }); }
  if (o.tear) { for (const x of [-52, 74]) cel(c, [[x, 32], [x + 10, 34], [x + 13, 32 + 70 * o.tear], [x + 2, 40 + 76 * o.tear], [x - 6, 32 + 66 * o.tear]], '#cfeaff', { w: 2.5, line: '#5f86c4' }); }
  if (o.sweat) for (const [x, y] of [[-96, 10], [86, -76]] as const) cel(c, [[x, y - 14 + 30 * ((t * 0.9 + x) % 1)], [x + 7, y + 6 + 30 * ((t * 0.9 + x) % 1)], [x, y + 14 + 30 * ((t * 0.9 + x) % 1)], [x - 7, y + 6 + 30 * ((t * 0.9 + x) % 1)]], '#dff2ff', { w: 2.5, line: '#5f86c4' });
  if (h === 'bald') { ink(c, [[-60, -138], [0, -150], [50, -140]], 3, { color: '#ffffff' }); void clamp01; return; }
  // the front of the hair: a cap, then locks that fall over the brow, then the zigzag of light
  const f = (i: number, x: number, y: number, k = 1): P => [x - w * 34 * k + wave(t, i, 15 * w * k), y - w * 14 * k + wave(t, i + 2, 9 * w * k)], short = h === 'short' || (h === 'spiky');
  const cap: P[] = [[-152, 0], [-178, -84], [-156, -184], [-72, -258], [34, -262], [112, -206], [132, -116], [108, -60], [70, -112], [0, -128], [-70, -100], [-112, -40]];
  if (h === 'spiky') strands(c, T, [[-150, -90, -270, -150], [-130, -150, -220, -280], [-60, -190, -90, -350], [20, -200, 50, -350], [80, -170, 170, -280], [110, -120, 210, -170]].map(([x, y, a, b2], i) => ({ pts: [[x * 0.6, y * 0.6], [x, y], f(i, a, b2)] as P[], w: 100 })));
  cel(c, cap, T, { shade: [[[-180, 20], [-150, -90], [-90, -60], [-60, -90], [-40, 0]]] });
  const fringe: [number, number, number, number, number, number, number][] = short ? [[-100, -150, -128, -80, -120, -6, 62], [-60, -176, -84, -100, -70, -44, 62], [-10, -190, -20, -110, -2, -56, 62], [44, -184, 48, -116, 70, -62, 58], [86, -150, 108, -100, 112, -50, 46]] : [[-110, -140, -150, -40, -132, 96, 58], [-84, -168, -112, -80, -84, -8, 62], [-40, -190, -66, -104, -34, -30, 66], [8, -198, -4, -116, 14, -36, 64], [50, -190, 60, -110, 48, -34, 56], [88, -160, 124, -96, 116, -26, 48], [108, -130, 142, -50, 134, 52, 34]];
  strands(c, T, fringe.map(([x, y, x1, y1, x2, y2, wd], i) => ({ pts: [[x, y], f(i, x1, y1, 0.5), f(i + 1, x2, y2)] as P[], w: wd })), 4);
  const L = T.light ?? '#ffffff', band: P[] = []; for (let i = 0; i <= 12; i++) { const k = i / 12, a = lerp(Math.PI * 1.13, Math.PI * 1.86, k); band.push([-20 + Math.cos(a) * 124, -92 + Math.sin(a) * 104 + (i % 2 ? 17 : -5)]); } const back = Array.from({ length: 13 }, (_, i) => { const a = lerp(Math.PI * 1.86, Math.PI * 1.13, i / 12); return [-20 + Math.cos(a) * 126, -96 + Math.sin(a) * 118 + (i % 2 ? 3 : -8)] as P; }); fill(c, [...band, ...back], L);
}
