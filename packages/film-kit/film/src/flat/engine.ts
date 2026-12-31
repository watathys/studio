// A drawn film. Every shot draws itself with a 2D pen on one or more plates (paint, ink, glow ...), the style's shader
// makes a finished picture of the plates (paper, bleed, halftone, light), and the style's own scene change joins two pictures.
import * as THREE from 'three';
import { clock, Pass, target } from '../core/gl';
import type { LookBase } from '../core/look';
import { clamp01, remap } from '../core/util';
import type { FilmEngine, Word } from '../types';
import { H, W, type C2 } from './pen';

/** The plates of one picture: `g.paint`, `g.ink` ... are 2D contexts in 1080 x 1920. */
export type Plates<N extends string> = Readonly<Record<N, C2>>;

export interface FlatShot<N extends string> {
  id: string;
  /** seconds in the film */
  a: number;
  b: number;
  /** t: seconds in the film; s: seconds since the shot began; k: 0 to 1 through the shot */
  draw(g: Plates<N>, t: number, s: number, k: number): void;
  /** How this shot comes in: null or left out is a hard cut; else the style's own change, over `time` seconds, half before `a`. */
  enter?: { time: number; how?: number; x?: number; y?: number } | null;
  /** four numbers for the style's shader */
  mood?: (t: number) => readonly [number, number, number, number];
}

export interface Caption {
  text: string;
  words: readonly Word[];
  /** seconds since it came up, and seconds until it goes */
  since: number;
  left: number;
  /** its number in the film, for changing colours and tilts */
  n: number;
}

export interface FlatStyle<N extends string> extends LookBase {
  /** the names of the plates, in the order the shader gets them: tP0, tP1 ... */
  plates: readonly N[];
  /** a fragment shader: the plates as one picture. See PAINT_LIB for what it is given. */
  paint: string;
  /** GLSL: `vec3 change(vec2 uv, float k)`; A(uv) is the picture that goes, B(uv) the one that comes */
  change: string;
  /** letters the captions into the picture */
  letter?: (c: C2, caption: Caption, t: number) => void;
  /** words a caption */
  perCaption?: number;
  /** pictures the shader may use, made once: tX0, tX1 ... */
  extra?: () => HTMLCanvasElement[];
}

/** What every flat style's shader is given. Plates come with colour already times alpha. */
export const PAINT_LIB = /* glsl */ `uniform sampler2D tP0, tP1, tP2, tP3, tX0, tX1; uniform vec2 uSize; uniform float uUnit, uTime, uDraw, uShot; uniform vec4 uMood;
/** this place in pixels at 1080 wide, y down like the pen */
vec2 px(vec2 uv){ return vec2(uv.x, 1. - uv.y) * uSize / uUnit; }
vec2 off(vec2 d){ return vec2(d.x, -d.y) * uUnit / uSize; }
vec4 over(vec4 a, vec4 b){ return b + a * (1. - b.a); }
`;
const CHANGE_LIB = /* glsl */ `uniform sampler2D tA, tB; uniform vec2 uSize, uFrom; uniform float uUnit, uK, uHow, uTime, uDraw, uShot;
vec3 A(vec2 uv){ return texture2D(tA, uv).rgb; }
vec3 B(vec2 uv){ return texture2D(tB, uv).rgb; }
vec2 px(vec2 uv){ return vec2(uv.x, 1. - uv.y) * uSize / uUnit; }
vec2 off(vec2 d){ return vec2(d.x, -d.y) * uUnit / uSize; }
`;

/** words that belong to the next one: a caption never ends on them */
const WEAK = new Set('a an the of to in on at by for from with and or but so as is are was were his her their its our your my this that into not'.split(' '));
/** Captions: words in groups, broken at punctuation, never in the middle of "the / train". */
export function captionsOf(words: readonly Word[], per: number): { s: number; e: number; words: Word[] }[] {
  const out: { s: number; e: number; words: Word[] }[] = [];
  let now: Word[] = [];
  for (const w of words) {
    now = [...now, w];
    const stop = /[.,!?;:]/.test(w.p); if (now.length < per && !stop) continue;
    const loose = !stop && now.length > 1 && WEAK.has(w.w.toLowerCase()) ? now.slice(-1) : [], group = now.slice(0, now.length - loose.length);
    out.push({ s: group[0].s, e: group[group.length - 1].e, words: group }); now = loose;
  }
  return now.length ? [...out, { s: now[0].s, e: now[now.length - 1].e, words: now }] : out;
}
const LEAD_S = 0.1;

export interface FlatFilm<N extends string> {
  style: FlatStyle<N>;
  shots: readonly FlatShot<N>[];
  words: readonly Word[];
}

