// What drawn looks are made from: the frame taken apart into plates, as a printer would.
//   soft   the picture with small texture gone and edges kept (a Kuwahara filter): light and colour in calm areas
//   fill   the same of the unlit colours: what each thing is, whatever the light
//   lines  r: outlines (one thing in front of another), g: creases (a fold or corner), b: edges between colours, a: people
import * as THREE from 'three';
import { Pass, target, type Frame, type Painter } from './style';

/** Small texture goes, edges and print stay. */
export const CALM = /* glsl */ `uniform sampler2D tSrc, tWho; uniform vec2 uPx; uniform float uR;
void main(){ float a = texture2D(tWho, vUv).a, who = step(.965, a) * step(a, .992), r = uR * mix(1., .38, who); vec3 best = vec3(0.); float low = 1e9;
  for (int q = 0; q < 4; q++) { vec2 s = vec2(q == 1 || q == 3 ? 1. : -1., q > 1 ? 1. : -1.); vec3 m = vec3(0.), v = vec3(0.);
    for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) { vec3 c = texture2D(tSrc, vUv + s * vec2(float(i), float(j)) * r / 3. * uPx).rgb; m += c; v += c * c; }
    m /= 16.; float d = dot(abs(v / 16. - m * m), vec3(1.)); if (d < low) { low = d; best = m; } }
  vec3 own = texture2D(tSrc, vUv).rgb; gl_FragColor = vec4(mix(best, own, smoothstep(.16, .34, abs(lum(own) - lum(best)))), 1.); }`;

const LINES = /* glsl */ `uniform sampler2D tNormal, tDepth, tFill; uniform vec2 uPx; uniform float uW, uShare;
float Z(vec2 o){ return lin(texture2D(tDepth, vUv + o).x); }
vec4 N(vec2 o){ return texture2D(tNormal, vUv + o); }
vec3 F(vec2 o){ return texture2D(tFill, vUv + o).rgb; }
float person(float a){ return step(.965, a) * step(a, .992); }
void main(){ vec2 x = vec2(uPx.x * uW, 0.), y = vec2(0., uPx.y * uW), d = vec2(uPx.x, uPx.y) * uW * .7071, e = vec2(d.x, -d.y);
  float z = Z(vec2(0.)); vec4 n = N(vec2(0.));
  float lap = max(max(abs(Z(x) + Z(-x) - 2. * z), abs(Z(y) + Z(-y) - 2. * z)), max(abs(Z(d) + Z(-d) - 2. * z), abs(Z(e) + Z(-e) - 2. * z)));
  float p = person(n.a), pe = max(max(abs(person(N(x).a) - p), abs(person(N(-x).a) - p)), max(abs(person(N(y).a) - p), abs(person(N(-y).a) - p)));
  float outline = max(smoothstep(.03, .09, lap / z), pe);
  vec3 a = n.xyz * 2. - 1.; float c = 0.;
  c = max(c, 1. - dot(a, N(x).xyz * 2. - 1.)); c = max(c, 1. - dot(a, N(-x).xyz * 2. - 1.)); c = max(c, 1. - dot(a, N(y).xyz * 2. - 1.)); c = max(c, 1. - dot(a, N(-y).xyz * 2. - 1.));
  float far = 1. - smoothstep(9., 26., z);
  float k = length(F(x) - F(-x)) + length(F(y) - F(-y));
  gl_FragColor = vec4(outline * mix(.45, 1., far), smoothstep(.22, .6, c) * far * (1. - pe), smoothstep(.16, .5, k), p) * uShare; }`;

export interface PlateOpts {
  /** how big a detail is dropped, in pixels at 1080 wide */
  calm: number;
  /** half the width of a line, the same */
  line: number;
}

