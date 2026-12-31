// Impasto: every frame is painted again, back to front and large to small, with a palette knife and then brushes. Each
// stroke puts down colour and a thickness of paint; at the end one light rakes across the thickness.
// The knife's and the bristles' marks, and the raking light, are ported from Lemo-Opuscar's impasto demo engine
// (impasto.js), MIT, (c) 2026 SecondFirst Pty Ltd, trading as LemoLab (licence: LICENSE beside this file). Where the strokes go is ours.
import * as THREE from 'three';
import { CALM } from '../engine/plates';
import { LIB, Pass, target, type Frame, type Painter } from '../engine/style';

/** Paint is laid at this many times the frame's size, so a ridge is finer than a pixel. */
const FINER = 1.5;
/** Half a stroke's width in frame pixels at 1080 wide; how finely each is spread; how much must be going on under it; above
 * which chance (0..1) one goes down in a calm place all the same. Small ones never do: they make stucco of a wall. */
const PASSES = [
  { r: 54, every: 0.42, busy: 0, knife: 1, thick: 0.9, stray: 2 },
  { r: 30, every: 0.62, busy: 0.002, knife: 1, thick: 1.1, stray: 0.6 },
  { r: 16, every: 0.7, busy: 0.0035, knife: 0.7, thick: 1, stray: 0.93 },
  { r: 7.5, every: 0.72, busy: 0.0028, knife: 0.15, thick: 0.6, stray: 2 },
  { r: 3.4, every: 0.75, busy: 0.0032, knife: 0, thick: 0.3, stray: 2 },
] as const;

const PICTURE = /* glsl */ `uniform sampler2D tPic;
void main(){ vec3 c = texture2D(tPic, vUv).rgb;
  // an oil palette: shade leans to violet and blue, light to ochre, and colours are stronger than in life
  float l = lum(c); c = mix(vec3(l), c, 1.22);
  c = mix(c, c * vec3(.86, .84, 1.16) + vec3(.012, .004, .035), 1. - smoothstep(.08, .5, l));
  c = mix(c, c * vec3(1.05, 1.0, .9), smoothstep(.45, .95, l));
  c = clamp(c, 0., 1.); gl_FragColor = vec4(c, dot(c, vec3(.4, .1, .5)) * dot(c, vec3(.4, .1, .5))); }`;

/** Which way things run: the gradient, squared so that opposite sides of a line agree. */
const RUN = /* glsl */ `uniform sampler2D tPic; uniform vec2 uPx;
float L(vec2 o){ return lum(texture2D(tPic, vUv + o * uPx, 1.).rgb); }
void main(){ float gx = L(vec2(1.,-1.)) + 2.*L(vec2(1.,0.)) + L(vec2(1.,1.)) - L(vec2(-1.,-1.)) - 2.*L(vec2(-1.,0.)) - L(vec2(-1.,1.));
  float gy = L(vec2(-1.,1.)) + 2.*L(vec2(0.,1.)) + L(vec2(1.,1.)) - L(vec2(-1.,-1.)) - 2.*L(vec2(0.,-1.)) - L(vec2(1.,-1.));
  gl_FragColor = vec4(gx*gx, gy*gy, gx*gy, 1.); }`;

