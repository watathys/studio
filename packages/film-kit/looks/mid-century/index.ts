// Mid-century: a 1950s poster that moves. Flat paper shapes on one flat colour, no rooms, no light; snap, hold, snap.
import type { FlatStyle } from '../flat/engine';
import { easeOutBack, remap } from '../core/util';
import { at, fill, rect } from '../flat/pen';
import { C } from './shapes';
export * from './shapes';
export * from './people';

export type Plate = 'flat' | 'key';

/** print: thin ink that mottles, a black plate that sits a little off, dry edges */
const PAINT = /* glsl */ `void main(){ vec2 p = px(vUv);
  vec2 rough = vec2(n21(p / 5.) - .5, n21(p / 5. + 8.) - .5) * 2.2;
  vec3 paper = vec3(.965, .925, .835); vec4 f = texture2D(tP0, vUv + off(rough)); vec4 k = texture2D(tP1, vUv + off(rough * .7 + vec2(3.2, -2.4)));
  float mott = fbm(p / 5.) * .5 + n21(p / 1.8) * .5, wide = fbm(p / 240. + 3.), dry = smoothstep(.74, .9, fbm(p / vec2(90., 5.)) * .55 + n21(p / 2.6) * .45);
  vec3 ink = f.a > .003 ? f.rgb / f.a : paper;
  ink = mix(ink, paper, dry * .34 + (mott - .5) * .1); ink *= 1. - (wide - .5) * .12;
  vec3 pic = mix(paper, ink, f.a); vec3 kc = k.a > .003 ? k.rgb / k.a : vec3(0.);
  pic = mix(pic, pic * mix(kc, vec3(1.), .06 + dry * .3), k.a * (.93 + .07 * mott)); gl_FragColor = vec4(pic, 1.); }`;

export const LOOK: FlatStyle<Plate> = {
  slug: 'mid-century', hold: 1, plates: ['flat', 'key'], paint: PAINT, perCaption: 2, captions: false,
  // three slabs of colour slam across, the last one is the next poster. how: 0 from the right, 1 from below, 2 from the left, 3 from above
  change: /* glsl */ `vec3 change(vec2 uv, float k){ float x = uHow < .5 ? 1. - uv.x : uHow < 1.5 ? uv.y : uHow < 2.5 ? uv.x : 1. - uv.y, y = uHow < .5 || (uHow > 1.5 && uHow < 2.5) ? uv.y : uv.x;
    x += (y - .5) * .22; float e = 1. - pow(1. - k, 2.4); vec3 c = A(uv);
    if (x < e * 1.75 - .11) c = vec3(.87, .29, .18); if (x < e * 1.6 - .22) c = vec3(.94, .69, .22); if (x < e * 1.48 - .33) c = vec3(.12, .42, .44);
    vec3 b = B(uv); return x < e * 1.46 - .44 + step(.995, k) ? b : c; }`,
  letter(c, cap) {
    const pop = easeOutBack(remap(cap.since, 0, 0.13), 2.4), words = cap.words.map((w) => (w.w + w.p).toLowerCase());
    c.font = '900 92px CapSans'; c.textBaseline = 'alphabetic';
    const gap = 26, wide = words.map((w) => c.measureText(w).width + 44), total = wide.reduce((a, b) => a + b + gap, -gap), s = Math.min(1, 980 / total);
    let x = -total / 2;
    at(c, 540, 1424, { s: s * pop }, () => words.forEach((w, i) => {
      const up = (cap.n + i) % 2;
      at(c, x + wide[i] / 2, up ? -14 : 12, { rot: ((cap.n * 7 + i * 5) % 3 - 1) * 0.035 }, () => {
        fill(c, rect(-wide[i] / 2, -60, wide[i], 126), up ? C.ink : C.cream); c.fillStyle = up ? C.cream : C.ink; c.textAlign = 'center'; c.fillText(w, 0, 34);
      });
      x += wide[i] + gap;
    }));
  },
};
