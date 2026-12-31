// The card shader: plain Lambert light on paper that is printed, cut with a cream edge, coloured by the season, and
// snowed on. The season spreads over the world as ragged patches, so every material asks the same function where it is.
import * as THREE from "three";
import { SEASONS, type Season, type SeasonId } from "./seasons";
import { prints } from "./print";

const PALETTE = (s: Season): THREE.Color[] => ["#ffffff", ...s.leaf, s.fir, s.sheet, s.soil, s.strip, s.track, s.path].map((c) => new THREE.Color(c));
const RAMP = (s: Season): THREE.Color[] => [...s.blade, s.fern].map((c) => new THREE.Color(c));
const AMOUNT = (s: Season): THREE.Vector4 => new THREE.Vector4(s.grass, s.flowers, s.litter, s.leaves);

/** Shared by every material of one film: what the season was, what it is becoming, and how far it has spread. */
export class Weather {
  was: SeasonId = "summer"; is: SeasonId = "summer";
  readonly u = {
    uPrints: { value: prints() as THREE.Texture }, uTime: { value: 0 },
    uSpread: { value: 1 }, uMiddle: { value: new THREE.Vector2() },
    uPalA: { value: PALETTE(SEASONS.summer) }, uPalB: { value: PALETTE(SEASONS.summer) }, uRampA: { value: RAMP(SEASONS.summer) }, uRampB: { value: RAMP(SEASONS.summer) },
    uGroundA: { value: [new THREE.Color(), new THREE.Color()] }, uGroundB: { value: [new THREE.Color(), new THREE.Color()] },
    uAmtA: { value: AMOUNT(SEASONS.summer) }, uAmtB: { value: AMOUNT(SEASONS.summer) }, uSnow: { value: new THREE.Vector2() }, uLamp: { value: 0 },
  };
  set(was: SeasonId, is: SeasonId, spread: number, mid: readonly [number, number], time: number): void {
    const [a, b] = [SEASONS[was], SEASONS[is]];
    this.was = was; this.is = is;
    const u = this.u;
    u.uPalA.value = PALETTE(a); u.uPalB.value = PALETTE(b); u.uRampA.value = RAMP(a); u.uRampB.value = RAMP(b);
    u.uGroundA.value = [new THREE.Color(a.ground), new THREE.Color(a.ground2)]; u.uGroundB.value = [new THREE.Color(b.ground), new THREE.Color(b.ground2)];
    u.uAmtA.value = AMOUNT(a); u.uAmtB.value = AMOUNT(b); u.uSnow.value.set(a.snow, b.snow);
    u.uSpread.value = spread; u.uMiddle.value.set(mid[0], mid[1]); u.uTime.value = time; u.uLamp.value = a.lamps + (b.lamps - a.lamps) * spread;
  }
  /** How far the season has come at a spot, for things that are moved rather than shaded. */
  at(x: number, z: number): number {
    const near = (z - this.u.uMiddle.value.y + 13) / 21;
    const th = 0.6 * Math.min(1, Math.max(0, near)) + 0.18 + 0.04 * Math.sin(x * 3.1 + z * 1.7);
    return THREE.MathUtils.smoothstep(this.u.uSpread.value * 1.1 - 0.05, th - 0.09, th + 0.13);
  }
}

export const WEATHER_GLSL = /* glsl */ `
uniform float uSpread, uTime, uLamp; uniform vec2 uMiddle, uSnow; uniform vec4 uAmtA, uAmtB;
float h21(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float turned(vec2 w){
  float near = clamp((w.y - uMiddle.y + 13.) / 21., 0., 1.);
  float th = .6 * near + .26 * vn(w * 1.1) + .1 * vn(w * 3.7);
  return smoothstep(th - .045, th + .045, uSpread * 1.1 - .05);
}
float snowAt(vec2 w, float m){
  float cover = mix(uSnow.x, uSnow.y, smoothstep(.15, 1., m));
  float n = .62 * vn(w * .8 + 7.) + .28 * vn(w * 2.4) + .1 * vn(w * 9.);
  return smoothstep(n * .86 + .05, n * .86 + .13, cover);
}
`;

