// What the graphics card does with a thread of light. One thing is drawn, thousands of times: a short soft line, added to the
// others in linear light. The falloff along and across a line, and the glow of a lamp in the air, follow the Light Painting scene of
// code-animation-skill (MIT, (c) 2026 krisuuu2; see LICENSE-light.txt); the rest is ours.
export const LAMPS = 10, RINGS = 4;

/** the water: long swell, short chop, and rings where something fell in. The same in `nature.ts` (swell), so boats float on it. */
export const WATER = /* glsl */ `
uniform vec4 uRing[${RINGS}]; uniform float uSea;
float sea(vec2 p, float t){ float h = .34 * sin(p.x * .21 + p.y * .33 + t * .9) + .22 * sin(p.x * -.37 + p.y * .29 + t * 1.23 + 1.3) + .11 * sin(p.x * .83 + p.y * .61 + t * 1.9 + .4) + .06 * sin(p.x * -1.31 + p.y * 1.17 + t * 2.6 + 2.);
  h *= uSea; for (int i = 0; i < ${RINGS}; i++) { float age = t - uRing[i].z; if (age <= 0. || uRing[i].w <= 0.) continue; float d = distance(p, uRing[i].xy), x = d - age * 4.6; h += uRing[i].w * exp(-x * x * .1 - age * .55) * cos(x * 1.7) * smoothstep(0., .25, age) / (1. + d * .07); }
  return h; }
`;

export const THREAD_VS = /* glsl */ `precision highp float;
in vec4 iA, iB, iC; in vec3 iD; flat out vec3 vC; flat out vec2 vG; out vec2 vP;
uniform vec2 uRes; uniform float uPx, uT, uFocus, uLens, uLoose, uAll, uGlow, uDrawn, uWild, uSway, uWater, uLit, uFlow, uInk; uniform vec4 uLampP[${LAMPS}]; uniform vec3 uLampC[${LAMPS}], uTint;
${WATER}
vec3 moved(vec3 p, float run, float seed){
  p.x += uSway * run * run * (sin(uT * 1.25 + p.x * .6 + p.z * .8 + seed * 2.) + .5 * sin(uT * 2.3 + seed * 6.3)); p.z += uSway * run * run * .5 * sin(uT * 1.6 + p.x * .9 + seed * 5.);
  if (uWater > .5) p.y += sea(p.xz, uT);
  p = (modelMatrix * vec4(p, 1.)).xyz; float l = uLoose + uWild;
  // let go: every thread leaves on its own way, in long curves
  if (l > 0.) { vec3 to = vec3(sin(seed * 97.3 + run * 2.1), .35 + abs(sin(seed * 41.7 + run)), sin(seed * 63.1 - run * 1.7)); p += to * l * l * 2.6 + l * .35 * vec3(sin(p.y * 1.9 + seed * 9.), sin(p.x * 1.4 + seed * 7.), sin(p.y * 1.3 + seed * 5.)); }
  return (viewMatrix * vec4(p, 1.)).xyz; }
void main(){ float seed = iC.w; gl_Position = vec4(9., 9., 9., 1.); vP = vec2(0.); vG = vec2(1.); vC = vec3(0.);
  vec3 a = moved(iA.xyz, iB.w, seed), b = moved(iB.xyz, iD.x, seed); if (a.z > -.12 || b.z > -.12) return;
  float z = -.5 * (a.z + b.z), part = uDrawn * 1.35 - iB.w - .35 * seed; if (part <= 0.) return;
  vec3 c = iC.rgb * uTint; if (uLit >= 0.) { vec3 w = (modelMatrix * vec4(.5 * (iA.xyz + iB.xyz), 1.)).xyz, add = vec3(0.); vec2 v = normalize(w.xz - cameraPosition.xz + 1e-4);
    for (int i = 0; i < ${LAMPS}; i++) { vec3 d = uLampP[i].xyz - w; float k = 1. / (dot(d, d) + uLampP[i].w); if (uWater > .5) { vec2 q = normalize(uLampP[i].xz - cameraPosition.xz + 1e-4); k += .030 * exp(-pow(length(q - v) * 9., 2.)) * exp(-length(d.xz) * .045); } add += uLampC[i] * k; }
    float shade = max(c.r, max(c.g, c.b)); c = c * uLit + add * (.9 * shade + .1 * c); }
  // a face does not come apart: its features fade before anything moves
  c *= mix(1., exp(-(uLoose + uWild) * 18.), uInk);
  // light that is spread out is fainter
  c /= 1. + 7. * (uLoose + uWild);
  // light runs along the thread
  c *= iD.y * uGlow * uAll * (1. - uFlow + uFlow * (1. + sin(iB.w * 9. - uT * 2.4 + seed * 40.))); c += (c + vec3(.5, .3, .12) * iD.y) * 5. * exp(-part * 26.) * step(uDrawn, .995);
  vec4 A = projectionMatrix * vec4(a, 1.), B = projectionMatrix * vec4(b, 1.); vec2 pa = (A.xy / A.w * .5 + .5) * uRes, pb = (B.xy / B.w * .5 + .5) * uRes, d = pb - pa; float len = length(d); vec2 e = len > 1e-3 ? d / len : vec2(1., 0.), n = vec2(-e.y, e.x);
  // a line thinner than the film can see is not thinner, only fainter; so is one that is out of focus
  float w = .5 * iA.w * uPx / z, blur = uLens * uPx * abs(1. / z - 1. / uFocus), s = min(sqrt(max(w, uRes.x * .00052) * max(w, uRes.x * .00052) + blur * blur * .3), uRes.x * .06); c *= w / s; if (max(c.r, max(c.g, c.b)) < .0025) return;
  float m = s * 2.7; vec2 q = vec2(mix(-m, len + m, position.x), mix(-m, m, position.y)); vP = q; vG = vec2(s, max(len, .3)); vC = c;
  vec2 at = (pa + e * q.x + n * q.y) / uRes * 2. - 1.; gl_Position = vec4(at, mix(A.z / A.w, B.z / B.w, position.x), 1.); }`;

