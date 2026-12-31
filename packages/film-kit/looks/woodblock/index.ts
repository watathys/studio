// Woodblock: an old Japanese print, cut in cherry wood. Waves, mountains, kimonos; one long scroll that slides past.
import type { FlatStyle } from '../flat/engine';
import { clamp01 } from '../core/util';
import { fill, line, rect } from '../flat/pen';
import { INK } from './block';
export * from './block';
export * from './people';
export * from './sea';

export type Plate = 'color' | 'key';

/** colour rubbed into damp paper from blocks: the grain of the wood shows, the ink thins by hand, the lines sit a hair off */
const PAINT = /* glsl */ `void main(){ vec2 p = px(vUv);
  vec2 wood = vec2(p.x / 330. + fbm(p / vec2(420., 90.)) * .5, p.y / 6.5 + fbm(p / vec2(260., 60.) + 4.) * 7.);
  float grain = n21(wood) * .6 + n21(wood * vec2(2., 2.7) + 9.) * .4, rub = fbm(p / 13.) , fibre = smoothstep(.72, .9, fbm(p / vec2(46., 3.) + 30.)) + smoothstep(.74, .9, fbm(p / vec2(3., 40.) + 60.));
  vec2 bite = vec2(n21(p / 4.) - .5, n21(p / 4. + 6.) - .5) * 1.8;
  vec3 paper = vec3(.935, .868, .735) + fibre * .03 - (fbm(p / 210.) - .5) * .07;
  vec4 c = texture2D(tP0, vUv + off(bite + vec2(-1.6, 1.4))), k = texture2D(tP1, vUv + off(bite * .8));
  vec3 ink = c.a > .003 ? c.rgb / c.a : vec3(1.); float load = c.a * (1. - .2 * smoothstep(.5, .95, grain) - .16 * smoothstep(.55, .8, rub));
  vec3 pic = paper * mix(vec3(1.), ink * 1.04, load);
  vec3 kc = k.a > .003 ? k.rgb / k.a : vec3(0.); pic = mix(pic, kc, k.a * (.94 - .22 * smoothstep(.62, .9, rub)));
  vec2 q = min(p, vec2(1080., 1920.) - p); float edge = min(q.x, q.y) - 26. - (n21(p / 9.) - .5) * 4.; pic = mix(paper * 1.02, pic, smoothstep(-1., 1., edge)); pic = mix(pic, vec3(.13, .16, .23), smoothstep(5., 3.4, abs(edge - 1.)) * .9);
  gl_FragColor = vec4(pic, 1.); }`;

export const LOOK: FlatStyle<Plate> = {
  slug: 'woodblock', hold: 2, plates: ['color', 'key'], paint: PAINT, perCaption: 3, captions: false,
  fonts: [['Caslon', 'libre-caslon-text-500.woff2', '500']],
  // the scroll is pulled on to the next picture; a strip of silk lies between them
  change: /* glsl */ `vec3 change(vec2 uv, float k){ float e = k * k * (3. - 2. * k), w = 1.16, x = uv.x + e * w; if (x < 1.) return A(vec2(x, uv.y));
    if (x >= w) return B(vec2(x - w, uv.y)); vec2 p = vec2(x * 1080., px(uv).y); float d = step(.5, fract((p.x + p.y) / 54.)) * step(.5, fract((p.x - p.y) / 54.));
    return mix(vec3(.17, .27, .33), vec3(.62, .52, .3), d * .55) * (.9 + .1 * n21(p / 2.)); }`,
  // the words stand in a red title box, as on the old prints
  letter(c, cap) {
    const ws = cap.words.map((w) => (w.w + w.p).toUpperCase()); c.font = '500 62px Caslon'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const w = Math.max(250, ...ws.map((x) => c.measureText(x).width + 60)), row = 84, h = ws.length * row + 44, x = 990 - w, y = 184;
    c.globalAlpha = clamp01(cap.since / 0.1);
    fill(c, rect(x, y, w, h), '#b8392b'); line(c, rect(x + 9, y + 9, w - 18, h - 18), '#f0dcb4', 3, { closed: true, join: 'miter' }); line(c, rect(x, y, w, h), INK, 5, { closed: true, join: 'miter' });
    c.fillStyle = '#f6e6c4'; ws.forEach((x_, i) => c.fillText(x_, x + w / 2, y + 22 + row * (i + 0.5) + 4));
  },
};
