// Paper cutout: people and things clipped from an old picture magazine, laid on torn coloured paper and newsprint, moved by hand.
import type { FlatStyle } from '../flat/engine';
import { at } from '../flat/pen';
import { clamp01 } from '../core/util';
import { strips } from './cut';
export { INK, STRIP, thing, torn, tornPiece, type Light, type Stock } from './cut';
export * from './people';
export { birds, front, place, prop, type Place, type PlaceId, type Scene } from './places';
export { bar, blob, box, oval, poly, round, type Color, type Role, type Shape } from './parts/shapes';
export { pendant, room } from './parts/sets';
export { layer, stepped, sway, thrown, up, type View } from '../flat/view';

export type Plate = 'page';

/** the page, the grain of its paper, and the dark newsprint that is torn open in the first second; past the newsprint's own edge its page simply goes on */
const PAINT = /* glsl */ `void main(){ vec2 p = px(vUv); vec3 c = texture2D(tP0, vUv).rgb; float s = uTime, open = pow(1. - clamp(s / .8, 0., 1.), 3.);
  float fib = fbm(p / vec2(4., 11.)) * .5 + fbm(p / vec2(12., 3.) + 7.) * .5, soft = fbm(p / 26.);
  c *= 1. + (fib - .5) * .1 + (soft - .5) * .05;
  float two = floor(uTime * 7.5), move = p.y < 960. ? 190. * open + 1.5 * sin(two * .31 + 8.5) : -330. * open; vec2 q = vec2(p.x, p.y - move); if (q.y < 0.) q.y += 1919.; else if (q.y > 1719.) q.y = 1719. + mod(q.y - 1719., 200.); vec4 n = textureLod(tX0, vec2(q.x / 1080., 1. - q.y / 1920.), 0.); c = mix(c, n.rgb * (1. + (fib - .5) * .1), n.a);
  gl_FragColor = vec4(clamp(c, 0., 1.), 1.); }`;

export const LOOK: FlatStyle<Plate> = {
  slug: 'paper-cutout', hold: 1, plates: ['page'], paint: PAINT, perCaption: 3, captions: false, extra: () => [strips()],
  fonts: [['Caslon', 'libre-caslon-text-500.woff2', '500'], ['Mono', 'JetBrainsMono-Bold.ttf', '700'], ['Round', 'fredoka-latin-600-normal.woff2', '600']],
  // a torn sheet is pulled across, and the place changes under it. how: 0 cream, 1 blue, 2 newsprint, 3 mustard
  change: /* glsl */ `float tear(float x, float s){ return (fbm(vec2(x / 230., s)) - .5) * 150. + (fbm(vec2(x / 60., s + 3.)) - .5) * 60. + (n21(vec2(x / 9., s + 5.)) - .5) * 12.; }
    vec3 change(vec2 uv, float k){ float s = floor(k * 14. + .5) / 14.; vec2 p = px(uv); float e = .5 - .5 * cos(3.14159 * s), lean = (p.x - 540.) * .035, head = mix(2180., -2560., e) + lean + tear(p.x, 2.), tail = head + 2440. + tear(p.x, 11.) - tear(p.x, 2.);
      vec3 paper = uHow < .5 ? vec3(.91, .875, .796) : uHow < 1.5 ? vec3(.247, .498, .769) : uHow < 2.5 ? vec3(.15, .15, .165) : vec3(.851, .643, .255); float fib = fbm(p / vec2(4., 11.)); paper *= 1. + (fib - .5) * .14; vec3 white = vec3(.965, .95, .91) * (.95 + .1 * n21(p / 3.));
      float w1 = 12. + 24. * fbm(vec2(p.x / 26., 7.)), w2 = 12. + 24. * fbm(vec2(p.x / 26., 17.));
      if (p.y < head) return A(uv) * (1. - .45 * smoothstep(34., 0., head - p.y)); if (p.y > tail) return B(uv) * (1. - .5 * smoothstep(50., 0., p.y - tail));
      return p.y < head + w1 || p.y > tail - w2 ? white : paper; }`,
  // round white letters with a dark edge: the signs in the picture have the typewriter
  letter(c, cap) {
    c.font = '600 84px Round'; c.textAlign = 'center'; c.textBaseline = 'middle'; const k = clamp01(cap.since / 0.1), s = Math.min(1, 930 / c.measureText(cap.text).width);
    at(c, 540, 1452, { s: s * (0.86 + 0.14 * k), rot: ((cap.n % 3) - 1) * 0.012 }, () => { c.globalAlpha = Math.min(1, k * 1.5); c.lineJoin = 'round'; c.shadowColor = 'rgba(20,14,8,0.55)'; c.shadowBlur = 20; c.shadowOffsetY = 9; c.strokeStyle = '#26262a'; c.lineWidth = 24; c.strokeText(cap.text, 0, 0); c.shadowColor = 'transparent'; c.fillStyle = '#ffffff'; c.fillText(cap.text, 0, 0); });
  },
};
