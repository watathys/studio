// The desk: papers, and sheets torn by hand.
import { hash1, noise1, rng } from '../core/util';
import { picture, pictures } from '../core/pictures';
import { tornLine } from '../flat/cut';
import { fill, resample, sheet, type C2, type P } from '../flat/pen';
export { layer, stepped, sway, thrown, up, type View } from '../flat/view';
import desk from './pictures/desk.webp';
import night from './pictures/night.webp';
import sky from './pictures/sky.webp';
pictures({ desk, night, sky });

export const INK = { black: '#1b191d', cream: '#efe8d8', white: '#fbf8f0', yellow: '#ffd83a', red: '#e2402c', blue: '#2f74c0', orange: '#ff7a2b', green: '#4f8f63' } as const;

// ------------------------------------------------------------------ the papers --
export type Paper = 'night' | 'desk' | 'sky' | 'cream' | 'grid' | 'news' | 'kraft' | 'map';
const WORDS = 'the of a price market said weather house to in and over new for by today no more was his with street after all town from men two last week'.split(' ');
const TILE = 720, tiles = new Map<string, HTMLCanvasElement>();
const fibres = (c: C2, w: number, h: number, seed: number, dark: string, light: string, n = 2200): void => { const r = rng(seed); for (let i = 0; i < n; i++) { c.fillStyle = r() > 0.5 ? dark : light; c.fillRect(r() * w, r() * h, 2 + r() * 12, 1.4); } };
const columns = (c: C2, w: number, h: number, ink: string, seed: number): void => { const r = rng(seed); c.fillStyle = ink; for (let x = 8; x < w; x += 180) for (let y = 14; y < h; y += 15) { if (r() < 0.045) { y += 22; c.font = '900 25px Playfair'; c.fillText(WORDS[Math.floor(r() * 30)] + ' ' + WORDS[Math.floor(r() * 30)], x, y, 162); y += 12; continue; } c.font = '500 12.5px Caslon'; let s = ''; while (s.length < 27) s += WORDS[Math.floor(r() * WORDS.length)] + ' '; c.fillText(s, x, y, 164); } };
const TILES: Partial<Record<Paper, (c: C2, w: number, h: number) => void>> = {
  cream: (c, w, h) => { c.fillStyle = INK.cream; c.fillRect(0, 0, w, h); fibres(c, w, h, 5, 'rgba(120,96,60,0.05)', 'rgba(255,255,255,0.22)'); },
  grid: (c, w, h) => { c.fillStyle = '#f1ede1'; c.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 36) { c.strokeStyle = i % 180 ? 'rgba(84,140,176,0.34)' : 'rgba(84,140,176,0.72)'; c.lineWidth = i % 180 ? 1.4 : 2.4; c.beginPath(); c.moveTo(i + 1, 0); c.lineTo(i + 1, h); c.moveTo(0, i + 1); c.lineTo(w, i + 1); c.stroke(); } fibres(c, w, h, 7, 'rgba(120,96,60,0.04)', 'rgba(255,255,255,0.2)', 1200); },
  news: (c, w, h) => { c.fillStyle = '#e7dfcb'; c.fillRect(0, 0, w, h); columns(c, w, h, '#4b4640', 4); },
  kraft: (c, w, h) => { c.fillStyle = '#b98c5a'; c.fillRect(0, 0, w, h); fibres(c, w, h, 2, 'rgba(90,58,28,0.25)', 'rgba(240,205,150,0.25)', 2600); },
  // an old atlas: pale paper with thin lines of a grid; land and water are laid on it
  map: (c, w, h) => { c.fillStyle = '#c9dbd8'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(62,102,112,0.3)'; c.lineWidth = 1.6; for (let i = 0; i < w; i += 120) { c.beginPath(); c.moveTo(i + 1, 0); c.lineTo(i + 1, h); c.moveTo(0, i + 1); c.lineTo(w, i + 1); c.stroke(); } fibres(c, w, h, 8, 'rgba(60,90,90,0.07)', 'rgba(255,255,255,0.18)'); },
};
const isPaper = (v: string): v is Paper => v in TILES || v === 'night' || v === 'desk' || v === 'sky';
/** a photograph and its mirror pictures, so it goes on without a seam */
const mirrored = (img: HTMLImageElement): HTMLCanvasElement => sheet(img.width * 2, img.height * 2, (c) => { for (const x of [0, 1]) for (const y of [0, 1]) { c.save(); c.translate(x * img.width * 2, y * img.height * 2); c.scale(x ? -1 : 1, y ? -1 : 1); c.drawImage(img, 0, 0); c.restore(); } });
/** the fill of a paper: a colour as it is, a paper by name as its picture */
function stuff(c: C2, paper: Paper | string, dx = 0, dy = 0): string | CanvasPattern {
  if (!isPaper(paper)) return paper;
  const draw = TILES[paper];
  if (!tiles.has(paper)) tiles.set(paper, draw ? sheet(TILE, TILE, draw) : mirrored(picture(paper)));
  const tile = tiles.get(paper)!, p = c.createPattern(tile, 'repeat')!, k = draw ? 1 : 2700 / tile.width; p.setTransform(new DOMMatrix().translate(dx, dy).scale(k)); return p;
}
/** the whole desk under everything, larger than the page so the camera can travel */
export function ground(c: C2, paper: Paper | string, dx = 0, dy = 0): void { c.fillStyle = stuff(c, paper, dx - 210, dy - 100); c.fillRect(-1400, -2600, 4000, 7000); }