const VERTEX_HEAD = /* glsl */ `
attribute vec4 aFace; attribute vec3 aInfo; varying vec4 vFace; varying vec3 vInfo; varying vec3 vWorld; flat varying vec2 vAnchor;
`;
const FRAGMENT_HEAD = /* glsl */ `
uniform sampler2D uPrints; uniform vec3 uPalA[10]; uniform vec3 uPalB[10]; uniform vec3 uGroundA[2]; uniform vec3 uGroundB[2];
varying vec4 vFace; varying vec3 vInfo; varying vec3 vWorld; flat varying vec2 vAnchor;
${WEATHER_GLSL}
const vec3 SNOW = vec3(.86, .875, .93);
`;
/** Colours the card; sets `glow` for lit windows. */
const FRAGMENT_PAINT = /* glsl */ `
float glow = 0.;
{
  int print = int(vInfo.x + .5), tint = int(vInfo.z + .5);
  bool lies = tint >= 5;
  vec2 w = vWorld.xz;
  float m = turned(lies ? w : vAnchor);
  if (tint > 0) diffuseColor.rgb *= mix(uPalA[tint], uPalB[tint], m);
  vec2 uv = vFace.xy;
  float ink = .5;
  if (print == 0) ink = texture2D(uPrints, uv / 1.3).r;
  else if (print == 1) ink = texture2D(uPrints, uv / .8).g;
  else if (print == 2) ink = texture2D(uPrints, uv / .72).b;
  else if (print == 3) ink = texture2D(uPrints, uv / 1.05).a;
  else if (print == 4) {
    float wob = .09 * vn(vec2(uv.x * 2., uv.y * .7)) + .016 * vn(uv * 5.);
    float groove = sin((uv.x + wob) * 104.);
    ink = .5 + (.09 + .22 * vn(vec2(uv.x * 9., uv.y * 1.6))) * groove + .16 * (vn(vec2(uv.x * 22., uv.y * .8)) - .5) + .5 * (texture2D(uPrints, uv / 1.6).r - .5);
  }
  else if (print == 5) { glow = mix(.12, 1., uLamp); ink = texture2D(uPrints, uv / 1.3).r; }
  else if (print == 6) ink = .12 + .8 * texture2D(uPrints, uv / .55).g + .25 * (vn(uv * 16.) - .5);
  else if (print == 8) ink = .5 + .75 * (vn(uv * 15.) - .5) + .6 * (vn(uv * 34.) - .5) + .5 * (texture2D(uPrints, uv / .6).g - .5);
  diffuseColor.rgb *= max(.12, 1. + (ink - .5) * (print == 1 || print == 6 ? 2.3 : print == 3 ? 2. : print == 2 ? 2. : 1.9));
  if (lies) { // flecks and crumbs on everything that lies on the ground
    vec2 q = w * 9.; vec2 c = floor(q); vec2 f = fract(q) - .5; float r = h21(c);
    float a = r * 6.28; f = mat2(cos(a), -sin(a), sin(a), cos(a)) * (f + .3 * vec2(h21(c + 3.) - .5, h21(c + 9.) - .5));
    float fleck = (1. - smoothstep(.0, .05, length(f * vec2(.36, 1.3)) - .1)) * step(.5, h21(c + 5.));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.28, .22, .14), fleck * (tint == 9 ? .85 : .5));
    diffuseColor.rgb *= .86 + .3 * vn(w * .55);
  }
  if (vFace.z > 0.) { // the cut edge, and a pencil line inside it
    float e = min(min(vFace.x, vFace.z - vFace.x), min(vFace.y, vFace.w - vFace.y));
    float thin = clamp(min(vFace.z, vFace.w) * .14, .003, .0105);
    float pencil = smoothstep(thin * 3.2, thin * 1.7, e) * .42;
    diffuseColor.rgb *= 1. - pencil;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .6, .42), (1. - smoothstep(thin * .8, thin * 1.15, e)) * .62);
  }
  float cover = mix(uSnow.x, uSnow.y, smoothstep(.15, 1., m));
  if (lies) diffuseColor.rgb = mix(diffuseColor.rgb, SNOW * (.94 + .1 * vn(w * 3.)), snowAt(w, turned(w)));
  else if (vInfo.y > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, SNOW, smoothstep(.85, .875, vInfo.y + .2 * (vn(vFace.xy * 9.) - .5)) * smoothstep(.3, .8, cover));
}
`;

