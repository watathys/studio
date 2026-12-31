// The camera with its shutter open. Every frame is the sum of several short looks at the night; then the light spreads a little, as
// it does in a real lens, and is developed on film.
import * as THREE from 'three';
import { Pass, target } from '../core/gl';
import type { LookBase } from '../core/look';
import { clamp01, remap, smoothstep } from '../core/util';
import type { FilmEngine, Word } from '../types';
import { captionsOf } from '../flat/engine';
import type { C2 } from '../flat/pen';
import { AIR, LAMPS, RINGS } from './glsl';
import { light, reseed, SHARED, type Hue, type V3 } from './weave';

export interface LightStyle extends LookBase { perCaption: number; letter(c: C2, words: { text: string; since: number; left: number; long: number }): void }
/** the lens looks from `from` at `at`. `focus`: metres to what is sharp (default: `at`). `lens`: how soft the rest is, 0 to 0.1. `wide`: degrees, 30 is usual */
export interface Eye { from: V3; at: V3; wide?: number; roll?: number; focus?: number; lens?: number }
export interface Air { /** the glow on the horizon and the colour of the dark */ low?: Hue; high?: Hue; lowBright?: number; highBright?: number; /** how much the air shows the light of the lamps, 0.004 clear to 0.03 fog */ haze?: number; /** the height of the ground or the water */ floor?: number; /** the height of the waves; 1 is a calm swell */ sea?: number }
/** What a place needs while it is lit. Lamps are what makes the dark things near them visible, and the air glow. */
export class Night extends THREE.Group {
  /** lamp n (0 to 9) for this frame: `soft` is how big it is, metres */
  lamp(n: number, at: V3, power: number, hue: Hue = 'gold', soft = 0.6): void { const c = light(hue); (SHARED.uLampP.value as THREE.Vector4[])[n].set(...at, soft * soft); (SHARED.uLampC.value as THREE.Vector3[])[n].set(c[0], c[1], c[2]).multiplyScalar(power); }
  /** a ring on the water, from (x, z), that began at time t0 of the film. n is 0 to 3 */
  ring(n: number, x: number, z: number, t0: number, high = 0.8): void { (SHARED.uRing.value as THREE.Vector4[])[n].set(x, z, t0, high); }
}
export interface Place<T> { build(night: Night): T; air: Air }
export interface Shot { id: string; a: number; b: number; place: Place<unknown>; live(o: never, t: number, s: number, k: number, night: Night): void; eye(t: number, s: number, k: number): Eye; enter?: Enter; long?: number }
/** how a picture takes over from the last one: its threads gather out of the old ones / both burn on one film / a cut */
export type Enter = 'gather' | 'burn' | 'cut';
export const place = <T>(air: Air, build: (night: Night) => T): Place<T> => ({ air, build });
/** a shot from a to b (seconds) in a place. `live` gets what the place's build gave back; s = seconds since a, k = 0 to 1 */
export const shot = <T>(p: Place<T>, o: { id: string; a: number; b: number; live(o: T, t: number, s: number, k: number, night: Night): void; eye(t: number, s: number, k: number): Eye; enter?: Enter; long?: number }): Shot => ({ ...o, place: p, live: o.live as Shot['live'] });
export interface LightFilm { style: LightStyle; shots: readonly Shot[]; words: readonly Word[] }

const LOOKS = 9, SHUTTER = 1 / 50, NEAR = 0.12, FAR = 900, LEVELS = 6, WORDS = { top: 1320, high: 220 };
const FIRST = 0.75; // how long a change of picture takes, seconds