export const THREAD_FS = /* glsl */ `precision highp float; flat in vec3 vC; flat in vec2 vG; in vec2 vP; out vec4 o;
float erf(float x){ float t = 1. / (1. + .47047 * abs(x)), r = 1. - (.3480242 * t - .0958798 * t * t + .7478556 * t * t * t) * exp(-x * x); return x < 0. ? -r : r; }
void main(){ float s = vG.x * 1.41421, k = exp(-vP.y * vP.y / (s * s)) * .5 * (erf(vP.x / s) - erf((vP.x - vG.y) / s)); o = vec4(vC * k, 1.); }`;

/** the dark inside of a thing: it hides what is behind it, and dims the glow of the air */
export const MASK_VS = /* glsl */ `precision highp float; uniform float uT, uWater; ${WATER}
void main(){ vec3 p = position; if (uWater > .5) p.y += sea(p.xz, uT) - .06; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`;
export const MASK_FS = /* glsl */ `precision highp float; uniform float uDark, uLoose, uAll; out vec4 o; void main(){ if (uLoose > .05) discard; o = vec4(0., 0., 0., uDark * uAll * (1. - uLoose / .05)); }`;

/** the night itself: a glow on the horizon, a little haze, and the air round every lamp */
export const AIR = /* glsl */ `
uniform mat4 uInv, uWorld; uniform vec3 uEye, uLow, uHigh; uniform float uFloor, uT, uHaze, uAll; uniform vec4 uLampP[${LAMPS}]; uniform vec3 uLampC[${LAMPS}];
void main(){ vec4 q = uInv * vec4(vUv * 2. - 1., 1., 1.); vec3 rd = normalize((uWorld * vec4(normalize(q.xyz / q.w), 0.)).xyz), ro = uEye; float el = rd.y, tm = el < -.001 ? min((ro.y - uFloor) / -el, 300.) : 300.;
  vec3 c = uHigh * .35 + uLow * exp(-abs(el) * 8.) * smoothstep(-.10, .0, el) + uHigh * exp(-abs(el) * 2.2);
  vec2 np = vec2(atan(rd.x, -rd.z) * 5., el * 7.); float tx = .72 + .56 * n21(np * vec2(7., 1.2) + vec2(uT * .1, uT * .5)) * n21(np * vec2(2.6, .9) + vec2(3., uT * .25)) * 1.6;
  for (int i = 0; i < ${LAMPS}; i++) { vec3 p = ro - uLampP[i].xyz; float b = dot(rd, p), k = dot(p, p) + uLampP[i].w, h2 = max(k - b * b, 1e-3), s = 1. / sqrt(h2), I = s * (atan((tm + b) * s) - atan(b * s)); c += uLampC[i] * I * uHaze * tx * exp(-sqrt(h2) * .24); }
  gl_FragColor = vec4(c * uAll, 1.); }`;
