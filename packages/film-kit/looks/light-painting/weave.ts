// Threads woven over a form. A form is a skin: a function from (u round it, v along it) to a point. Give the form another skin and
// the same threads lie over it: that is how a body bends, breathes and walks.
import * as THREE from 'three';
import { rng } from '../core/util';
import { MASK_FS, MASK_VS, THREAD_FS, THREAD_VS } from './glsl';

export type V3 = readonly [number, number, number];
/** u and v both run from 0 to 1 */
export type Skin = (u: number, v: number) => V3;
export type Light = readonly [number, number, number];

/** the colours of light. Gold is alive, teal is the world. */
export const HUE = {
  gold: [1, 0.55, 0.16], amber: [1, 0.36, 0.07], peach: [1, 0.47, 0.2], tan: [0.84, 0.31, 0.1], brown: [0.5, 0.16, 0.05], cream: [1, 0.8, 0.52], white: [1, 0.93, 0.82], rose: [1, 0.3, 0.3], red: [1, 0.12, 0.08], pink: [1, 0.36, 0.62],
  teal: [0.08, 0.7, 0.64], mint: [0.35, 1, 0.78], deep: [0.02, 0.2, 0.34], blue: [0.13, 0.4, 1], violet: [0.5, 0.24, 1], green: [0.28, 0.9, 0.26],
} as const satisfies Record<string, Light>;
export type Hue = keyof typeof HUE | Light;
export const light = (h: Hue): Light => (typeof h === 'string' ? HUE[h] : h);

export interface Weave {
  /** its colour, and the colour some of its threads drift to */
  hue?: Hue;
  tip?: Hue;
  /** threads along it (over v), and rings round it (over u) */
  along?: number;
  round?: number;
  /** how many straight bits a thread has */
  bits?: number;
  /** metres; 0.004 for a person near the lens, 0.02 for a whale */
  width?: number;
  bright?: number;
  /** metres a thread may stray from the form */
  stray?: number;
  /** threads that are shorter than the form: 0 none, 1 all */
  ragged?: number;
  /** false: nothing dark inside, you look through it (wings, cloth, water spray) */
  solid?: boolean;
  dark?: number;
  /** how far the tips move in the wind, metres */
  sway?: number;
  /** a thing of the world, not alive: nearly dark, until a lamp comes near. 0 to 1 is how much it glows by itself */
  lit?: number;
  /** how much light runs along the threads, 0 to 1 */
  flow?: number;
  /** a soft glow inside, between the threads: [how bright, how wide a brush in metres, how many strokes (14)]. Skin and large animals need it */
  fill?: readonly [number, number, number?];
  /** how bright each place of the form is, around 1: gives it a lit side and a dark side */
  shade?: (u: number, v: number) => number;
  /** the skin has two edges (a cloth, a hull) and does not close; found by itself for a skin that is given at once */
  open?: boolean;
  /** true: these threads take light away. For eyes, a mouth, letters on something that shines */
  ink?: boolean;
  /** drawn over the ink */
  top?: boolean;
}

/** what all threads share. The player sets it for every frame. */
export const SHARED: Record<string, THREE.IUniform> = {};
const QUAD = [0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0];
const STRIDE = 15;
let random = rng(7);
/** the player calls this before it builds a place, so a place looks the same whenever it is built */
export const reseed = (n: number): void => { random = rng(n); };
export const chance = (): number => random();

/** a point of a thread: where it lies on the form, and how far beside it */
interface Knot { u: number; v: number; o: V3 }

