// Watercolour: a quiet picture book. Big wet landscapes, very small people, and one page that bleeds into the next.
import type { FlatStyle } from '../flat/engine';
import { clamp01 } from '../core/util';
export * from './brush';
export * from './people';
export * from './places';

export type Plate = 'wash' | 'pencil';
const WORDS_Y = 1452;

/** pigment: runs at the edge, sits in the paper's grain, thins and pools; `wash` is what was painted */
const PAINT = /* glsl */ `
vec4 wash(vec2 uv, float lod){ return textureLod(tP0, uv, lod); }
void main(){ vec2 p = px(vUv);
  vec2 run = vec2(fbm(p / 46.) - .5, fbm(p / 46. + 7.) - .5) * 15. + vec2(n21(p / 9.) - .5, n21(p / 9. + 3.) - .5) * 4.;
  vec2 uv = vUv + off(run); float l = log2(uUnit);
  vec4 a = wash(uv, 0.), soft = wash(uv, 3.6 + l), wide = wash(uv, 5.2 + l);
  vec3 c = a.a > .003 ? a.rgb / a.a : vec3(1.);
  // the rim: pigment gathers where one wash ends
  float rim = clamp((lum(soft.rgb + 1. - soft.a) - lum(a.rgb + 1. - a.a)) * 2.2, 0., 1.) + clamp((lum(wide.rgb + 1. - wide.a) - lum(a.rgb + 1. - a.a)) * .7, 0., .5);
  float grain = fbm(p / 3.1) * .6 + n21(p / 1.7) * .4, pool = fbm(p / 170. + 3.), cloud = fbm(p / 64. + 11.);
  float load = 1. + rim * .95 + (pool - .5) * .85 + (cloud - .5) * .4 + (grain - .5) * .34;
  // thin paint is the paper shining through: darker means more pigment, not grey
  vec3 dye = pow(clamp(c, .02, 1.), vec3(max(.25, load)));
  // back-runs: pale blooms where water fell in
  float b = fbm(p / 210. + 41. + uShot * 13.7), bloom = smoothstep(.66, .74, b); dye = mix(dye, mix(dye, vec3(1.), .13), bloom * (1. - rim)); dye *= 1. - .1 * exp(-abs(b - .66) / .008) * a.a;
  vec3 paper = vec3(.985, .968, .93) - (grain - .5) * .05 - smoothstep(.45, .8, fbm(p / 300.)) * .02;
  vec3 pic = paper * mix(vec3(1.), dye, a.a);
  vec4 g = texture2D(tP1, vUv + off(run * .12)); pic = mix(pic, pic * (g.a > .003 ? g.rgb / g.a : vec3(1.)), g.a * (.55 + .5 * smoothstep(.3, .62, grain)));
  // the paint stops a finger's breadth before the paper does, on all four sides
  vec2 q = min(p, vec2(1080., 1920.) - p); float edge = min(q.x, q.y) - 20. + (fbm(p / 60. + 5.) - .5) * 34. + (fbm(p / 14. + 2.) - .5) * 9.;
  pic = mix(paper, pic, smoothstep(-6., 7., edge)); pic *= 1. - .22 * exp(-abs(edge) / 7.) * step(0., edge);
  gl_FragColor = vec4(pic, 1.); }`;

export const LOOK: FlatStyle<Plate> = {
  slug: 'watercolor', hold: 2, plates: ['wash', 'pencil'], paint: PAINT, perCaption: 4, captions: false,
  fonts: [['Caslon', 'libre-caslon-text-500.woff2', '500']],
  // the next picture soaks into this one from one drop, with a dark wet front
  change: /* glsl */ `vec3 change(vec2 uv, float k){ vec2 p = px(uv), o = px(uFrom);
    float d = length((p - o) * vec2(1., .8)) + (fbm(p / 150.) - .5) * 620. + (fbm(p / 38.) - .5) * 120., r = mix(-420., 1900., k * k * (3. - 2. * k));
    float in_ = smoothstep(30., -30., d - r), front = exp(-abs(d - r) / 26.), ahead = smoothstep(260., 0., d - r) * step(0., d - r);
    vec3 a = mix(A(uv), A(uv + off(normalize(p - o + .1) * -22.)) * .6 + .4 * vec3(.985, .968, .93), ahead);
    return mix(a, B(uv), in_) * (1. - .34 * front * vec3(.55, .75, 1.)); }`,
  letter(c, cap) {
    c.font = '500 78px Caslon'; const wide = c.measureText(cap.text).width; if (wide > 900) c.font = `500 ${Math.round((78 * 900) / wide)}px Caslon`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.globalAlpha = clamp01(cap.since / 0.35) * clamp01(cap.left / 0.12);
    // white gouache on the picture itself, with a darker wash under it so it can be read on any ground
    c.save(); c.fillStyle = 'rgba(30,38,60,0.5)'; c.shadowColor = 'rgba(30,38,60,0.95)'; c.shadowBlur = 46; for (let i = 0; i < 3; i++) c.fillText(cap.text, 540, WORDS_Y); c.shadowBlur = 12; c.fillText(cap.text, 540, WORDS_Y + 3); c.restore();
    c.fillStyle = '#fffaf0'; c.fillText(cap.text, 540, WORDS_Y);
  },
};