export function playFlat<N extends string>(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }, film: FlatFilm<N>): FilmEngine {
  const { style, shots } = film, w = Math.round(o.width * o.scale), h = Math.round(o.height * o.scale), unit = w / W;
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, alpha: false });
  r.setPixelRatio(1); r.setSize(w, h, false); r.autoClear = false;
  const mips = { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter } as const;

  const plateSet = () => {
    const made = style.plates.map((name) => {
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const tex = new THREE.CanvasTexture(cv);
      Object.assign(tex, { premultiplyAlpha: true, colorSpace: THREE.NoColorSpace, ...mips });
      return { name, c: cv.getContext('2d')!, tex };
    });
    return { made, g: Object.fromEntries(made.map((p) => [p.name, p.c])) as Record<N, C2> };
  };
  const plates = plateSet();
  const extra = (style.extra?.() ?? []).map((cv) => { const t = new THREE.CanvasTexture(cv); Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, colorSpace: THREE.NoColorSpace, ...mips }); return t; });
  const lettered = document.createElement('canvas'); lettered.width = w; lettered.height = h;
  const lc = lettered.getContext('2d')!, letterTex = new THREE.CanvasTexture(lettered);
  Object.assign(letterTex, { premultiplyAlpha: true, colorSpace: THREE.NoColorSpace });

  const size = new THREE.Vector2(w, h), pics = [target(w, h, mips), target(w, h, mips)];
  const paint = new Pass(PAINT_LIB + style.paint, { uSize: size, uUnit: unit, ...Object.fromEntries(extra.map((t, i) => [`tX${i}`, t])), ...Object.fromEntries(plates.made.map((p, i) => [`tP${i}`, p.tex])) });
  const change = new Pass(`${CHANGE_LIB}${style.change}\nvoid main(){ gl_FragColor = vec4(change(vUv, uK), 1.); }`, { uSize: size, uUnit: unit });
  const show = new Pass('uniform sampler2D tPic, tLetters; void main(){ vec4 l = texture2D(tLetters, vUv); gl_FragColor = vec4(texture2D(tPic, vUv).rgb * (1. - l.a) + l.rgb, 1.); }', { tLetters: letterTex });
  const whole = target(w, h);
  const captions = captionsOf(film.words, style.perCaption ?? 1);

  const picture = (i: number, t: number, to: THREE.WebGLRenderTarget) => {
    const shot = shots[i];
    for (const p of plates.made) {
      p.c.setTransform(1, 0, 0, 1, 0, 0); p.c.globalAlpha = 1; p.c.globalCompositeOperation = 'source-over'; p.c.filter = 'none';
      p.c.clearRect(0, 0, w, h); p.c.setTransform(unit, 0, 0, unit, 0, 0);
    }
    for (const p of plates.made) p.c.save();
    shot.draw(plates.g, t, t - shot.a, clamp01(remap(t, shot.a, shot.b)));
    for (const p of plates.made) { p.c.restore(); p.tex.needsUpdate = true; }
    paint.set({ uTime: t, uDraw: clock.drawing, uShot: i, uMood: new THREE.Vector4(...(shot.mood?.(t) ?? [0, 0, 0, 0])) }).run(r, to);
  };

  const letters = (t: number) => {
    lc.setTransform(1, 0, 0, 1, 0, 0); lc.clearRect(0, 0, w, h); lc.setTransform(unit, 0, 0, unit, 0, 0);
    captions.forEach((c, n) => {
      const on = c.s - LEAD_S, off = n + 1 < captions.length ? Math.min(captions[n + 1].s - LEAD_S, c.e + 0.6) : c.e + 0.6;
      if (t < on || t >= off) return;
      lc.save();
      style.letter?.(lc, { words: c.words, text: c.words.map((x) => x.w + x.p).join(' '), since: t - on, left: off - t, n }, t);
      lc.restore();
    });
    letterTex.needsUpdate = true;
  };

  return {
    frame(t) {
      const last = shots.length - 1, i = Math.max(0, shots.findIndex((s, n) => t < s.b - 1e-4 || n === last));
      const next = shots[i + 1], half = (s: FlatShot<N> | undefined) => (s?.enter ? s.enter.time / 2 : 0);
      const from = next && t > next.a - half(next) ? i : i > 0 && t < shots[i].a + half(shots[i]) ? i - 1 : -1;
      if (from < 0) picture(i, t, whole);
      else {
        const into = shots[from + 1], e = into.enter!;
        picture(from, t, pics[0]);
        picture(from + 1, t, pics[1]);
        change.set({ tA: pics[0].texture, tB: pics[1].texture, uK: clamp01(remap(t, into.a - e.time / 2, into.a + e.time / 2)), uHow: e.how ?? 0, uFrom: new THREE.Vector2((e.x ?? W / 2) / W, 1 - (e.y ?? H * 0.45) / H), uTime: t, uDraw: clock.drawing, uShot: from }).run(r, whole);
      }
      if (style.letter) letters(t);
      show.set({ tPic: whole.texture }).run(r, null);
    },
    dispose() { r.dispose(); },
  };
}