/** A bunch of threads. `glow`, `drawn` (0 to 1: light draws it), `wild` (0 to 2: it comes undone) can change every frame. */
export class Form extends THREE.Group {
  readonly threads: THREE.Mesh;
  private readonly mask?: THREE.Mesh;
  private readonly data: THREE.InstancedInterleavedBuffer;
  private readonly mat: THREE.ShaderMaterial;
  constructor(private readonly knots: readonly (readonly [Knot, Knot])[], seg: Float32Array, w: Weave, private readonly grid?: { u: number; v: number; shrink: number }, water = false) {
    super();
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(QUAD), 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
    this.data = new THREE.InstancedInterleavedBuffer(seg, STRIDE); ([['iA', 4, 0], ['iB', 4, 4], ['iC', 4, 8], ['iD', 3, 12]] as const).forEach(([n, size, at]) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.data, size, at))); g.instanceCount = seg.length / STRIDE;
    const own = { uGlow: { value: 1 }, uDrawn: { value: 1 }, uWild: { value: 0 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uSway: { value: w.sway ?? 0 }, uWater: { value: water ? 1 : 0 }, uLit: { value: w.lit ?? -1 }, uFlow: { value: w.flow ?? (w.ink ? 0 : 0.3) }, uInk: { value: w.ink || w.top ? 1 : 0 }, uDark: { value: w.dark ?? 0.86 } };
    this.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: THREAD_VS, fragmentShader: THREAD_FS, uniforms: { ...SHARED, ...own }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: w.ink ? THREE.ZeroFactor : THREE.OneFactor, blendDst: w.ink ? THREE.OneMinusSrcColorFactor : THREE.OneFactor, blendEquation: THREE.AddEquation });
    this.threads = new THREE.Mesh(g, this.mat); this.threads.frustumCulled = false; this.threads.renderOrder = w.top ? 4 : w.ink ? 3 : 2; this.add(this.threads);
    if (grid) {
      const m = new THREE.BufferGeometry(), index: number[] = []; m.setAttribute('position', new THREE.BufferAttribute(new Float32Array((grid.u + 1) * (grid.v + 1) * 3), 3));
      for (let j = 0; j < grid.v; j++) for (let i = 0; i < grid.u; i++) { const a = j * (grid.u + 1) + i, b = a + grid.u + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
      m.setIndex(index);
      this.mask = new THREE.Mesh(m, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: MASK_VS, fragmentShader: MASK_FS, uniforms: { ...SHARED, ...own }, transparent: true, depthWrite: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 6 }));
      this.mask.frustumCulled = false; this.mask.renderOrder = 1; this.add(this.mask);
    }
  }
  set glow(k: number) { this.mat.uniforms.uGlow.value = k; }
  set drawn(k: number) { this.mat.uniforms.uDrawn.value = k; if (this.mask) this.mask.visible = k > 0.35; }
  set wild(k: number) { this.mat.uniforms.uWild.value = k; if (this.mask) this.mask.visible = k < 0.25; }
  set tint(h: Hue) { this.mat.uniforms.uTint.value.set(...light(h)); }
  /** how much of its light is its own (only for a form made with `lit`) */
  set own(k: number) { this.mat.uniforms.uLit.value = k; }
  /** lay the threads over another form */
  shape(skin: Skin): this {
    const d = this.data.array as Float32Array;
    let last: Knot | undefined, lp: V3 = [0, 0, 0];
    this.knots.forEach(([a, b], i) => {
      const p = a === last ? lp : skin(a.u, a.v), q = skin(b.u, b.v), at = i * STRIDE;
      d[at] = p[0] + a.o[0]; d[at + 1] = p[1] + a.o[1]; d[at + 2] = p[2] + a.o[2]; d[at + 4] = q[0] + b.o[0]; d[at + 5] = q[1] + b.o[1]; d[at + 6] = q[2] + b.o[2]; last = b; lp = q;
    });
    this.data.needsUpdate = true;
    if (this.mask && this.grid) {
      const { u, v, shrink } = this.grid, pos = this.mask.geometry.getAttribute('position') as THREE.BufferAttribute, out = pos.array as Float32Array;
      for (let j = 0; j <= v; j++) {
        const row = Array.from({ length: u + 1 }, (_, i) => skin(i / u, j / v)), c = row.slice(0, u).reduce((s, p) => [s[0] + p[0] / u, s[1] + p[1] / u, s[2] + p[2] / u] as V3, [0, 0, 0] as V3);
        row.forEach((p, i) => { for (let x = 0; x < 3; x++) out[(j * (u + 1) + i) * 3 + x] = c[x] + (p[x] - c[x]) * shrink; });
      }
      pos.needsUpdate = true;
    }
    return this;
  }
  /** one thread bit by hand: for sparks and trails, which are new every frame */
  bit(i: number, a: V3, b: V3, bright: number): void { const d = this.data.array as Float32Array, at = i * STRIDE; d.set(a, at); d.set(b, at + 4); d[at + 13] = bright; this.data.needsUpdate = true; }
  get bits(): number { return this.data.count; }
}

