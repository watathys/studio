// The places: rooms and streets of cut paper, each in layers, with torn scraps glued on their walls.
import type { C2 } from '../flat/pen';
import { layer, stepped, thrown, type View } from '../flat/view';
import { colorOf, INK, printed, printSet, rim, tornPiece, trace, type Light, type Stock } from './cut';
import type { Pt } from './parts/geom';
import { PROP_BY_ID } from './parts/props';
import { SETS, setsById, type FlatSet } from './parts/sets';
import type { Shape } from './parts/shapes';
import { thing } from './cut';

export type PlaceId = 'office' | 'shop' | 'cafe' | 'living_room' | 'street' | 'park' | 'stage' | 'workshop' | 'idea_wall';
/** A place of your own: shapes in three layers. See `box oval round poly blob bar` for what they are made of. */
export type Place = Pick<FlatSet, 'id' | 'outdoor' | 'bg' | 'back' | 'mid' | 'board' | 'front'>;
const READY = setsById(SETS), PAD = 170, RES = 1.2, baked = new Map<string, HTMLCanvasElement>(), KEEP = 14;
export const placeOf = (p: PlaceId | Place): Place => (typeof p === 'string' ? READY[p] : p);

/** a layer is printed once and then moved about */
function sheetOf(key: string, draw: (c: C2) => void): HTMLCanvasElement {
  const have = baked.get(key); if (have) return have; if (baked.size >= KEEP) baked.delete(baked.keys().next().value!);
  const c = document.createElement('canvas'); c.width = (1080 + PAD * 2) * RES; c.height = (1920 + PAD * 2) * RES; const g = c.getContext('2d')!; g.scale(RES, RES); g.translate(PAD, PAD); draw(g); baked.set(key, c); return c;
}
const show = (c: C2, pic: HTMLCanvasElement): void => { c.drawImage(pic, -PAD, -PAD, 1080 + PAD * 2, 1920 + PAD * 2); };
const LATE: ReadonlySet<Light> = new Set<Light>(['dusk', 'night']);
function scraps(c: C2, p: Place, light: Light): void {
  if (p.outdoor) return; const seed = p.id.charCodeAt(0) + p.id.length, late = LATE.has(light), kinds: Stock[] = ['blue', 'news', 'mustard'];
  for (const [kind, x, y, w, h, tilt, a] of [[late ? 'news' : 'cream', -240, 250, 2200, 520, -4, 0.92], [kinds[seed % 3], -240, 830, 2200, 300, 3, late ? 0.55 : 0.9]] as const) { c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate((tilt * Math.PI) / 180); c.scale(0.72, 0.72); tornPiece(c, kind, w, h, seed + w); c.restore(); }
}
const BIRDS = [[0, 0, 1], [120, 74, 0.8], [-140, 96, 0.72], [250, 150, 0.6]] as const;
/** paper birds that cross the sky: two drawings, turn by turn */
export function birds(c: C2, x: number, y: number, t: number): void { const q = stepped(t); BIRDS.forEach(([dx, dy, k], i) => { const up = (Math.floor(q * 5) + i) % 2 ? -26 : 14, X = x + dx, Y = y + dy + 14 * Math.sin(q * 2.1 + i * 2), p: Pt[] = [[-62, up - 6], [-20, -6], [0, 4], [20, -6], [62, up - 6], [18, 10], [0, 18], [-18, 10]].map(([a, b]) => [X + a * k, Y + b * k] as const); rim(c, [{ p, c: 'dark' }], 5 * k, i); trace(c, p); c.fillStyle = INK; c.fill(); }); }

export interface Scene { light?: Light; /** what is written on the place's own board: a line or two */ sign?: readonly string[]; /** 0 to 1: how far the sign is written */ write?: number; /** 0 to 1: the furniture is thrown on from below */ land?: number; /** seconds of the film, for the birds */ t?: number }
/** A place behind its people. After it draw the people with `layer(c, view, 1, ...)`, then `front`. */
export function place(c: C2, v: View, id: PlaceId | Place, o: Scene = {}): void {
  const p = placeOf(id), { light = 'day', land = 1, t = 0 } = o, key = `${p.id}:${light}:`;
  layer(c, v, 0.7, () => { show(c, sheetOf(key + 'bg', (g) => { for (const s of p.bg) printed(g, s, 'wall', light); scraps(g, p, light); })); if (p.outdoor) birds(c, ((stepped(t) * 62 + 300) % 1500) - 200, 330, t); });
  layer(c, v, 0.82, () => { show(c, sheetOf(key + 'back', (g) => printSet(g, p.back.filter((s) => !(p.board?.idle && o.sign && s === undefined)), light, 11))); if (p.board?.layer === 'back') board(c, p, o, light); });
  layer(c, v, 0.94, () => { const k = 1 - thrown(land); if (k !== 0) { c.translate(540, 1290 + 420 * k); c.rotate(0.09 * k); c.translate(-540, -1290); } if (p.mid.length) show(c, sheetOf(key + 'mid', (g) => printSet(g, p.mid, light, 31))); if (p.board?.layer === 'mid') board(c, p, o, light); });
}
/** the furniture between us and the people: a desk, a counter */
export function front(c: C2, v: View, id: PlaceId | Place, o: Pick<Scene, 'light'> = {}): void { const p = placeOf(id), light = o.light ?? 'day'; if (p.front) layer(c, v, 1.05, () => show(c, sheetOf(`${p.id}:${light}:front`, (g) => printSet(g, p.front!, light, 51)))); }
function board(c: C2, p: Place, o: Scene, light: Light): void {
  const b = p.board!; if (!o.sign) { for (const s of b.idle ?? []) printed(c, s, 'set', light); return; }
  const lines = o.sign, room = b.h / lines.length; c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = LATE.has(light) ? '#fbf3df' : INK; let left = Math.ceil((o.write ?? 1) * lines.join('').length);
  let px = Math.min(room * 0.74, 150); for (const l of lines) { c.font = `700 ${px}px Mono`; px = Math.min(px, (px * b.w * 0.88) / c.measureText(l).width); } c.font = `700 ${px}px Mono`;
  lines.forEach((l, i) => { const n = Math.max(0, Math.min(l.length, left)); left -= n; const w = c.measureText(l).width; c.textAlign = 'left'; c.fillText(l.slice(0, n), b.x + b.w / 2 - w / 2, b.y + b.h / 2 + (i - (lines.length - 1) / 2) * px * 1.16); }); c.restore();
}
/** A thing from the box, its foot at (x, y): parcel potted_plant laptop cash_stack crate book_stack paper_stack. */
export function prop(c: C2, id: string, x: number, y: number, o: { s?: number; rot?: number; light?: Light; flip?: boolean } = {}): void { const p = PROP_BY_ID[id]; if (!p) throw new Error(`there is no prop "${id}"`); thing(c, p.draw(), x, y, o); }
export const inLight = (s: Shape, light: Light): string => colorOf(s, 'set', light);
