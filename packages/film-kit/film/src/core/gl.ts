// The GPU side every look shares: full-screen shaders, their helpers, and the clock.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

export const quadVert = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Noise, colour and depth helpers every look's shader may use. */
export const LIB = /* glsl */ `
float h11(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n21(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + 1.), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * n21(p); p = p * 2.03 + 17.1; a *= .5; } return s / .9375; }
float lum(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
float lin(float d){ float z = d * 2. - 1.; return 60. / (600.05 - z * 599.95); }
vec3 hsv(vec3 c){ vec4 K = vec4(0., -1./3., 2./3., -1.); vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g)); vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y); return vec3(abs(q.z + (q.w - q.y) / (6. * d + 1e-5)), d / (q.x + 1e-5), q.x); }
vec3 rgb(vec3 c){ vec3 p = abs(fract(c.xxx + vec3(1., 2./3., 1./3.)) * 6. - 3.); return c.z * mix(vec3(1.), clamp(p - 1., 0., 1.), c.y); }
`;

/** One full-screen shader. */
export class Pass {
  readonly mat: THREE.ShaderMaterial;
  private quad: FullScreenQuad;
  constructor(frag: string, uniforms: Record<string, unknown> = {}, more: Partial<THREE.ShaderMaterialParameters> = {}) {
    this.mat = new THREE.ShaderMaterial({
      uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])),
      vertexShader: quadVert, fragmentShader: `varying vec2 vUv;\n${LIB}\n${frag}`, depthTest: false, depthWrite: false, ...more,
    });
    this.quad = new FullScreenQuad(this.mat);
  }
  set(values: Record<string, unknown>): this {
    for (const [k, v] of Object.entries(values)) {
      if (!this.mat.uniforms[k]) this.mat.uniforms[k] = { value: v };
      else this.mat.uniforms[k].value = v;
    }
    return this;
  }
  run(r: THREE.WebGLRenderer, to: THREE.WebGLRenderTarget | null): void {
    r.setRenderTarget(to);
    this.quad.render(r);
  }
}

export const target = (W: number, H: number, o: THREE.RenderTargetOptions = {}): THREE.WebGLRenderTarget =>
  new THREE.WebGLRenderTarget(Math.round(W), Math.round(H), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });

/** Where the film is. The player sets it before every frame. */
export const clock = { t: 0, drawing: 0 };
