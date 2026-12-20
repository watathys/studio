// The lens. Every frame is many pictures averaged: each looks through another point of the lens (real shallow focus), at
// another moment while the shutter is open (real motion smear), with the sun and a patch of the sky somewhere else (soft
// shadows, and shade in every corner). Then it is graded like a photo. The pattern is fixed, so nothing flickers.
import * as THREE from "three";
import type { CamState } from "../camera";
import { FOV } from "../camera";
import type { Season } from "../seasons";

const TAN = Math.tan((FOV * Math.PI) / 360);
/** Lens radius in metres for a frame one metre high: how soft things get that are nearer or further than the focus. */
const APERTURE = 0.017;
/** The sharp plane leans with the ground a little (a tilted lens), so the near meadow stays readable. */
const TILT = 0.45;
const SHUTTER = 0.65;
const SUN = new THREE.Vector3(-0.78, 1, 0.24).normalize();
const SUN_SIZE = 0.055;
/** Metres of land round the middle that get sun shadows. */
const SUN_REACH = 10.5;

const frac = (v: number): number => v - Math.floor(v);
/** Numbers that fill the unit square evenly, however many are taken. */
const r2 = (i: number, n: number): [number, number] => [frac(0.5 + i * 0.7548776662466927 + n * 0.37), frac(0.5 + i * 0.5698402909980532 + n * 0.61)];
const disc = ([u, v]: [number, number]): [number, number] => { const r = Math.sqrt(u); const a = v * Math.PI * 2; return [r * Math.cos(a), r * Math.sin(a)]; };

const QUAD_VERTEX = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }";
const GRADE = /* glsl */ `
varying vec2 vUv; uniform sampler2D uMap; uniform vec3 uTint; uniform float uGain, uSat, uContrast, uAspect, uWhite;
void main(){
  vec3 c = texture2D(uMap, vUv).rgb * uGain * uTint;
  vec2 q = (vUv - vec2(.5, .52)) * vec2(uAspect * 1.15, .86);
  c *= 1. - .42 * smoothstep(.28, .72, length(q));
  float knee = uWhite * .5, room = uWhite - knee;
  c = mix(c, knee + room * (1. - exp(-(c - knee) / room)), step(knee, c));
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(.0031308)), vec3(1. / 2.4)) - .055, step(.0031308, c));
  float l = dot(c, vec3(.2126, .7152, .0722));
  c = mix(vec3(l), c, uSat);
  c = (c - .46) * uContrast + .46;
  gl_FragColor = vec4(clamp(c, 0., 1.), 1.);
}`;

export interface Grade { a: Season; b: Season; k: number }
const mixed = (g: Grade, f: (s: Season) => number): number => f(g.a) + (f(g.b) - f(g.a)) * g.k;
const tone = (g: Grade, f: (s: Season) => string): THREE.Color => new THREE.Color(f(g.a)).lerp(new THREE.Color(f(g.b)), g.k);

export class Lens {
  readonly renderer: THREE.WebGLRenderer;
  /** the machine draws without a graphics card: fewer pictures a frame */
  readonly soft: boolean;
  private shot: THREE.WebGLRenderTarget; private sum: THREE.WebGLRenderTarget;
  private cam: THREE.PerspectiveCamera;
  private sun = new THREE.DirectionalLight(); private sky = new THREE.DirectionalLight(); private air = new THREE.AmbientLight(); private bulb = new THREE.PointLight("#ffb765", 0, 9, 1.6);
  private quad: THREE.Mesh; private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private board = new THREE.Scene();
  private add: THREE.ShaderMaterial; private grade: THREE.ShaderMaterial;