const STROKE_VERT = /* glsl */ `precision highp float; precision highp int;
#define LIFE 12.
in vec3 position;
uniform sampler2D tPic, tRun, tDepth; uniform vec2 uSize, uDrift; uniform ivec2 uCells; uniform float uStray, uR, uStep, uBusy, uSeed, uKnife, uLevel, uDraw;
out vec2 vUV; out vec2 vPx; flat out vec3 vA; flat out vec3 vB; flat out vec4 vP; flat out vec2 vAt;
${LIB}
void main(){
  // which stroke this is, and where it is now: strokes move on with the picture, and new ones come in at the edge. They go
  // down in 64 rounds, each round every 8th one across and up, so who lies over whom belongs to the strokes and never changes
  int per = (uCells.x / 8) * (uCells.y / 8), round = (gl_InstanceID / per) * 27 % 64, i = gl_InstanceID % per;
  vec2 gone = floor(uDrift / uStep), own = vec2(float(round % 8), float(round / 8));
  vec2 spot = vec2(float(i % (uCells.x / 8)), float(i / (uCells.x / 8))) * 8. + mod(own + gone, 8.), cell = spot - gone;
  // every stroke is laid again now and then, each at its own moment: the canvas lives, and never jumps
  float life = floor(uDraw / LIFE + h21(cell * .73 + uSeed)), g = uSeed + mod(life, 61.) * .37;
  float s = h21(cell * 1.37 + g), s2 = h21(cell * 2.11 + g + 7.), s3 = h21(cell * 3.77 + g + 19.);
  vec2 at = (spot - .5 + (vec2(s, s2) - .5) * .95) * uStep + uDrift - gone * uStep, uv = at / uSize;
  vec4 m = textureLod(tPic, uv, max(0., uLevel - .6));
  vec4 wide = textureLod(tPic, uv, uLevel + 1.2);
  float busy = wide.a - pow(dot(wide.rgb, vec3(.4, .1, .5)), 2.);
  if (busy < uBusy * (.6 + s3 * .9) && !(s3 > uStray)) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 run = textureLod(tRun, uv, uLevel).xyz;
  float a = .5 * atan(2. * run.z + 1e-7, run.x - run.y + 1e-7) + 1.5708;
  float sure = sqrt((run.x - run.y) * (run.x - run.y) + 4. * run.z * run.z);
  float free = (n21((at - uDrift) / 210. + uSeed * .13) - .5) * 3.6 + .5; // where nothing runs, the hand does as it likes
  vec2 dir = vec2(cos(2. * a), sin(2. * a)) * sure * 14. + vec2(cos(2. * free), sin(2. * free)) * .12;
  float ang = .5 * atan(dir.y, dir.x) + (s2 - .5) * .5;
  float len = uR * (2.8 + s * 2.6), wid = uR * (1.15 + s3 * .75);
  vec2 d = vec2(cos(ang), sin(ang)), nn = vec2(-d.y, d.x);
  vec2 q = at + d * position.x * (len + wid) + nn * position.y * wid * 1.3;
  gl_Position = vec4(q / uSize * 2. - 1., 0., 1.);
  vUV = vec2(position.x * (len + wid) / len + .5, position.y * 2. * 1.3); vPx = vec2(len, wid);
  vec3 c = m.rgb, next = textureLod(tPic, uv + d * wid * .9 / uSize, uLevel).rgb;
  float up = (h21(cell + 5.) - .5);
  c *= 1. + up * .13; c += (vec3(s, s2, s3) - .5) * .035;
  vA = clamp(c, 0., 1.); vB = clamp(mix(c, next, .5) * (1. + (s2 - .5) * .22) + vec3(.018, .008, -.012) * (s - .4) * 2., 0., 1.);
  vP = vec4(s * 91., s3 < uKnife ? 0. : 1., lin(textureLod(tDepth, uv, 0.).x), uR); vAt = uv;
}`;

const STROKE_FRAG = /* glsl */ `precision highp float; precision highp int;
in vec2 vUV; in vec2 vPx; flat in vec3 vA; flat in vec3 vB; flat in vec4 vP; flat in vec2 vAt;
uniform sampler2D tPic, tDepth; uniform vec2 uSize; uniform float uFiner, uThick, uTol, uLevel;
layout(location = 0) out vec4 oC; layout(location = 1) out vec4 oH;
${LIB}
float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h11(i), h11(i + 1.), f); }
void main(){
  float u = vUV.x, v = vUV.y, seed = vP.x, L = vPx.x * uFiner, W = vPx.y * uFiner, av = abs(v), cov, h, two;
  // paint stops where another thing begins
  vec2 here = gl_FragCoord.xy / (uSize * uFiner);
  float z = lin(textureLod(tDepth, here, 0.).x);
  if (uTol < 2. && abs(z - vP.z) / min(z, vP.z) > .07) discard;
  vec3 want = textureLod(tPic, here, max(0., uLevel - 1.6)).rgb;
  if (uTol < 2. && distance(want, vA) > uTol) discard;
  if (vP.y < .5) { // the knife: flat and sharp-edged; the paint runs out towards the end
    float ew = (n1(u * L / 16. + seed * 17.) - .5) * .16 + (n1(u * L / 5. + seed * 3.) - .5) * .05;
    float side = (1. + ew - av) * W * .5, st = (u - n1(v * 2.3 + seed * 5.) * .05) * L, load = .82 + h11(seed * 9.1) * .5;
    float streak = n21(vec2(v * W / 9. + seed * 31., u * L / 110.)) * .7 + n21(vec2(v * W / 4. + seed * 3., u * L / 60.)) * .3;
    float fine = n21(vec2(v * W / 2.2 + seed * 7., u * L / 30.)), runout = smoothstep(load - .35, load + .12, u), en = (1. - u) * L + (streak - .5) * W * .5;
    cov = clamp(side / 1.2 + .5, 0., 1.) * clamp(st / 1.2 + .5, 0., 1.) * clamp(en / 1.2 + .5, 0., 1.) * step(runout * .95, streak * .7 + fine * .35);
    two = smoothstep(.25, .85, streak * .75 + u * .4) * .9;
    float ridge = smoothstep(.7, .97, v * sign(h11(seed * 3.3) - .5)) * (1. - smoothstep(.97, 1.08, av)) * .3;
    float lip = smoothstep(load - .25, load, u) * (1. - smoothstep(load, load + .1, u)) * .35, pile = smoothstep(0., .02, u) * (1. - smoothstep(.02, .09, u)) * .22;
    h = .5 + ridge * 1.5 + lip * 1.3 + pile * 1.4 + (streak - .5) * .3 + (fine - .5) * .015 - u * .12;
  } else { // the brush
    float along = (u - .5) * L, hw = W * .5, x = max(abs(along) - max(L * .5 - hw, 0.), 0.), dist = length(vec2(x, av * W * .5));
    float br = n21(vec2(v * W / 2.4 + seed * 13., u * L / 90.)), br2 = n21(vec2(v * W / 1.1 + seed * 5., u * L / 30.));
    cov = clamp((hw * (.92 + (br - .5) * .18) - dist) / 1.2 + .5, 0., 1.) * step(smoothstep(.6, 1.05, u) * (.6 + h11(seed) * .5), br * .8 + br2 * .3);
    two = smoothstep(.3, .8, br) * .7;
    h = .45 + (br - .5) * .4 + (br2 - .5) * .08 + (1. - smoothstep(0., .12, u)) * .25;
  }
  if (cov < .01) discard;
  oC = vec4(mix(vA, vB, two), cov); oH = vec4(h * uThick, 0., 0., cov);
}`;