const shadowed = (c: C2, lift: number, draw: () => void): void => { const k = Math.abs(c.getTransform().a); c.save(); c.shadowColor = 'rgba(12,8,6,0.5)'; c.shadowBlur = lift * 1.8 * k; c.shadowOffsetX = lift * 0.3 * k; c.shadowOffsetY = lift * k; draw(); c.restore(); };
const CORE = '#f9f5ea';
/** A big sheet right across, torn at its top (y0) and its bottom (y1; leave it out if it goes on below the page). */
export function torn(c: C2, y0: number, y1: number | null, paper: Paper | string, o: { seed?: number; x0?: number; x1?: number; lift?: number; deep?: number } = {}): void {
  const { seed = 1, x0 = -260, x1 = 1340, lift = 20, deep = 1 } = o, top = tornLine(x0, x1, y0, seed, deep), low: P[] = y1 === null ? [[x0, y0 + 4200], [x1, y0 + 4200]] : tornLine(x0, x1, y1, seed + 40, deep);
  const outer = [...top, ...[...low].reverse()], bite = (i: number, s: number) => (10 + 15 * Math.abs(noise1(i / 7, s)) + 8 * hash1(i + s)) * (0.5 + 0.5 * deep);
  shadowed(c, lift, () => fill(c, outer, CORE));
  const inTop = top.map(([x, y], i) => [x, y + bite(i, seed + 3)] as P), inLow = y1 === null ? low : low.map(([x, y], i) => [x, y - bite(i, seed + 9)] as P);
  c.save(); fill(c, [...inTop, ...[...inLow].reverse()], stuff(c, paper, hash1(seed) * 300, y0) as string); c.restore();
}
/** A piece of paper of any shape. `ragged` px of white torn edge; 0 is cut with scissors. */
export function scrap(c: C2, pts: readonly P[], paper: Paper | string, o: { seed?: number; ragged?: number; lift?: number } = {}): void {
  const { seed = 1, ragged = 0, lift = 12 } = o;
  if (!ragged) { shadowed(c, lift, () => fill(c, pts, isPaper(paper) ? INK.cream : paper)); if (isPaper(paper)) fill(c, pts, stuff(c, paper, hash1(seed) * 400, hash1(seed + 1) * 400) as string); return; }
  const line = resample([...pts, pts[0]], Math.max(24, pts.length * 30)).slice(0, -1), mid = line.reduce((a, p) => [a[0] + p[0] / line.length, a[1] + p[1] / line.length], [0, 0]);
  const at = (k: number, s: number): P[] => line.map((p, i) => { const d = Math.hypot(p[0] - mid[0], p[1] - mid[1]) || 1, r = k + noise1(i / 5, s) * ragged * 0.6 + (hash1(i + s) - 0.5) * ragged * 0.5; return [p[0] + ((p[0] - mid[0]) / d) * r, p[1] + ((p[1] - mid[1]) / d) * r] as P; });
  shadowed(c, lift, () => fill(c, at(ragged, seed), CORE)); fill(c, at(0, seed + 5), stuff(c, paper, hash1(seed) * 400, hash1(seed + 1) * 400) as string);
}