  constructor(canvas: HTMLCanvasElement, private w: number, private h: number, private scene: THREE.Scene) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: "high-performance" }));
    r.setPixelRatio(1); r.setSize(w, h, false);
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.autoClear = true;
    const gl = r.getContext();
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    this.soft = /swiftshader|llvmpipe|software/i.test(String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : ""));
    const rt = (depth: boolean) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: depth, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.shot = rt(true); this.sum = rt(false);
    this.cam = new THREE.PerspectiveCamera(FOV, w / h, 0.5, 90);
    const size = this.soft ? 1024 : 2048;
    for (const [l, half, px] of [[this.sun, SUN_REACH, size], [this.sky, 12, size / 2]] as const) {
      l.castShadow = true; l.shadow.mapSize.set(px, px); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.018;
      Object.assign(l.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 70 });
      l.shadow.camera.updateProjectionMatrix();
      scene.add(l, l.target);
    }
    scene.add(this.air, this.bulb);
    this.add = new THREE.ShaderMaterial({ uniforms: { uMap: { value: this.shot.texture }, uK: { value: 1 } }, vertexShader: QUAD_VERTEX, fragmentShader: "varying vec2 vUv; uniform sampler2D uMap; uniform float uK; void main(){ gl_FragColor = vec4(min(texture2D(uMap, vUv).rgb, 4.) * uK, 1.); }", blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false });
    this.grade = new THREE.ShaderMaterial({ uniforms: { uMap: { value: this.sum.texture }, uTint: { value: new THREE.Color() }, uGain: { value: 1 }, uSat: { value: 1 }, uContrast: { value: 1 }, uWhite: { value: 1 }, uAspect: { value: w / h } }, vertexShader: QUAD_VERTEX, fragmentShader: GRADE, depthTest: false, depthWrite: false });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.add);
    this.quad.frustumCulled = false;
    this.board.add(this.quad);
  }

  private aim(view: CamState, i: number, n: number): void {
    const { cam } = this;
    cam.position.set(...view.pos); cam.up.set(0, 1, 0); cam.lookAt(...view.look); cam.updateMatrix();
    const [ax, ay] = disc(r2(i, 1)).map((v) => v * APERTURE * view.span) as [number, number];
    const e = cam.matrix.elements;
    cam.position.x += e[0] * ax + e[4] * ay; cam.position.y += e[1] * ax + e[5] * ay; cam.position.z += e[2] * ax + e[6] * ay;
    cam.updateProjectionMatrix();
    const p = cam.projectionMatrix.elements;
    const [jx, jy] = n > 1 ? r2(i, 2) : [0.5, 0.5];
    // keep the sharp plane still while the eye moves over the lens, and move less than a pixel for smooth edges
    p[8] += -ax / (view.focus * TAN * cam.aspect) + (2 * (jx - 0.5)) / this.w;
    p[9] += -ay / (view.focus * TAN) + (2 * (jy - 0.5)) / this.h;
    p[4] -= (TILT * ax) / (view.focus * TAN * cam.aspect);
    p[5] -= (TILT * ay) / (view.focus * TAN);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.updateMatrixWorld(true);
  }

  private light(view: CamState, i: number, g: Grade): void {
    const mid = new THREE.Vector3(view.look[0], 0, view.look[2] - view.span * 0.42);
    const [sx, sz] = disc(r2(i, 3));
    const sun = SUN.clone().add(new THREE.Vector3(sx * SUN_SIZE, 0, sz * SUN_SIZE)).normalize();
    this.sun.position.copy(mid).addScaledVector(sun, 34); this.sun.target.position.copy(mid);
    const [u, v] = r2(i, 4);
    const y = 0.16 + 0.84 * u; const a = v * Math.PI * 2; const q = Math.sqrt(1 - y * y);
    this.sky.position.copy(mid).addScaledVector(new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q), 34); this.sky.target.position.copy(mid);
    const wide = SUN_REACH * Math.max(1, view.span / 8.5); // the wider the picture, the more land needs shadows
    if (Math.abs(this.sun.shadow.camera.right - wide) > 1e-4) { Object.assign(this.sun.shadow.camera, { left: -wide, right: wide, top: wide, bottom: -wide }); this.sun.shadow.camera.updateProjectionMatrix(); }
    this.sun.color.copy(tone(g, (s) => s.sun)); this.sun.intensity = mixed(g, (s) => s.sunPower);
    this.sky.color.copy(tone(g, (s) => s.sky)); this.sky.intensity = mixed(g, (s) => s.skyPower) * 1.35;
    this.air.color.copy(this.sky.color); this.air.intensity = mixed(g, (s) => s.skyPower) * 0.62;
  }

  /** A lamp burns at `at`, as bright as `k`. One light for the whole world, so the shaders never change. */
  lamp(at: readonly [number, number, number], k: number): void { this.bulb.position.set(...at); this.bulb.intensity = 26 * k; }

  /** `n` must share no factor with 11, or the shutter would only see a few moments. `pose` moves the world to a moment (in frames from the start of this one) and says where the lens is then. */
  expose(n: number, pose: (df: number) => { view: CamState; grade: Grade }): void {
    const { renderer: r } = this;
    r.setRenderTarget(this.sum); r.setClearColor(0x000000, 0); r.clear();
    let last: Grade | null = null;
    for (let i = 0; i < n; i++) {
      const { view, grade } = pose(n > 1 ? (((i * 11) % n) / n) * SHUTTER : 0);
      this.aim(view, i, n); this.light(view, i, grade);
      r.autoClear = true; r.setClearColor(0x2a2a18, 1);
      r.setRenderTarget(this.shot); r.render(this.scene, this.cam);
      r.autoClear = false; this.quad.material = this.add; this.add.uniforms.uK.value = 1 / n;
      r.shadowMap.enabled = false;
      r.setRenderTarget(this.sum); r.render(this.board, this.flat);
      r.shadowMap.enabled = true;
      last = grade;
    }
    const u = this.grade.uniforms;
    u.uTint.value.copy(tone(last!, (s) => s.tint)); u.uGain.value = mixed(last!, (s) => s.gain); u.uSat.value = mixed(last!, (s) => s.sat); u.uContrast.value = mixed(last!, (s) => s.contrast); u.uWhite.value = mixed(last!, (s) => s.white);
    this.quad.material = this.grade;
    r.setRenderTarget(null); r.render(this.board, this.flat);
  }
  dispose(): void { this.shot.dispose(); this.sum.dispose(); this.add.dispose(); this.grade.dispose(); this.quad.geometry.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss(); }
}