const blend = (a: Light, b: Light, k: number): Light => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const put = (d: Float32Array, i: number, p: V3, q: V3, c: Light, w: number, bright: number, run: number, next: number, seed: number): void => { d.set([...p, w, ...q, run, ...c, seed, next, bright, 0], i * STRIDE); };

/** Weave threads over a skin. */
export function weave(skin: Skin, w: Weave = {}): Form {
  const { along = 60, round = 0, bits = 22, width = 0.004, bright = 1, stray = 0.004, ragged = 0.35, solid = true } = w, hue = light(w.hue ?? 'gold'), tip = light(w.tip ?? w.hue ?? 'gold');
  const p0 = skin(0, 0.5), p1 = skin(1, 0.5), open = w.open ?? Math.hypot(p0[0] - p1[0], p0[1] - p1[1], p0[2] - p1[2]) > 1e-3, near1 = (u: number) => (open ? Math.max(0, Math.min(1, u)) : u);
  const knots: [Knot, Knot][] = [], meta: { c: Light; w: number; b: number; run: number; next: number; seed: number }[] = [];
  const thread = (at: (k: number) => { u: number; v: number }, n: number, far: number, fade: boolean, soft?: readonly [number, number], faint = 1): void => {
    const seed = random(), c = blend(hue, tip, random() ** 2), wide = soft ? soft[1] : width * (0.5 + 1.0 * random() ** 2.4), b = soft ? soft[0] : bright * faint * (0.22 + 1.5 * random() ** 3), f = [1 + random() * 3, 1 + random() * 3, 1 + random() * 3], ph = random() * 6.28;
    const knot = (k: number): Knot => { const p = at(k), e = far * (0.4 + 1.2 * k * k); return { ...p, o: [e * Math.sin(k * f[0] * 3 + ph), e * Math.sin(k * f[1] * 3 + ph * 2.1), e * Math.sin(k * f[2] * 3 + ph * 3.7)] }; };
    let a = knot(0);
    for (let j = 1; j <= n; j++) { const z = knot(j / n), k = (j - 0.5) / n; knots.push([a, z]); meta.push({ c, w: wide, b: b * (fade ? Math.min(1, 6 * k, 6 * (1 - k)) : 1) * (w.shade?.((a.u + z.u) / 2, (a.v + z.v) / 2) ?? 1), run: (j - 1) / n, next: j / n, seed }); a = z; }
  };
  for (let i = 0; i < along; i++) {
    const u = (i + 0.7 * random()) / along, short = random() < ragged, v0 = short ? random() * 0.5 : 0, v1 = short ? Math.min(1, v0 + 0.3 + 0.5 * random()) : 1, drift = (random() - 0.5) * 0.03;
    thread((k) => ({ u: near1(u + drift * k), v: v0 + (v1 - v0) * k }), Math.max(3, Math.round(bits * (v1 - v0))), stray * (random() < 0.12 ? 4 : 1), short);
  }
  for (let i = 0; i < round; i++) { const v = (i + 0.2 + 0.6 * random()) / round, long = random() < ragged ? 0.2 + 0.5 * random() : 1, from = open ? random() * (1 - long) : random(); thread((k) => ({ u: near1(from + long * k), v }), Math.max(6, Math.round(24 * long)), stray, long < 1, undefined, 0.42); }
  const soft = w.fill; if (soft) { const m = soft[2] ?? 14; for (let i = 0; i < m; i++) thread((k) => ({ u: (i + 0.5) / m, v: 0.02 + 0.96 * k }), Math.min(14, bits), 0, false, [soft[0], soft[1]]); }
  const seg = new Float32Array(knots.length * STRIDE); meta.forEach((m, i) => put(seg, i, [0, 0, 0], [0, 0, 0], m.c, m.w, m.b, m.run, m.next, m.seed));
  return new Form(knots, seg, w, solid ? { u: 14, v: Math.min(20, Math.max(4, bits)), shrink: 0.93 } : undefined).shape(skin);
}

