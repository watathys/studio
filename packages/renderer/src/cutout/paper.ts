// Paper itself: torn edges, sheets of it, newsprint, and how a piece lands on the page. The tear (four sizes of noise
// with a white fibre edge), the sheet that crosses the frame while the place changes under it and the landing curve are
// ported from reels-edit's paper-cutout-explainer (torn.py, film.js), MIT, (c) 2026 reels-edit contributors; see
// THIRD_PARTY_NOTICES.md.
import { FRAME } from "../flat/camera";
import { SERIF } from "../flat/fonts";
import { clamp, easeInOut, lerp, rng, type Pt } from "../flat/geom";
import { noise, noiseSheet, trace, type Ctx } from "../flat/ink";

export const FIBRE = "#f6f2e8";
export const NEWS_DARK = "#26262a";
export const NEWS_LIGHT = "#e9e1cd";

/** A sheet that covers the frame with room to spare; `tear` is the farthest its edge strays. */
export const SHEET = { w: 1400, h: 2760, tear: 90 } as const;
const STEP = 8;
/** How a sheet tears: long bends, shorter ones, and fibres. [every so many pixels, how far] */
const TEAR: readonly (readonly [number, number])[] = [[300, 92], [90, 38], [26, 14], [8, 7]];

/** A torn edge from 0 to `w`, straying round y = 0. */
export function tornEdge(w: number, seed: number): Pt[] {
  const n = noise(seed * 17 + 3);
  return Array.from({ length: Math.round(w / STEP) + 1 }, (_, i) => {
    const x = Math.min(w, i * STEP);
    return [x, TEAR.reduce((y, [every, far], k) => y + (n(x / every, k * 9.7) - 0.5) * far, 0)] as const;
  });
}
/** The same edge a little farther in, where the colour stops and the white fibres begin. */
export function fibreEdge(edge: readonly Pt[], seed: number, inwards: 1 | -1, wide = 1): Pt[] {
  const n = noise(seed * 31 + 11);
  return edge.map(([x, y]) => [x, y + inwards * wide * Math.max(4, 5 + n(x / 40) * 16 + n(x / 9, 5) * 7)] as const);
}

/** Where the sheet between two places is, `u` = 0..1 through the change, and which place is under it. */
export function sheetAt(u: number, dir: 1 | -1): { y: number; pic: "from" | "to" } {
  const [below, above] = [FRAME.h + SHEET.h / 2 + 20, -SHEET.h / 2 - 20];
  const k = easeInOut(u);
  return { y: dir > 0 ? lerp(below, above, k) : lerp(above, below, k), pic: u < 0.5 ? "from" : "to" };
}

const OVERSHOOT = 1.15;
/** How far a thrown piece has come: 0, a little past 1, 1. */
export const landing = (u: number): number => {
  const q = clamp(u) - 1;
  return 1 + (OVERSHOOT + 1) * q ** 3 + OVERSHOOT * q ** 2;
};

const WORDS = "morning city market paper street river window letter garden summer winter station people evening music bread harbour bridge weather travel kitchen picture village Sunday theatre number colour journey".split(" ");
/** Columns of small print. Always the same page: only ever seen as texture. */
function newsprint(ctx: Ctx, w: number, h: number, ink: string, seed: number): void {
  const r = rng(seed * 97 + 5);
  const col = 236;
  ctx.fillStyle = ink;
  ctx.textBaseline = "alphabetic";
  for (let x = 24; x < w; x += col + 26) {
    for (let y = 40 + r() * 60; y < h;) {
      const head = r() < 0.09;
      const px = head ? 34 : 15;
      ctx.font = `500 ${px}px "${SERIF}"`;
      let at = x;
      while (at < x + col - px * 2) {
        const word = WORDS[Math.floor(r() * WORDS.length)]!;
        const wide = ctx.measureText(word).width;
        if (at + wide > x + col) break;
        ctx.fillText(word, at, y);
        at += wide + px * 0.32;
      }
      y += px * (head ? 1.5 : 1.36) + (r() < 0.05 ? 26 : 0);
    }
  }
}