export class Plates {
  readonly soft: THREE.WebGLRenderTarget;
  readonly fill: THREE.WebGLRenderTarget;
  readonly lines: THREE.WebGLRenderTarget;
  private calm: Pass;
  private draw: Pass;
  constructor(private r: THREE.WebGLRenderer, W: number, H: number, o: PlateOpts) {
    const mips = { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter } as const, px = new THREE.Vector2(1 / W, 1 / H);
    this.soft = target(W, H, mips);
    this.fill = target(W, H, mips);
    this.lines = target(W, H, mips);
    this.calm = new Pass(CALM, { uPx: px, uR: (o.calm * W) / 1080 });
    this.draw = new Pass(LINES, { uPx: px, uW: (o.line * W) / 1080 }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation });
  }
  cut(f: Frame): void {
    this.calm.set({ tWho: f.normal[f.mix > 0.5 ? 1 : 0], tSrc: f.pic }).run(this.r, this.soft);
    this.calm.set({ tSrc: f.flat ?? f.pic }).run(this.r, this.fill);
    this.r.setRenderTarget(this.lines);
    this.r.setClearColor(0x000000, 0);
    this.r.clear();
    // the mip levels are made after each draw into the target, so the last one sees both shots of a dissolve
    [1 - f.mix, f.mix].forEach((share, i) => {
      if (share > 0.004) this.draw.set({ tNormal: f.normal[i], tDepth: f.depth[i], tFill: this.fill.texture, uShare: share }).run(this.r, this.lines);
    });
  }
}

/** What every drawn look's shader is given. */
export const PLATE_LIB = /* glsl */ `uniform sampler2D tPic, tSoft, tFill, tLines, tDepth; uniform vec2 uSize, uDrift; uniform float uTime, uDraw, uNight, uUnit;
vec4 lines(vec2 uv){ return texture2D(tLines, uv); }
/** where on the drawing this is, in pixels at 1080 wide; it moves with the camera */
vec2 onPaper(vec2 uv){ return (uv * uSize - uDrift) / uUnit; }
/** 0..1: how much light falls here, whatever the colour */
float light(vec2 uv){ return lum(texture2D(tSoft, uv).rgb) / max(.06, lum(texture2D(tFill, uv).rgb)); }
/** an unsteady hand: moves the place a little, by a noise of that size */
vec2 hand(vec2 uv, float size, float px){ vec2 p = onPaper(uv) / size; return uv + (vec2(n21(p), n21(p + 31.7)) - .5) * 2. * px * uUnit / uSize; }
/** people grown by px: for a halo or a cut edge round them */
float people(vec2 uv, float px){ float m = lines(uv).a; for (int i = 0; i < 12; i++) { float a = float(i) * .5236; m = max(m, lines(uv + vec2(cos(a), sin(a)) * px * uUnit / uSize).a); } return smoothstep(.3, .7, m); }
/** a torn or cut border: 1 inside the picture, 0 on the paper outside it; rough px of tear */
float inside(vec2 uv, float margin, float rough){ vec2 p = uv * uSize / uUnit, q = min(p, uSize / uUnit - p);
  float t = (fbm(vec2(p.x + p.y * 3.1, p.y - p.x * 2.7) / 34.) - .5) * 2. * rough + (n21(p / 5.) - .5) * rough * .25; return smoothstep(-1., 1., min(q.x, q.y) - margin + t); }
`;

/** A look that is one shader over the plates. */
export const drawn = (frag: string, o: PlateOpts, more: Record<string, unknown> = {}) => (r: THREE.WebGLRenderer, W: number, H: number): Painter => {
  const plates = new Plates(r, W, H, o), pic = target(W, H, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const copy = new Pass('uniform sampler2D tSrc; void main(){ gl_FragColor = texture2D(tSrc, vUv); }');
  const pass = new Pass(PLATE_LIB + frag, { uSize: new THREE.Vector2(W, H), uUnit: W / 1080, ...more });
  return {
    paint(f, to) {
      plates.cut(f);
      copy.set({ tSrc: f.pic }).run(r, pic);
      pass.set({
        tPic: pic.texture, tSoft: plates.soft.texture, tFill: plates.fill.texture, tLines: plates.lines.texture, tDepth: f.depth[f.mix > 0.5 ? 1 : 0],
        uDrift: f.drift, uTime: f.t, uDraw: f.drawing, uNight: f.night,
      }).run(r, to);
    },
  };
};