export function playLight(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }, film: LightFilm): FilmEngine {
  const w = Math.round(o.width * o.scale), h = Math.round(o.height * o.scale), r = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(w, h, false); r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping;
  const v4 = (n: number) => Array.from({ length: n }, () => new THREE.Vector4()), v3 = (n: number) => Array.from({ length: n }, () => new THREE.Vector3());
  const init: Record<string, unknown> = { uRes: new THREE.Vector2(w, h), uPx: 1, uT: 0, uFocus: 5, uLens: 0, uLoose: 0, uAll: 1, uSea: 1, uLampP: v4(LAMPS), uLampC: v3(LAMPS), uRing: v4(RINGS) }; Object.entries(init).forEach(([k, value]) => { SHARED[k] = { value }; });
  const cam = new THREE.PerspectiveCamera(30, w / h, NEAR, FAR), aim = new THREE.Vector3();
  const one = target(w, h, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), sum = target(w, h, { type: THREE.FloatType });
  const down = Array.from({ length: LEVELS }, (_, i) => target(w >> (i + 1), h >> (i + 1))), up = Array.from({ length: LEVELS }, (_, i) => target(w >> (i + 1), h >> (i + 1)));
  const air = new Pass(AIR, { uInv: cam.projectionMatrixInverse, uWorld: cam.matrixWorld, uEye: cam.position, uLow: new THREE.Vector3(), uHigh: new THREE.Vector3(), uFloor: 0, uHaze: 0.01 }); (['uT', 'uAll', 'uLampP', 'uLampC'] as const).forEach((k) => { air.mat.uniforms[k] = SHARED[k]; });
  const add = new Pass('uniform sampler2D tOne; uniform float uK; void main(){ vec3 c = texture2D(tOne, vUv).rgb; if (!(c.r < 1e4 && c.g < 1e4 && c.b < 1e4)) c = vec3(0.); gl_FragColor = vec4(min(c, vec3(24.)) * uK, 1.); }', { tOne: one.texture, uK: 1 }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true });
  const small = new Pass('uniform sampler2D tA; uniform vec2 uPix; void main(){ vec3 s = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += texture2D(tA, vUv + vec2(float(x), float(y)) * uPix).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); gl_FragColor = vec4(s / 16., 1.); }', { uPix: new THREE.Vector2() });
  const wide = new Pass('uniform sampler2D tA, tB; uniform vec2 uPix; uniform float uMix; void main(){ vec3 s = vec3(0.); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += texture2D(tB, vUv + vec2(float(x), float(y)) * uPix).rgb * (x == 0 ? 2. : 1.) * (y == 0 ? 2. : 1.); gl_FragColor = vec4(texture2D(tA, vUv).rgb + s / 16. * uMix, 1.); }', { uPix: new THREE.Vector2(), uMix: 1 });
  const page = new OffscreenCanvas(w, Math.round(WORDS.high * (w / 1080))), pen = page.getContext('2d') as unknown as C2, ink = new THREE.CanvasTexture(page as unknown as HTMLCanvasElement); ink.colorSpace = THREE.NoColorSpace; ink.generateMipmaps = false; ink.minFilter = THREE.LinearFilter;
  const show = new Pass(`uniform sampler2D tSum, tGlow, tInk; uniform float uT; uniform vec2 uSize, uInk;
    vec3 aces(vec3 v){ const mat3 A = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777), B = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602); v = A * v; v = (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .432951) + .238081); return clamp(B * v, 0., 1.); }
    void main(){ vec3 c = texture2D(tSum, vUv).rgb + texture2D(tGlow, vUv).rgb * .06; vec2 v = vUv - .5; c *= 1. - .5 * smoothstep(.28, .8, length(v * vec2(.8, 1.)));
      // the words are light as well; the night gets darker round them so they can always be read
      vec2 q = vec2(vUv.x, (1. - vUv.y - uInk.x) / uInk.y); if (q.y > 0. && q.y < 1.) { vec4 l = texture2D(tInk, vec2(q.x, 1. - q.y)); c *= 1. - .8 * l.a; c += l.rgb * l.rgb * 1.7; }
      c = aces(c * 1.12); c = mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1. / 2.4)) - .055, step(.0031308, c)); c = mix(vec3(lum(c)), c, 1.14); c = (c - .5) * 1.03 + .5; c += (h21(vUv * uSize + fract(uT * 7.3) * 61.) - .5) * .022; gl_FragColor = vec4(clamp(c, 0., 1.), 1.); }`, { tSum: sum.texture, tGlow: up[0].texture, tInk: ink, uSize: new THREE.Vector2(w, h), uInk: new THREE.Vector2(WORDS.top / 1920, WORDS.high / 1920), uT: 0 });

  // places are built when they are first needed, and the oldest is forgotten
  const built = new Map<Place<unknown>, { scene: THREE.Scene; night: Night; o: unknown }>();
  const placeOf = (p: Place<unknown>) => {
    const have = built.get(p); if (have) { built.delete(p); built.set(p, have); return have; }
    reseed(11 + film.shots.findIndex((x) => x.place === p) * 101); const scene = new THREE.Scene(), night = new Night(); scene.add(night); const made = { scene, night, o: p.build(night) }; built.set(p, made);
    if (built.size > 3) { const [old, gone] = built.entries().next().value!; gone.scene.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); built.delete(old); }
    return made;
  };
  const captions = captionsOf(film.words, film.style.perCaption).map((c) => ({ ...c, text: c.words.map((x) => x.w + x.p).join(' ') }));

  /** one short look at shot i, `k` of its light, its threads `free` of their form */
  const look = (i: number, t: number, k: number, free: number, jx: number, jy: number, share: number): void => {
    const x = film.shots[i], { scene, night, o: made } = placeOf(x.place), s = t - x.a, at = clamp01(s / (x.b - x.a)), a = x.place.air;
    (SHARED.uLampC.value as THREE.Vector3[]).forEach((c) => c.set(0, 0, 0)); (SHARED.uRing.value as THREE.Vector4[]).forEach((c) => c.set(0, 0, 0, 0));
    SHARED.uSea.value = a.sea ?? 1; x.live(made as never, t, s, at, night); const e = x.eye(t, s, at);
    cam.fov = e.wide ?? 30; cam.position.set(...e.from); cam.up.set(Math.sin(e.roll ?? 0), Math.cos(e.roll ?? 0), 0); cam.lookAt(aim.set(...e.at)); cam.setViewOffset(w, h, jx, jy, w, h); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    SHARED.uT.value = t; SHARED.uAll.value = k; SHARED.uLoose.value = free; SHARED.uPx.value = h / 2 / Math.tan((cam.fov * Math.PI) / 360); SHARED.uFocus.value = e.focus ?? cam.position.distanceTo(aim); SHARED.uLens.value = e.lens ?? 0.012;
    const low = light(a.low ?? 'teal'), high = light(a.high ?? 'deep'), lb = a.lowBright ?? 0.05, hb = a.highBright ?? 0.03; (air.mat.uniforms.uLow.value as THREE.Vector3).set(low[0] * lb, low[1] * lb, low[2] * lb); (air.mat.uniforms.uHigh.value as THREE.Vector3).set(high[0] * hb, high[1] * hb, high[2] * hb); air.set({ uFloor: a.floor ?? 0, uHaze: a.haze ?? 0.01 });
    r.setRenderTarget(one); r.setClearColor(0, 1); r.clear(); air.run(r, one); r.setRenderTarget(one); r.render(scene, cam); add.set({ uK: share }).run(r, sum);
  };
  const letters = (t: number): void => {
    pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, page.width, page.height); const n = captions.findIndex((c, j) => t >= c.s - 0.1 && t < Math.min(c.e + 0.5, (captions[j + 1]?.s ?? 1e9) - 0.1)); if (n < 0) { ink.needsUpdate = true; return; }
    const c = captions[n], end = Math.min(c.e + 0.5, (captions[n + 1]?.s ?? 1e9) - 0.1); pen.scale(w / 1080, w / 1080); pen.translate(0, -WORDS.top); film.style.letter(pen, { text: c.text, since: t - c.s + 0.1, left: end - t, long: c.e - c.s }); ink.needsUpdate = true;
  };
  return {
    frame(t) {
      let i = 0; film.shots.forEach((x, n) => { if (t >= x.a) i = n; }); const x = film.shots[i], how = i ? x.enter ?? 'gather' : 'cut', change = how === 'cut' ? 1 : remap(t, x.a, x.a + (x.long ?? FIRST)), free = how === 'gather' ? 1 : 0;
      r.setRenderTarget(sum); r.setClearColor(0, 0); r.clear();
      for (let n = 0; n < LOOKS; n++) {
        const at = t + (((n * 0.618) % 1) - 0.5) * SHUTTER, jx = ((n * 0.7549) % 1) - 0.5, jy = ((n * 0.5698) % 1) - 0.5;
        if (change < 1) { look(i - 1, at, 1 - smoothstep(0.1, 0.85, change), free * 1.1 * change ** 1.5, jx, jy, 1 / LOOKS); look(i, at, smoothstep(0.1, 0.9, change), free * 0.9 * (1 - change) ** 1.7, jx, jy, 1 / LOOKS); } else look(i, at, 1, 0, jx, jy, 1 / LOOKS);
      }
      let from: THREE.Texture = sum.texture, [fw, fh] = [w, h]; down.forEach((d) => { small.set({ tA: from, uPix: new THREE.Vector2(1 / fw, 1 / fh) }).run(r, d); from = d.texture; [fw, fh] = [d.width, d.height]; });
      from = down[LEVELS - 1].texture; for (let n = LEVELS - 2; n >= 0; n--) { wide.set({ tA: down[n].texture, tB: from, uPix: new THREE.Vector2(1 / down[n + 1].width, 1 / down[n + 1].height), uMix: 0.92 }).run(r, up[n]); from = up[n].texture; }
      letters(t); show.set({ uT: t }).run(r, null);
    },
    dispose() { r.dispose(); },
  };
}