const WORLD_VERTEX = /* glsl */ `
vFace = aFace; vInfo = aInfo;
vWorld = (modelMatrix * vec4(transformed, 1.)).xyz;
vAnchor = (modelMatrix * vec4(0., 0., 0., 1.)).xz;
`;

const patch = (m: THREE.MeshLambertMaterial, w: Weather, key: string, vertexHead: string, vertexBody: string, fragmentHead: string, paint: string): THREE.MeshLambertMaterial => {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, w.u, m.userData.uniforms ?? {});
    s.vertexShader = vertexHead + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>\n${vertexBody}`);
    s.fragmentShader = fragmentHead + s.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>\n${paint}`)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * glow * vec3(1.5, 1.25, .8);");
    if (m.userData.upright) s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", "float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;");
  };
  m.customProgramCacheKey = () => key;
  return m;
};

/** For everything built with the Kit. */
export const cardMaterial = (w: Weather): THREE.MeshLambertMaterial =>
  patch(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), w, "paper-card", VERTEX_HEAD, WORLD_VERTEX, FRAGMENT_HEAD, FRAGMENT_PAINT);

/** A card with a drawing on it: a face, a board, a map. */
export const printedMaterial = (w: Weather, map: THREE.Texture, o: { glow?: number; clear?: boolean } = {}): THREE.MeshLambertMaterial => {
  const m = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, ...(o.clear ? { alphaTest: 0.5 } : {}) });
  return patch(m, w, `paper-printed-${o.glow ?? 0}-${!!o.clear}`, "", "", WEATHER_GLSL, `float glow = ${(o.glow ?? 0).toFixed(2)} * mix(.25, 1., uLamp);`);
};

/** The open ground: pulp in two greens or two browns, mottled, with crumbs; or snow. */
export const groundMaterial = (w: Weather): THREE.MeshLambertMaterial =>
  patch(new THREE.MeshLambertMaterial({ color: "#ffffff" }), w, "paper-ground", "varying vec3 vWorld;\n", "vWorld = (modelMatrix * vec4(transformed, 1.)).xyz;",
    `uniform sampler2D uPrints; uniform vec3 uGroundA[2]; uniform vec3 uGroundB[2]; varying vec3 vWorld;\n${WEATHER_GLSL}`, /* glsl */ `
float glow = 0.;
{
  vec2 w = vWorld.xz; float m = turned(w);
  float big = smoothstep(.3, .7, vn(w * .42) * .65 + vn(w * 1.5) * .35);
  diffuseColor.rgb = mix(mix(uGroundA[0], uGroundA[1], big), mix(uGroundB[0], uGroundB[1], big), m);
  diffuseColor.rgb *= 1. + (texture2D(uPrints, w / 1.1).r - .5) * 2. + (texture2D(uPrints, w / .7).g - .5) * 1.1 + (texture2D(uPrints, w / 5.3).r - .5) * .7;
  vec2 q = w * 8.; vec2 c = floor(q); vec2 f = fract(q) - .5; float a = h21(c) * 6.28;
  f = mat2(cos(a), -sin(a), sin(a), cos(a)) * f;
  float fleck = (1. - smoothstep(.0, .05, length(f * vec2(.4, 1.7)) - .1)) * step(.7, h21(c + 5.));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.35, .3, .2), fleck * .6);
  float s = snowAt(w, m);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .875, .93) * (.95 + .08 * vn(w * 2.2)), s);
}
`);
export { patch as patchMaterial };
