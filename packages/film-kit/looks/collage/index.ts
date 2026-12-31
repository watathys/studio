// Collage: an explainer made on a desk. Old photographs cut out with scissors, torn sheets, maps and newspapers, red pencil and
// yellow marker, and one camera that glides over all of it.
import { clamp01, hash1 } from '../core/util';
import type { FlatStyle } from '../flat/engine';
import { at } from '../flat/pen';
import { marker } from './marks';
import { INK, scrap } from './paper';
export * from './marks';
export * from './paper';
export * from './people';
export * from './things';
export { lay, piece } from '../flat/cut';

/** one plate: pieces of paper lie on each other in the order they are drawn */
export type Plate = 'page';

const PAINT = /* glsl */ `void main(){ vec2 p = px(vUv); vec3 c = texture2D(tP0, vUv).rgb;
  float fib = fbm(p / vec2(3.4, 12.)) * .5 + fbm(p / vec2(13., 2.8) + 7.) * .5, up = fbm((p + vec2(-3., -3.)) / 150.) - fbm(p / 150.);
  c *= 1. + (fib - .5) * .09 + up * .9; float g = n21(p * 1.7 + uDraw * 13.) - .5; c += g * .028;
  // the lamp hangs over the middle of the desk
  vec2 v = (vUv - vec2(.5, .54)) * vec2(.9, 1.); c *= 1.045 - dot(v, v) * .62; c = mix(vec3(lum(c)), c, 1.06); gl_FragColor = vec4(clamp(c, 0., 1.), 1.); }`;
const SMALL = new Set('a an the of to in on at by for from with and or but so as is are was were his her their its our your my this that it he she they we you i be had has have not'.split(' '));

export const LOOK: FlatStyle<Plate> = {
  slug: 'collage', hold: 1, plates: ['page'], paint: PAINT, perCaption: 3, captions: false,
  fonts: [['Playfair', 'playfair-display-latin-900-italic.woff2', '900', 'italic'], ['Caslon', 'libre-caslon-text-500.woff2', '500'], ['Mono', 'JetBrainsMono-Bold.ttf', '700']],
  // a torn sheet is pulled up through the picture, and the next one lies under it. how: 0 cream, 1 black, 2 yellow, 3 blue, 4 red
  change: /* glsl */ `float tear(float x, float s){ return (fbm(vec2(x / 210., s)) - .5) * 190. + (fbm(vec2(x / 46., s + 3.)) - .5) * 60. + (n21(vec2(x / 9., s + 5.)) - .5) * 13.; }
    vec3 change(vec2 uv, float k){ vec2 p = px(uv); float e = k < .5 ? 2. * k * k : 1. - 2. * (1. - k) * (1. - k), lean = (p.x - 540.) * -.13;
      float head = mix(2260., -900., e) + lean + tear(p.x, 2.), tail = head + 900. + 260. * sin(e * 3.14) + tear(p.x, 11.) - tear(p.x, 2.);
      vec3 paper = uHow < .5 ? vec3(.937, .91, .847) : uHow < 1.5 ? vec3(.12, .113, .125) : uHow < 2.5 ? vec3(1., .82, .2) : uHow < 3.5 ? vec3(.2, .46, .74) : vec3(.86, .25, .17);
      float fib = fbm(p / vec2(3.4, 12.)) * .5 + fbm(p / vec2(13., 2.8)) * .5; paper *= 1. + (fib - .5) * .16; vec3 white = vec3(.975, .96, .92) * (.95 + .1 * n21(p / 3.));
      float w1 = 16. + 26. * fbm(vec2(p.x / 26., 7.)), w2 = 16. + 26. * fbm(vec2(p.x / 26., 17.));
      if (p.y < head) return A(uv) * (1. - .5 * smoothstep(40., 0., head - p.y));
      if (p.y > tail) return B(uv) * (1. - .55 * smoothstep(60., 0., p.y - tail));
      return p.y < head + w1 || p.y > tail - w2 ? white : paper; }`,
  // a strip of paper with the words, and the one that matters under yellow marker
  letter(c, cap) {
    const size = 74, words = cap.words.map((x) => x.w + x.p), k = clamp01(cap.since / 0.13), out = clamp01(cap.left / 0.07); let main = -1; words.forEach((w, i) => { const v = cap.words[i].w; if (!SMALL.has(v.toLowerCase()) && (main < 0 || v.length > cap.words[main].w.length)) main = i; });
    c.font = `900 ${size}px Inter`; const gap = size * 0.27, wide = words.map((w) => c.measureText(w).width), total = wide.reduce((a, b) => a + b, 0) + gap * (words.length - 1), s = Math.min(1, 900 / total), e = (i: number) => (hash1(cap.n * 9 + i) - 0.5) * 9, h = size * 1.5;
    at(c, 540, 1440 + (1 - k) * 46, { rot: (hash1(cap.n) - 0.5) * 0.028, s }, () => {
      c.globalAlpha = Math.min(k * 1.6, out); scrap(c, [[-total / 2 - 34 + e(1), -h / 2 + e(2)], [total / 2 + 34 + e(3), -h / 2 + e(4)], [total / 2 + 34 + e(5), h / 2 + e(6)], [-total / 2 - 34 + e(7), h / 2 + e(8)]], INK.white, { lift: 13 });
      let x = -total / 2; c.textAlign = 'left'; c.textBaseline = 'middle'; words.forEach((w, i) => { const said = cap.since - (cap.words[i].s - cap.words[0].s) - 0.04; if (i === main) marker(c, x - 6, -size * 0.5, wide[i] + 12, size * 1.02, said / 0.16); c.fillStyle = INK.black; c.font = `900 ${size}px Inter`; c.fillText(w, x, size * 0.03); x += wide[i] + gap; });
    });
  },
};
