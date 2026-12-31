// Stick figure: a black pen on a white page, one red thing, and the drawing draws itself while you watch.
import { clamp01 } from '../core/util';
import { writtenAt, written } from '../flat/strokes';
import type { FlatStyle } from '../flat/engine';
import { pen, INK, PAPER, RED } from './pen';

export type Plate = 'ink';
export * from './pen';
export * from './people';
export * from './things';

const CAPTION_Y = 1462, SIZE = 74;

export const LOOK: FlatStyle<Plate> = {
  slug: 'stick-figure', hold: 2, plates: ['ink'], perCaption: 3, captions: false,
  paint: /* glsl */ `void main(){ vec2 p = px(vUv);
    float tooth = fbm(p / 3.2) - .5, wide = fbm(p / 420.) - .5;
    vec3 paper = vec3(.992, .988, .972) + tooth * .012 + wide * .014;
    vec4 i = texture2D(tP0, vUv + off(vec2(n21(p / 7.), n21(p / 7. + 9.)) - .5) * 1.6);
    float dry = smoothstep(.78, .98, n21(p / vec2(2.2, 3.1)) * .6 + n21(p / 11.) * .4);
    i *= 1. - .3 * dry;
    gl_FragColor = vec4(paper * (1. - i.a) + i.rgb, 1.); }`,
  // the page is pulled up off the pad; the next one lies under it
  change: /* glsl */ `vec3 change(vec2 uv, float k){ float e = k * k * (3. - 2. * k), edge = e * 1.25 + .05 * sin(uv.x * 3.14) * sin(k * 3.14) - .02;
    vec2 a = uv - vec2(0., edge); if (a.y >= 0.) return A(a) * (1. - .1 * smoothstep(.12, 0., a.y) * step(.001, k));
    return B(uv) * (1. - .32 * smoothstep(-.09, 0., a.y) * (1. - k)); }`,
  letter(c, cap) {
    const w = writtenAt(cap.text, 540, CAPTION_Y, SIZE), long = Math.max(0.16, Math.min(0.7, cap.words[cap.words.length - 1].e - cap.words[0].s));
    const loud = /balloon|heart|love|red/i.test(cap.text);
    const now = written(w.strokes, clamp01(cap.since / long));
    // the letters are rubbed free of what is under them
    for (const s of w.strokes) pen(c, s, { w: 46, seed: cap.n * 31, color: PAPER, wild: 1 });
    for (const s of now) pen(c, s, { w: 10, seed: cap.n * 31, color: loud ? RED : INK, wild: 1.6 });
  },
};