/** a smooth line through points */
export const smooth = (pts: readonly V3[], n = 12): V3[] => (pts.length < 3 ? [...pts] : new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal').getPoints((pts.length - 1) * n).map((p) => [p.x, p.y, p.z] as V3));

/** Lines of light: each is a list of points, drawn by `strands` threads that lie loosely together. */
export function lines(paths: readonly (readonly V3[])[], w: Weave & { strands?: number } = {}): Form {
  const { strands = 4, width = 0.004, bright = 1, stray = 0.006 } = w, hue = light(w.hue ?? 'gold'), tip = light(w.tip ?? w.hue ?? 'gold'), rows: [V3, V3, Light, number, number, number, number, number][] = [];
  const total = paths.length;
  paths.forEach((pts, order) => {
    for (let s = 0; s < strands; s++) {
      const seed = random(), c = blend(hue, tip, random() ** 2), wide = width * (0.6 + 0.8 * random()), b = bright * (0.4 + 0.9 * random() ** 1.6), ph = random() * 6.28, far = s === 0 ? stray * 0.2 : stray;
      const off = (p: V3, k: number): V3 => [p[0] + far * Math.sin(k * 5 + ph), p[1] + far * Math.sin(k * 6.1 + ph * 2.3), p[2] + far * Math.sin(k * 4.3 + ph * 3.1)], n = pts.length - 1;
      // many lines are drawn one after the other, as by one hand
      const run = (k: number): number => (total > 1 ? (order + k) / total : k);
      for (let j = 0; j < n; j++) rows.push([off(pts[j], j / n), off(pts[j + 1], (j + 1) / n), c, wide, b, run(j / n), run((j + 1) / n), seed * 0.3]);
    }
  });
  const seg = new Float32Array(rows.length * STRIDE); rows.forEach((r, i) => put(seg, i, ...r));
  return new Form([], seg, w);
}
/** loose bits of thread, to be moved by `bit(i, a, b, bright)` every frame */
export function loose(n: number, w: Weave = {}): Form {
  const { width = 0.01, bright = 1 } = w, hue = light(w.hue ?? 'gold'), tip = light(w.tip ?? 'cream'), seg = new Float32Array(n * STRIDE);
  for (let i = 0; i < n; i++) put(seg, i, [0, -99, 0], [0, -99, 0], blend(hue, tip, random() ** 2), width * (0.5 + random()), bright, 0.5, 0.5, random());
  return new Form([], seg, { flow: 0, ...w });
}
/** threads that lie still, with a dark ground under them (the sea, the land). `knit` gives the points of a thread. */
export function sheet(threads: readonly { pts: readonly V3[]; hue: Light; bright: number; width: number }[], w: Weave, ground?: { skin: Skin; u: number; v: number }, water = false): Form {
  const count = threads.reduce((s, t) => s + t.pts.length - 1, 0), seg = new Float32Array(count * STRIDE); let i = 0;
  for (const t of threads) { const seed = random(), n = t.pts.length - 1; for (let j = 0; j < n; j++) put(seg, i++, t.pts[j], t.pts[j + 1], t.hue, t.width, t.bright, j / n, (j + 1) / n, seed); }
  const f = new Form([], seg, w, ground ? { u: ground.u, v: ground.v, shrink: 1 } : undefined, water); return ground ? f.shape(ground.skin) : f;
}
