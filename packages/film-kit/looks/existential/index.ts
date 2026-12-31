// Existential: enormous dark rooms, one lamp, and somebody very small. The camera hardly moves; the light does the talking.
import type { FlatStyle } from '../flat/engine';
import { clamp01 } from '../core/util';
export * from './space';
export * from './rooms';
export * from './people';

export type Plate = 'room' | 'air' | 'shade';

/** room: what the lamp reaches; air: light hanging in dust; shade: people and things that stand in front of it */
const PAINT = /* glsl */ `
vec3 haze(vec2 uv, float lod){ vec3 s = vec3(0.); vec2 r = exp2(lod) / uSize * .8; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) s += textureLod(tP1, uv + vec2(float(i), float(j)) * r, lod).rgb * (i == 0 ? 2. : 1.) * (j == 0 ? 2. : 1.); return s / 16.; }
void main(){ vec2 p = px(vUv); float l = log2(uUnit);
  vec3 room = textureLod(tP0, vUv, max(0., .8 + l)).rgb; room *= .93 + .14 * fbm(p / 3.) - .1 * (fbm(p / 90.) - .5);
  float smoke = .55 + .9 * fbm(vec2(p.x / 260. + uTime * .05, p.y / 300. - uTime * .035)) * fbm(vec2(p.x / 90. - uTime * .04, p.y / 120.)) * 1.7;
  vec3 air = (haze(vUv, 2.2 + l) * .5 + haze(vUv, 4.4 + l) * .5) * smoke + haze(vUv, 6.6 + l) * .45;
  vec4 s = textureLod(tP2, vUv, max(0., .4 + l));
  vec3 c = room + air; c = c * (1. - s.a) + s.rgb + air * s.a * .16;
  // dust that only the lamp can show
  for (int i = 0; i < 2; i++) { float z = 74. + float(i) * 58.; vec2 q = p / z + vec2(uTime * (.05 + .03 * float(i)), -uTime * (.09 - .03 * float(i))) + float(i) * 9.; vec2 id = floor(q), f = fract(q) - .5; vec2 o = (vec2(h21(id), h21(id + 7.)) - .5) * .7; float d = length(f - o) * z; c += haze(vUv, 5. + l) * 2.6 * smoothstep(3.4, 0., d) * step(.55, h21(id + 3.)); }
  c = 1. - exp(-c * 1.5); float g = lum(c); c = mix(vec3(.016, .022, .036), vec3(0.), smoothstep(0., .2, g)) + c;
  c += (h21(p + fract(uTime * 7.) * 53.) - .5) * (.045 + .03 * (1. - g)) + (n21(p / 2.2 + floor(uTime * 24.) * 7.) - .5) * .03;
  vec2 v = vUv - .5; c *= 1. - smoothstep(.12, .6, dot(v, v) * 1.5) * .55; gl_FragColor = vec4(max(c, 0.), 1.); }`;

export const LOOK: FlatStyle<Plate> = {
  slug: 'existential', hold: 1, plates: ['room', 'air', 'shade'], paint: PAINT, perCaption: 4, captions: false,
  fonts: [['Caslon', 'libre-caslon-text-500.woff2', '500']],
  // the lamp goes down, and another one comes up
  change: /* glsl */ `vec3 change(vec2 uv, float k){ float o = smoothstep(.55, 0., k), i = smoothstep(.45, 1., k); vec3 a = A(uv), b = B(uv); return a * a * o * 1.0 / max(.35, lum(a) + .35) * 1.2 * o + a * o * o * .4 + b * mix(lum(b), 1., i) * i; }`,
  letter(c, cap) {
    c.font = '500 60px Caslon'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.letterSpacing = '2px';
    c.globalAlpha = clamp01(cap.since / 0.3) * clamp01(cap.left / 0.14); c.shadowColor = 'rgba(0,0,0,0.9)'; c.shadowBlur = 22; c.fillStyle = '#efe3cb'; c.fillText(cap.text, 540, 1424); c.fillText(cap.text, 540, 1424);
  },
};
