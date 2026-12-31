// Rubber hose: a cartoon from 1932. Black, white and sepia; everything in the kitchen has gloves, shoes and an opinion, and all of
// it bounces to the band.
import type { FlatStyle } from '../flat/engine';
import { clamp01, easeOutBack, lerp, remap } from '../core/util';
import { at, ellipse, fill } from '../flat/pen';
export * from './cast';
export * from './kitchen';
export * from './swing';

export type Plate = 'set' | 'cel';

/** an old print: the painted set is softer and greyer than the cels, and the film has been through the projector a lot */
const PAINT = /* glsl */ `void main(){ vec2 p = px(vUv); float s = floor(uTime * 24.);
  vec2 weave = vec2(n21(vec2(uTime * 2.3, 1.)) - .5, n21(vec2(uTime * 2.9, 7.)) - .5) * 5.; vec2 uv = vUv + off(weave); float l = log2(uUnit);
  vec3 set = vec3(lum(textureLod(tP0, uv, max(0., 1.6 + l)).rgb)); set = mix(set, vec3(fbm(p / 26.)), .07) * (1. - .1 * (fbm(p / 5.) - .5)) * .92 + .05;
  vec4 a = texture2D(tP1, uv), soft = textureLod(tP1, uv, max(0., 1.3 + l)); a = mix(a, soft, .45);
  float shade = textureLod(tP1, uv + off(vec2(-14., -16.)), 3.8 + l).a; set *= 1. - .22 * shade;
  float g = lum(set) * (1. - a.a) + lum(a.rgb);
  float halo = lum(textureLod(tP1, uv, 5.4 + l).rgb) * .1; g += halo; g = smoothstep(.0, 1.02, g); g = mix(.075, .965, g);
  g += (h21(p + s * 17.) - .5) * .11 + (n21(p / 3. + s * 3.) - .5) * .05; g *= .97 + .05 * h11(s);
  // scratches, dust, a hair
  float col = h11(s * 1.7) * 1080.; g += .3 * smoothstep(1.6, 0., abs(p.x - col - sin(p.y / 300.) * 4.)) * step(.62, h11(s * 3.1));
  g += .16 * smoothstep(1.2, 0., abs(p.x - 812. - sin(p.y / 500. + uTime) * 6.)) * step(.4, n21(vec2(p.y / 160., s)));
  vec2 c = floor(p / 130.); float d = h21(c + s * 7.); if (d > .985) { vec2 o = (fract(p / 130.) - .5) * 130. - (vec2(h21(c + s), h21(c + s + 5.)) - .5) * 80.; g = mix(g, .06, smoothstep(6., 2., length(o * vec2(1., .6 + d * .4)))); }
  vec2 v = vUv - .5; g *= 1. - smoothstep(.18, .62, dot(v, v) * 1.55) * .72;
  gl_FragColor = vec4(mix(vec3(.05, .035, .03), vec3(1., .955, .86), g), 1.); }`;

export const LOOK: FlatStyle<Plate> = {
  slug: 'rubber-hose', hold: 1, plates: ['set', 'cel'], paint: PAINT, perCaption: 5, captions: false,
  fonts: [['Fredoka', 'fredoka-latin-600-normal.woff2', '600']],
  // the iris closes on the old scene and opens on the new one
  change: /* glsl */ `vec3 change(vec2 uv, float k){ vec2 p = px(uv), o = px(uFrom); float open = k < .5 ? 1. - k * 2. : k * 2. - 1.; open = open * open * (3. - 2. * open);
    float r = open * 1400., e = smoothstep(r + 5., r - 5., length(p - o)); return mix(vec3(.05, .035, .03), k < .5 ? A(uv) : B(uv), e * step(.004, open)); }`,
  // sing along: a ball hops from word to word
  letter(c, cap, t) {
    c.font = '600 84px Fredoka'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
    const ws = cap.words.map((w) => w.w + w.p), wide = ws.map((w) => c.measureText(w).width), gap = 26, total = wide.reduce((a, b) => a + b + gap, -gap), s = Math.min(1, 960 / total), y = 1462;
    const xs = wide.map((_, i) => wide.slice(0, i).reduce((a, b) => a + b + gap, -total / 2)), in_ = easeOutBack(remap(cap.since, 0, 0.16), 1.6);
    let now = 0; cap.words.forEach((w, i) => { if (t >= w.s - 0.06) now = i; });
    const w = cap.words[now], next = Math.min(now + 1, ws.length - 1), to = cap.words[next].s, k = clamp01((t - w.s) / Math.max(0.12, (next === now ? w.e : to) - w.s)), mid = (i: number) => xs[i] + wide[i] / 2;
    at(c, 540, y, { s: s * in_ }, () => {
      ws.forEach((word, i) => { const hop = i === now ? -14 * Math.sin(clamp01((t - cap.words[i].s) / 0.2) * Math.PI) : 0; c.strokeStyle = '#0b0807'; c.lineWidth = 24; c.strokeText(word, xs[i], hop); c.fillStyle = i <= now ? '#ffffff' : '#b9b2a8'; c.fillText(word, xs[i], hop); });
      const bx = lerp(mid(now), mid(next), k), by = -104 - Math.abs(Math.sin(k * Math.PI)) * 74, q = k < 0.12 ? 1.25 : 1;
      fill(c, ellipse(bx, by, 31 * q, 31 / q), '#0b0807'); fill(c, ellipse(bx, by, 23 * q, 23 / q), '#ffffff');
    });
  },
};
