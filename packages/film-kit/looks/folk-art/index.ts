// Folk art: a painted wooden chest. Dolls, animals and flowers on a dark ground, everything in patterns, everything blooms.
import type { FlatStyle } from '../flat/engine';
import { easeOutBack, remap } from '../core/util';
import { at, fill, line, type P } from '../flat/pen';
import { F } from './paint';
export * from './paint';
export * from './garden';
export * from './dolls';

export type Plate = 'paint';

/** thick matt paint on wood: brush hairs, a little relief, worn edges */
const PAINT = /* glsl */ `void main(){ vec2 p = px(vUv);
  vec2 hand = vec2(n21(p / 8.) - .5, n21(p / 8. + 4.) - .5) * 2.4; vec4 a = texture2D(tP0, vUv + off(hand));
  float hairs = n21(vec2(p.x / 2.4 + fbm(p / 70.) * 16., p.y / 60.)) * .5 + n21(vec2(p.x / 60., p.y / 2.6 + fbm(p / 60. + 5.) * 14.)) * .5, body = fbm(p / 28.);
  float up = lum(texture2D(tP0, vUv + off(hand + vec2(-1.6, -1.8))).rgb), low = lum(texture2D(tP0, vUv + off(hand + vec2(1.6, 1.8))).rgb);
  vec3 c = a.rgb * (1. + (hairs - .5) * .2 + (body - .5) * .13) + (low - up) * -.16;
  float worn = smoothstep(.73, .8, fbm(p / 19. + 50.)) * smoothstep(.45, .75, fbm(p / 170. + 9.)); c = mix(c, vec3(.33, .19, .12) * (.8 + .4 * n21(vec2(p.x / 3., p.y / 80.))), worn * .75);
  float crack = smoothstep(.03, .0, abs(fbm(p / 60. + 20.) - .5)) * smoothstep(.55, .75, fbm(p / 200. + 31.)); c *= 1. - .25 * crack;
  vec2 v = vUv - .5; gl_FragColor = vec4(c * (1.04 - dot(v, v) * .3), 1.); }`;

export const LOOK: FlatStyle<Plate> = {
  slug: 'folk-art', hold: 1, plates: ['paint'], paint: PAINT, perCaption: 3, captions: false,
  fonts: [['Playfair', 'playfair-display-latin-900-italic.woff2', '900', 'italic']],
  // one flower opens over the page, ring by ring, and the next page is in its heart
  change: /* glsl */ `float petal(vec2 d, float n, float turn){ float a = atan(d.y, d.x) + turn; return length(d) / (.72 + .28 * pow(abs(cos(a * n * .5)), .7)); }
  vec3 change(vec2 uv, float k){ vec2 d = px(uv) - px(uFrom); float e = k * k * (3. - 2. * k), R = e * 2300.; vec3 c = A(uv);
    for (int i = 0; i < 4; i++) { float f = float(i), r = petal(d, 12. - f, f * .26 + e * .7) - (R - f * 190. - 40.); vec3 q = i == 0 ? vec3(.84, .2, .16) : i == 1 ? vec3(.97, .68, .2) : i == 2 ? vec3(.98, .93, .8) : vec3(.15, .47, .42);
      if (r < 0.) c = q * (1. - .16 * smoothstep(-26., 0., r)); if (r < 0. && r > -9.) c = mix(c, vec3(.98, .93, .8), i == 2 ? 0. : .85); }
    return petal(d, 8., e * .7) < R - 830. + step(.999, k) * 4000. ? B(uv) : c; }`,
  // a painted ribbon carries the words
  letter(c, cap) {
    const k = easeOutBack(remap(cap.since, 0, 0.18), 1.5), text = cap.text; c.font = 'italic 900 82px Playfair'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const w = (c.measureText(text).width + 120) / 2, s = Math.min(1, 500 / (w + 70));
    at(c, 540, 1424, { s: s, sx: k }, () => {
      for (const d of [-1, 1]) { fill(c, [[d * (w - 40), -34], [d * (w + 78), -26], [d * (w + 44), 22], [d * (w + 78), 72], [d * (w - 40), 74]], '#b5281f'); fill(c, [[d * (w - 40), 56], [d * w, 56], [d * (w - 40), 76]], '#6d130f'); }
      const top: P[] = [[-w, -62], [0, -72], [w, -62], [w, 56], [0, 46], [-w, 56]]; fill(c, top, F.cream, false); line(c, [[-w + 12, -48], [0, -58], [w - 12, -48]], F.red, 5, { round: true }); line(c, [[-w + 12, 43], [0, 33], [w - 12, 43]], F.red, 5, { round: true });
      c.fillStyle = '#8f1d18'; c.fillText(text, 0, -8);
    });
  },
};