const canvas = (w: number, h: number): [OffscreenCanvas, OffscreenCanvasRenderingContext2D] => {
  const c = new OffscreenCanvas(w, h);
  return [c, c.getContext("2d")!];
};

let grainSheet: OffscreenCanvas | null = null;
export const grain = (): OffscreenCanvas => (grainSheet ??= noiseSheet(61, 34, 44, 512, [9, 9]));
const pages = new Map<string, OffscreenCanvas>();
/** A page of newsprint to fill things with: pale, or printed on black. */
export function newsPage(dark: boolean): OffscreenCanvas {
  const id = dark ? "dark" : "light";
  const have = pages.get(id);
  if (have) return have;
  const [c, g] = canvas(1048, 1024);
  g.fillStyle = dark ? NEWS_DARK : NEWS_LIGHT;
  g.fillRect(0, 0, c.width, c.height);
  newsprint(g, c.width, c.height, dark ? "rgba(255,255,255,0.09)" : "rgba(50,42,34,0.34)", dark ? 2 : 3);
  pages.set(id, c);
  return c;
}

export type Stock = "cream" | "blue" | "mustard" | "news";
export const STOCKS: readonly Stock[] = ["cream", "blue", "news", "mustard"];
const COLOR: Readonly<Record<Stock, string>> = { cream: "#e8dfcb", blue: "#3f7fc4", mustard: "#d9a441", news: NEWS_DARK };

/** Fills what is clipped with a stock of paper. */
export function stock(ctx: Ctx, kind: Stock, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = kind === "news" ? ctx.createPattern(newsPage(true), "repeat")! : COLOR[kind];
  ctx.fillRect(x, y, w, h);
  ctx.save();
  ctx.globalCompositeOperation = "overlay";
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = ctx.createPattern(grain(), "repeat")!;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

const at = (edge: readonly Pt[], y: number): Pt[] => edge.map(([px, py]) => [px, y + py] as const);
/** A torn piece, `w` wide, its torn edges round y = 0 and y = `h`, its shadow under it. */
export function tornPiece(ctx: Ctx, kind: Stock, w: number, h: number, seed: number, o: { top?: boolean; bottom?: boolean; wide?: number } = {}): void {
  const flat: Pt[] = [[0, 0], [w, 0]];
  const top = o.top === false ? flat : tornEdge(w, seed);
  const bottom = o.bottom === false ? flat : tornEdge(w, seed + 7);
  const inTop = o.top === false ? flat : fibreEdge(top, seed, 1, o.wide);
  const inBottom = o.bottom === false ? flat : fibreEdge(bottom, seed + 1, -1, o.wide);
  ctx.save();
  ctx.shadowColor = "rgba(20,16,12,0.5)"; ctx.shadowBlur = 26; ctx.shadowOffsetY = 8;
  trace(ctx, [...top, ...at(bottom, h).reverse()]);
  ctx.fillStyle = FIBRE;
  ctx.fill();
  ctx.shadowColor = "transparent";
  trace(ctx, [...inTop, ...at(inBottom, h).reverse()]);
  ctx.clip();
  stock(ctx, kind, -10, -SHEET.tear * 2, w + 20, h + SHEET.tear * 4);
  ctx.restore();
}

const sheets = new Map<Stock, OffscreenCanvas>();
const ROOM = 120; // round a sheet, for its edge and its shadow
/** A whole sheet, painted once. Draw it with `drawSheet`. */
function sheetOf(kind: Stock): OffscreenCanvas {
  const have = sheets.get(kind);
  if (have) return have;
  const [c, g] = canvas(SHEET.w, SHEET.h + ROOM * 2);
  g.translate(0, ROOM);
  tornPiece(g, kind, SHEET.w, SHEET.h, STOCKS.indexOf(kind) * 5 + 2, { wide: 1.5 });
  sheets.set(kind, c);
  return c;
}
/** The sheet with its middle at `y`. */
export function drawSheet(ctx: Ctx, kind: Stock, y: number, tilt: number): void {
  ctx.save();
  ctx.translate(FRAME.w / 2, y);
  ctx.rotate(tilt);
  ctx.drawImage(sheetOf(kind), -SHEET.w / 2, -SHEET.h / 2 - ROOM);
  ctx.restore();
}
