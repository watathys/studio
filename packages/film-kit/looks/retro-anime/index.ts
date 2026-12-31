// Retro anime: a hand-painted cel film from the eighties. Tall people with huge shining eyes, a painted city at sunset, speed
// lines, split screens, light that blooms on worn film.
import type { FlatStyle } from '../flat/engine';
import { easeOutBack, hash1, remap } from '../core/util';
import { at, down } from '../flat/pen';
export * from './cel';
export * from './head';
export * from './people';
export * from './city';
export * from './speed';

/** bg: painted scenery; cel: people and things with an ink line; glow: light that blooms (sun, windows, eyes, sparks) */
export type Plate = 'bg' | 'cel' | 'glow';

const PAINT = /* glsl */ `
vec3 soft(sampler2D t, vec2 uv, float lod){ vec3 s = vec3(0.); vec2 r = exp2(lod) / uSize * .8; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) s += textureLod(t, uv + vec2(float(i), float(j)) * r, lod).rgb * (i == 0 ? 2. : 1.) * (j == 0 ? 2. : 1.); return s / 16.; }
void main(){ float l = log2(uUnit), beat = floor(uTime * 12.); vec2 weave = off(vec2(h11(beat) - .5, h11(beat + 9.) - .5) * 1.8), uv = vUv + weave, p = px(uv);
  // the scenery is poster paint: the brush pulls the edges about
  vec2 pull = vec2(fbm(p / 26.) - .5, fbm(p / 26. + 40.) - .5) * 15. + vec2(n21(p / 5.) - .5, n21(p / 5. + 8.) - .5) * 3.; vec3 bg = texture2D(tP0, uv + off(pull)).rgb;
  bg *= 1. + (fbm(vec2(p.x / 90., p.y / 13.)) - .5) * .12 + (n21(p / 2.6) - .5) * .05;
  float bleed = 1.7; vec4 c0 = textureLod(tP1, uv, max(0., .3 + l)); float r = textureLod(tP1, uv + off(vec2(bleed, 0.)), max(0., .5 + l)).r, b = textureLod(tP1, uv - off(vec2(bleed, 0.)), max(0., .5 + l)).b;
  // a cel lies a little above the scenery, so it throws a thin shadow
  float sh = textureLod(tP1, uv + off(vec2(-7., -9.)), max(0., 2.2 + l)).a; bg *= 1. - .2 * sh * (1. - c0.a);
  vec3 cel = vec3(mix(c0.r, r, .7), c0.g, mix(c0.b, b, .7)), c = bg * (1. - c0.a) + cel;
  vec3 g = texture2D(tP2, uv).rgb, bloom = soft(tP2, uv, 3. + l) * .7 + soft(tP2, uv, 5. + l) * .8 + soft(tP2, uv, 7. + l) * .7;
  c = 1. - (1. - clamp(c, 0., 1.)) * (1. - clamp(g * .95 + bloom * .85, 0., 1.));
  // the print: milky purple blacks, warm lights
  c = pow(c, vec3(.96, 1.02, 1.0)); c = mix(vec3(.085, .05, .12), vec3(1., .975, .92), c); float y = lum(c); c = mix(vec3(y), c, 1.12);
  c += (h21(p + beat * 31.) - .5) * .075 + (n21(p / 2.4 + beat * 17.) - .5) * .06;
  vec2 dust = floor(p / 90.) + beat * 3.; if (h21(dust) > .9965) c += .5 * smoothstep(5., 2., length(fract(p / 90.) * 90. - 45. + (h21(dust + 4.) - .5) * 60.)); float hair = h11(beat * 7.); if (hair > .9) c += .1 * smoothstep(1.6, .4, abs(p.x - 1080. * fract(hair * 97.) - 6. * sin(p.y / 300.)));
  vec2 v = vUv - .5; c *= 1. - dot(v, v) * .42; gl_FragColor = vec4(clamp(c, 0., 1.), 1.); }`;

export const LOOK: FlatStyle<Plate> = {
  slug: 'retro-anime', hold: 1, plates: ['bg', 'cel', 'glow'], paint: PAINT, perCaption: 3, captions: false,
  fonts: [['Kaushan', 'KaushanScript-Regular.ttf', '400']],
  // 0: slashed in two along a line of light. 1: white flash that burns away
  change: /* glsl */ `vec3 change(vec2 uv, float k){ vec2 p = px(uv); if (uHow > .5) { float w = sin(3.1416 * clamp(k, 0., 1.)); vec3 c = k < .4 ? A(uv) : B(uv); return c + vec3(1., .93, .82) * pow(w, 1.4) * .8; }
    vec2 n = normalize(vec2(-.36, 1.)), t = vec2(n.y, -n.x); float d = dot(p - vec2(540., 960.), n), along = dot(p - vec2(540., 960.), t), cut = clamp(k / .28, 0., 1.), e = pow(clamp((k - .28) / .72, 0., 1.), 2.2), gap = e * 1500., s = sign(d);
    vec3 c = abs(d) < gap ? B(uv) : A(uv + off(-s * n * gap + s * t * gap * .25)); float front = smoothstep(mix(-1300., 1300., cut) + 60., mix(-1300., 1300., cut) - 260., along); float edge = abs(abs(d) - gap);
    return c + vec3(1., .86, .7) * front * (1. - e * .7) * (smoothstep(10., 0., edge) * 1.3 + .55 * exp(-edge / 46.)); }`,
  // the title of the tape: brush letters with a sunset in them
  letter(c, cap) {
    const text = cap.text, k = easeOutBack(remap(cap.since, 0, 0.16), 2); c.font = '400 128px Kaushan'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    const w = c.measureText(text).width, s = Math.min(1, 940 / w);
    at(c, 540, 1410, { rot: -0.05, s: s * (0.7 + 0.3 * k) }, () => {
      c.globalAlpha = Math.min(1, k * 2); c.save(); c.shadowColor = '#ff2f7d'; c.shadowBlur = 40 * c.getTransform().a; c.strokeStyle = '#2a0f3d'; c.lineWidth = 34; c.strokeText(text, 6, 9); c.restore();
      c.strokeStyle = '#2a0f3d'; c.lineWidth = 30; c.strokeText(text, 6, 9); c.strokeStyle = '#ffffff'; c.lineWidth = 13; c.strokeText(text, 0, 0); c.fillStyle = down(c, -52, 52, [0, '#ffe45c'], [0.47, '#ff8a3c'], [0.52, '#e0257a'], [1, '#7b2ff0']); c.fillText(text, 0, 0);
    });
    void hash1;
  },
};