const LIGHT = /* glsl */ `uniform sampler2D tC, tH; uniform vec2 uPx;
float H(vec2 o){ return texture2D(tH, vUv + o * uPx).r; }
void main(){
  float l1 = H(vec2(-1.,0.)), r1 = H(vec2(1.,0.)), d1 = H(vec2(0.,-1.)), u1 = H(vec2(0.,1.)), l3 = H(vec2(-3.,0.)), r3 = H(vec2(3.,0.)), d3 = H(vec2(0.,-3.)), u3 = H(vec2(0.,3.));
  vec2 g = vec2(r1 - l1, u1 - d1) * .34 + vec2(r3 - l3, u3 - d3) * .3;
  vec3 N = normalize(vec3(-g * 1.35, 1.)), L = normalize(vec3(-.55, .62, .62));
  float ao = clamp(1. - ((l3 + r3 + u3 + d3) * .25 - H(vec2(0.))) * .9, .62, 1.08), dif = max(dot(N, L), 0.);
  float sp = pow(max(reflect(-L, N).z, 0.), 26.) * .3;
  vec3 c = texture2D(tC, vUv).rgb * (.5 + .82 * dif) * ao + sp * vec3(1., .95, .85);
  c = (c - .5) * 1.06 + .5; vec2 q = (vUv - .5) * vec2(.75, 1.);
  gl_FragColor = vec4(clamp(c * (1. - .2 * smoothstep(.35, .8, length(q))), 0., 1.), 1.);
}`;

export function impasto(r: THREE.WebGLRenderer, W: number, H: number): Painter {
  const unit = W / 1080;
  const mips = { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter } as const;
  const pic = target(W, H, mips), run = target(W / 2, H / 2, mips);
  const paint = new THREE.WebGLRenderTarget(Math.round(W * FINER), Math.round(H * FINER), { count: 2, type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const calm = new Pass(CALM, { uPx: new THREE.Vector2(1 / W, 1 / H), uR: 4 * unit }), still = target(W, H), picture = new Pass(PICTURE), runs = new Pass(RUN, { uPx: new THREE.Vector2(2 / W, 2 / H) });
  const light = new Pass(LIGHT, { uPx: new THREE.Vector2(1 / paint.width, 1 / paint.height) });
  const camera = new THREE.Camera();
  const passes = PASSES.map((p, i) => {
    const R = p.r * unit, step = R * p.every;
    const cells = new THREE.Vector2(Math.ceil((W / step + 2) / 8) * 8, Math.ceil((H / step + 2) / 8) * 8);
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.instanceCount = cells.x * cells.y;
    const mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: STROKE_VERT, fragmentShader: STROKE_FRAG, transparent: true, depthTest: false, depthWrite: false,
      uniforms: {
        tPic: { value: pic.texture }, tRun: { value: run.texture }, tDepth: { value: null }, uSize: { value: new THREE.Vector2(W, H) }, uCells: { value: cells },
        uR: { value: R }, uStep: { value: step }, uBusy: { value: p.busy }, uStray: { value: p.stray }, uSeed: { value: 1 + i * 3.1 }, uDraw: { value: 0 }, uDrift: { value: null }, uKnife: { value: p.knife }, uLevel: { value: Math.log2(R) },
        uFiner: { value: FINER }, uThick: { value: p.thick }, uTol: { value: i === 0 ? 9 : 0.26 },
      },
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(mesh);
    return { scene, mat };
  });
  return {
    paint(f: Frame, to) {
      calm.set({ tSrc: f.pic, tWho: f.normal[f.mix > 0.5 ? 1 : 0] }).run(r, still);
      picture.set({ tPic: still.texture }).run(r, pic);
      runs.set({ tPic: pic.texture }).run(r, run);
      r.setRenderTarget(paint);
      r.setClearColor(0x6b5648, 1);
      r.clear();
      passes.forEach(({ scene, mat }) => {
        mat.uniforms.tDepth.value = f.depth[f.mix > 0.5 ? 1 : 0];
        mat.uniforms.uDraw.value = f.drawing;
        mat.uniforms.uDrift.value = f.drift;
        r.setRenderTarget(paint);
        r.render(scene, camera);
      });
      light.set({ tC: paint.textures[0], tH: paint.textures[1] }).run(r, to);
    },
  };
}
