// Print and paper: every shape is printed with dots in its shade, every thing is cut out with a white edge and lies on the page
// with a shadow, every sheet is torn by hand. The tear and the rim follow reels-edit's paper-cutout-explainer (torn.py, cut.py),
// MIT, (c) 2026 reels-edit contributors; see LICENSE-paper.txt.
import { rng } from '../core/util';
import type { C2 } from '../flat/pen';
import { bounds, noise, TAU, wobble, type Bounds, type Pt } from './parts/geom';
import type { Color, Role, Shape } from './parts/shapes';

// ------------------------------------------------------------------- colours --
export type Light = 'day' | 'golden' | 'dusk' | 'night';
export const INK = '#26201c', RIM = '#f1ece2', FIBRE = '#f6f2e8';
export const PALETTE: Readonly<Record<Role, string>> = {
  wall: '#8fb3cc', wall2: '#e3c079', trim: '#efe7d6', floor: '#c08a55', floor2: '#8d9a93', rug: '#c05a3c', wood: '#a86f43', woodD: '#6d452c', metal: '#c6c5bd', metalD: '#86888a', dark: '#2f2b2b', white: '#f8f4ea', paper: '#efe6d2',
  accent: '#ee6a2c', accentD: '#b4461f', accent2: '#4c86bd', accent2D: '#2d5684', accent3: '#dda53a', accent3D: '#b27f22', glass: '#bcd3da', glow: '#fff0b8', leaf: '#7f9054', leafD: '#53663c', pot: '#b9603c',
  sky: '#6ea6d6', cloud: '#f8f4ea', sun: '#dda53a', hill: '#7f9054', hill2: '#a9ad6c', grass: '#6d8048', road: '#77736f', build: '#c98c68', build2: '#8597a6', build3: '#d9bb7a', board: '#f3ecdb', boardEdge: '#6d452c', cash: '#8aa070', gold: '#dda53a',
};
const TONES: Readonly<Record<Light, readonly [tint: string, k: number, dim: number]>> = { day: ['#ffffff', 0, 1], golden: ['#eda24a', 0.28, 1], dusk: ['#56609a', 0.4, 0.94], night: ['#1d2c50', 0.6, 0.9] };
const rgb = (h: string): number[] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c: readonly number[]): string => `#${c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
const blend = (a: string, b: string, k: number): string => { const p = rgb(a), q = rgb(b); return hex(p.map((v, i) => v + (q[i] - v) * k)); };
/** newsprint never is quite black or quite white */
const newsGrey = (c: string): string => { const [r, g, b] = rgb(c); return blend('#37322e', '#e6dcc8', (r * 0.3 + g * 0.59 + b * 0.11) / 255); };
/** what a shape is: it decides how much of the scene's light and how many dots it gets */
export type Kind = 'wall' | 'set' | 'thing' | 'person' | 'extra';
const TAKES: Readonly<Record<Kind, number>> = { wall: 1, set: 1, thing: 0.5, person: 0.3, extra: 0.6 }, DOT_K: Readonly<Record<Kind, number>> = { wall: 0.05, set: 0.2, thing: 0.24, person: 0.24, extra: 0.4 }, EDGE: Readonly<Record<Kind, number>> = { wall: 0, set: 1.4, thing: 1.8, person: 1.8, extra: 1.4 };
export function colorOf(s: Shape, kind: Kind, light: Light): string {
  const c: string = (s.c as string).startsWith('#') ? s.c : PALETTE[s.c as Role]; if (s.lit) return c;
  if (s.c === 'sky' && light === 'golden') return '#e8b878';
  const [tint, k, dim] = TONES[light], n = TAKES[kind], base = kind === 'extra' ? newsGrey(c) : c; return hex(rgb(blend(base, tint, k * n)).map((v) => v * (1 - (1 - dim) * n)));
}

// --------------------------------------------------------------------- print --
export function trace(c: C2, p: readonly Pt[]): void { c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); }
const TILE = 14, dotSheets = new Map<number, HTMLCanvasElement>();
const canvas = (w: number, h: number): [HTMLCanvasElement, C2] => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return [c, c.getContext('2d')!]; };
function dots(r: number): HTMLCanvasElement {
  const have = dotSheets.get(r); if (have) return have;
  const [c, g] = canvas(TILE * 2, TILE * 2); g.scale(2, 2); g.fillStyle = '#2a1c14'; for (const [x, y] of [[0, 0], [TILE, 0], [0, TILE], [TILE, TILE], [TILE / 2, TILE / 2]] as const) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } dotSheets.set(r, c); return c;
}
/** three sizes of dot, from the lit side to the far one; the edge of the shade slants, as light from the upper left */
const SHADE = [[0.42, 1.7], [0.62, 2.5], [0.82, 3.4]] as const;
function halftone(c: C2, b: Bounds, strength: number): void {
  const w = b.x1 - b.x0, h = b.y1 - b.y0, lean = Math.min(w, h) * 0.35; c.save(); c.globalAlpha *= strength;
  for (const [from, r] of SHADE) {
    const p = c.createPattern(dots(r), 'repeat')!; p.setTransform(new DOMMatrix().scale(0.5)); c.fillStyle = p; c.beginPath();
    if (h >= w) { c.moveTo(b.x0, b.y0 + h * from + lean); c.lineTo(b.x1, b.y0 + h * from - lean); c.lineTo(b.x1, b.y1); c.lineTo(b.x0, b.y1); } else { c.moveTo(b.x0 + w * from + lean, b.y0); c.lineTo(b.x1, b.y0); c.lineTo(b.x1, b.y1); c.lineTo(b.x0 + w * from - lean, b.y1); }
    c.closePath(); c.fill();
  }
  c.restore();
}
/** One shape as it is printed: flat colour, dots in its shade, a thin edge. `clean`: no dots (faces, hands) */
export function printed(c: C2, s: Shape, kind: Kind, light: Light, clean = false): void {
  const b = bounds(s.p); trace(c, s.p); c.fillStyle = colorOf(s, kind, light); c.fill();
  if (!clean && !s.lit && Math.min(b.x1 - b.x0, b.y1 - b.y0) > 18) { c.save(); c.clip(); halftone(c, b, DOT_K[kind]); c.restore(); }
  const w = (s.line ?? 1) * EDGE[kind]; if (w > 0) { trace(c, s.p); c.lineJoin = 'round'; c.lineWidth = w; c.strokeStyle = 'rgba(38,26,18,0.5)'; c.stroke(); }
}
/** One piece of white paper behind everything in `shapes`, `wide` px past it, lying on the page. */
export function rim(c: C2, shapes: readonly Shape[], wide: number, seed: number, shadow = 1): void {
  const outlines = shapes.flatMap((s, i): (readonly Pt[])[] => { const b = bounds(s.p), size = Math.max(b.x1 - b.x0, b.y1 - b.y0); return size < 12 ? [] : [size > 60 ? wobble(s.p, wide * 0.22, seed + i) : s.p]; }); if (!outlines.length) return;
  const k = Math.abs(c.getTransform().a) || 1; c.save(); c.beginPath(); for (const p of outlines) { p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); }
  c.lineJoin = 'round'; c.lineWidth = wide * 2; c.strokeStyle = c.fillStyle = RIM; if (shadow > 0) { c.shadowColor = `rgba(24,16,8,${0.5 * shadow})`; c.shadowBlur = 16 * k; c.shadowOffsetY = 11 * k; } c.stroke(); c.shadowColor = 'transparent'; c.fill(); c.restore();
}
const WIDE = 90, TORN: ReadonlySet<Color> = new Set<Color>(['hill', 'hill2', 'grass']);
/** A layer of a place: big things get their own white edge, hills and grass are torn, not cut. */
export function printSet(c: C2, list: readonly Shape[], light: Light, seed = 1): void {
  list.forEach((s, i) => {
    if (TORN.has(s.c)) { const p = wobble(wobble(s.p, 9, seed + i), 4, seed + i + 5); c.save(); c.lineJoin = 'round'; c.lineWidth = 16; c.strokeStyle = RIM; c.shadowColor = 'rgba(24,16,8,0.4)'; c.shadowBlur = 14; c.shadowOffsetY = -3; trace(c, p); c.stroke(); c.restore(); printed(c, { ...s, p, line: 0 }, 'set', light); return; }
    const b = bounds(s.p); if (Math.min(b.x1 - b.x0, b.y1 - b.y0) > WIDE && (s.line ?? 1) > 0) rim(c, [s], 7, seed + i, 0.8); printed(c, s, 'set', light);
  });
}
/** One thing, cut out in one piece. Its shapes are round its own (0, 0), y up is minus. */
export function thing(c: C2, shapes: readonly Shape[], x: number, y: number, o: { s?: number; rot?: number; light?: Light; edge?: number; seed?: number; flip?: boolean } = {}): void {
  const { s = 1, light = 'day', edge = 11, seed = 3 } = o; c.save(); c.translate(x, y); if (o.rot) c.rotate(o.rot); c.scale(o.flip ? -s : s, s); rim(c, shapes, edge / s, seed); for (const q of shapes) printed(c, q, 'thing', light); c.restore();
}

// --------------------------------------------------------------------- paper --
/** [every so many px, how far]: long bends, shorter ones, and fibres */
const TEAR = [[300, 92], [90, 38], [26, 14], [8, 7]] as const;
export function tornEdge(w: number, seed: number): Pt[] { const n = noise(seed * 17 + 3); return Array.from({ length: Math.round(w / 8) + 1 }, (_, i) => { const x = Math.min(w, i * 8); return [x, TEAR.reduce((y, [every, far], k) => y + (n(x / every, k * 9.7) - 0.5) * far, 0)] as const; }); }
const fibreEdge = (edge: readonly Pt[], seed: number, inwards: 1 | -1, wide = 1): Pt[] => { const n = noise(seed * 31 + 11); return edge.map(([x, y]) => [x, y + inwards * wide * Math.max(4, 5 + n(x / 40) * 16 + n(x / 9, 5) * 7)] as const); };
const WORDS = 'morning city market paper street river window letter garden summer winter station people evening music bread harbour bridge weather travel kitchen picture village Sunday theatre number colour journey'.split(' ');
const pages = new Map<string, HTMLCanvasElement>();
/** a page of small print, only ever seen as texture: pale, or printed on black */
function newsPage(dark: boolean): HTMLCanvasElement {
  const id = dark ? 'dark' : 'light', have = pages.get(id); if (have) return have; const [c, g] = canvas(1048, 1024), r = rng(dark ? 199 : 296); g.fillStyle = dark ? '#26262a' : '#e9e1cd'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = dark ? 'rgba(255,255,255,0.09)' : 'rgba(50,42,34,0.34)';
  for (let x = 24; x < c.width; x += 262) for (let y = 40 + r() * 60; y < c.height;) { const head = r() < 0.09, px = head ? 34 : 15; g.font = `500 ${px}px Caslon`; let at = x; while (at < x + 236 - px * 2) { const word = WORDS[Math.floor(r() * WORDS.length)], wide = g.measureText(word).width; if (at + wide > x + 236) break; g.fillText(word, at, y); at += wide + px * 0.32; } y += px * (head ? 1.5 : 1.36) + (r() < 0.05 ? 26 : 0); }
  pages.set(id, c); return c;
}
export type Stock = 'cream' | 'blue' | 'mustard' | 'news' | 'print' | 'orange' | 'green';
const COLOR: Readonly<Record<Stock, string>> = { cream: '#e8dfcb', blue: '#3f7fc4', mustard: '#d9a441', news: '#26262a', print: '#e9e1cd', orange: '#e0662f', green: '#7c8c55' };
/** A torn piece of paper, w wide and h high, its left top at (0, 0). `top` or `bottom` false: that edge is straight. */
export function tornPiece(c: C2, kind: Stock, w: number, h: number, seed: number, o: { top?: boolean; bottom?: boolean; wide?: number } = {}): void {
  const flat: Pt[] = [[0, 0], [w, 0]], top = o.top === false ? flat : tornEdge(w, seed), low = o.bottom === false ? flat : tornEdge(w, seed + 7), inTop = o.top === false ? flat : fibreEdge(top, seed, 1, o.wide), inLow = o.bottom === false ? flat : fibreEdge(low, seed + 1, -1, o.wide), down = (e: readonly Pt[]): Pt[] => e.map(([x, y]) => [x, y + h] as const).reverse(), k = Math.abs(c.getTransform().a) || 1;
  c.save(); c.shadowColor = 'rgba(20,16,12,0.5)'; c.shadowBlur = 26 * k; c.shadowOffsetY = 8 * k; trace(c, [...top, ...down(low)]); c.fillStyle = FIBRE; c.fill(); c.shadowColor = 'transparent'; trace(c, [...inTop, ...down(inLow)]); c.fillStyle = kind === 'news' || kind === 'print' ? c.createPattern(newsPage(kind === 'news'), 'repeat')! : COLOR[kind]; c.fill(); c.restore();
}
/** the same, placed: its middle at (x, y), turned by rot */
export function torn(c: C2, kind: Stock, x: number, y: number, w: number, h: number, o: { rot?: number; seed?: number; a?: number } = {}): void { c.save(); c.globalAlpha *= o.a ?? 1; c.translate(x, y); if (o.rot) c.rotate(o.rot); c.translate(-w / 2, -h / 2); tornPiece(c, kind, w, h, o.seed ?? 5); c.restore(); }

/** The dark newsprint across the top and the bottom of the frame: a whole page with a hole torn in it. */
export const STRIP = { top: 78, bottom: 1655 } as const;
export function strips(): HTMLCanvasElement {
  const pad = 60, [c, g] = canvas(1080, 1920); g.translate(-pad, 0); g.save(); g.translate(0, STRIP.bottom); tornPiece(g, 'news', 1080 + pad * 2, 500, 21, { bottom: false }); g.restore(); g.save(); g.translate(0, STRIP.top - 500); tornPiece(g, 'news', 1080 + pad * 2, 500, 34, { top: false }); g.restore(); return c;
}
