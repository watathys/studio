// Builds paper things as one geometry: boxes, cut cards, folded cones. Every corner carries what the card shader needs:
// its colour, where it sits on its face (for the cream cut edge and the pencil line), and what the paper is printed with.
import * as THREE from "three";
import type { Pt } from "../../flat/geom";

/** What a piece is printed with. The numbers are read by the shader in card.ts. */
export const PRINT = { pulp: 0, hatch: 1, wood: 2, shingle: 3, grooves: 4, glow: 5, shreds: 6, plain: 7, leafy: 8 } as const;
export type Print = keyof typeof PRINT;
/** Colours that belong to the season; 0 = the piece's own colour. */
export const SEASONAL = { own: 0, leaf0: 1, leaf1: 2, leaf2: 3, fir: 4, sheet: 5, soil: 6, strip: 7, track: 8, path: 9 } as const;
export type Seasonal = keyof typeof SEASONAL;

export interface Ink { c: string; print?: Print; season?: Seasonal; /** 1: no cream edge */ bare?: boolean; /** 0..1 of the way down to a hem that catches snow */ hem?: readonly [number, number] }
type V = readonly [number, number, number];

const CREAM = "#efe2c4";

export class Kit {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private face: number[] = []; private info: number[] = [];
  private m = new THREE.Matrix4(); private stack: THREE.Matrix4[] = [];
  private tone = new Map<string, THREE.Color>();

  /** Everything drawn in `fn` is moved, then turned. */
  at(p: V, fn: () => void, rot: V = [0, 0, 0], scale: number | V = 1): this {
    this.stack.push(this.m.clone());
    const s = typeof scale === "number" ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale);
    this.m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), s));
    fn();
    this.m.copy(this.stack.pop()!);
    return this;
  }

  private put(p: THREE.Vector3, n: THREE.Vector3, ink: Ink, face: readonly [number, number, number, number], hem: number, shade: number): void {
    let c = this.tone.get(ink.c);
    if (!c) this.tone.set(ink.c, (c = new THREE.Color(ink.c)));
    this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.col.push(c.r * shade, c.g * shade, c.b * shade);
    this.face.push(...face); this.info.push(PRINT[ink.print ?? "pulp"], hem, SEASONAL[ink.season ?? "own"]);
  }

  /** Four corners, anticlockwise from outside. `w` and `h` in metres set the print's scale and the edge. */
  quad(a: V, b: V, c: V, d: V, ink: Ink, w?: number, h?: number, shade: readonly [number, number] = [1, 1]): this {
    const [A, B, C, D] = [a, b, c, d].map((v) => new THREE.Vector3(...v).applyMatrix4(this.m));
    const n = new THREE.Vector3().subVectors(B, A).cross(new THREE.Vector3().subVectors(D, A));
    if (n.lengthSq() < 1e-14) n.subVectors(C, B).cross(new THREE.Vector3().subVectors(D, C));
    n.normalize();
    const W = w ?? Math.max(A.distanceTo(B), D.distanceTo(C));
    const H = h ?? Math.max(A.distanceTo(D), B.distanceTo(C));
    const [eW, eH] = ink.bare ? [0, 0] : [W, H];
    const [h0, h1] = ink.hem ?? [0, 0];
    const corner: [THREE.Vector3, number, number, number, number][] = [[A, 0, 0, h0, shade[0]], [B, W, 0, h0, shade[0]], [C, W, H, h1, shade[1]], [D, 0, H, h1, shade[1]]];
    for (const i of [0, 1, 2, 0, 2, 3]) { const [p, u, v, hem, sh] = corner[i]; this.put(p, n, ink, [u, v, eW, eH], hem, sh); }
    return this;
  }

  /** A flat piece in the x-y plane whose print runs on from the piece next to it. `shade` is for its lower and upper end. */
  leaf(p: readonly [Pt, Pt, Pt, Pt], ink: Ink, from: number, shade: readonly [number, number]): this {
    const n = new THREE.Vector3(0, 0, 1).transformDirection(this.m);
    const put = (i: number) => this.put(new THREE.Vector3(p[i][0], p[i][1], 0).applyMatrix4(this.m), n, ink, [p[i][0] + from, p[i][1], 0, 0], 0, shade[i < 2 ? 0 : 1]);
    for (const i of [0, 1, 2, 0, 2, 3]) put(i);
    return this;
  }

  /** A block standing on y = 0, centred on x and z. `taper` narrows the top. */
  box(w: number, h: number, d: number, ink: Ink, o: { taper?: number; taperZ?: number; top?: Ink; side?: Ink; front?: Ink } = {}): this {
    const [x, z] = [w / 2, d / 2];
    const [X, Z] = [x * (o.taper ?? 1), z * (o.taperZ ?? o.taper ?? 1)];
    const side = o.side ?? ink;
    this.quad([-x, 0, z], [x, 0, z], [X, h, Z], [-X, h, Z], o.front ?? ink);
    this.quad([x, 0, -z], [-x, 0, -z], [-X, h, -Z], [X, h, -Z], ink);
    this.quad([x, 0, z], [x, 0, -z], [X, h, -Z], [X, h, Z], side);
    this.quad([-x, 0, -z], [-x, 0, z], [-X, h, Z], [-X, h, -Z], side);
    this.quad([-X, h, Z], [X, h, Z], [X, h, -Z], [-X, h, -Z], o.top ?? ink);
    this.quad([-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z], ink);
    return this;
  }

  /** A bar from one point to another. */
  bar(a: V, b: V, t: number, ink: Ink, t2 = t): this {
    const [A, B] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const dir = B.clone().sub(A);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    const e = new THREE.Euler().setFromQuaternion(q);
    return this.at(a, () => this.box(t, dir.length(), t, ink, { taper: t2 / t }), [e.x, e.y, e.z]);
  }

  /** A cut card in the x-y plane, `t` thick, facing z. Cream sides; a cream line runs round its face. */
  card(p: readonly Pt[], t: number, ink: Ink, o: { line?: number; lineInk?: string; back?: boolean; edge?: string } = {}): this {
    const ring = signed(p) < 0 ? [...p].reverse() : [...p];
    const flat = ring.map(([x, y]) => new THREE.Vector2(x, y));
    const tris = THREE.ShapeUtils.triangulateShape(flat, []);
    const up = new THREE.Vector3(0, 0, 1).applyMatrix3(new THREE.Matrix3().getNormalMatrix(this.m)).normalize();
    const down = up.clone().negate();
    const at = (i: number, z: number) => new THREE.Vector3(ring[i][0], ring[i][1], z).applyMatrix4(this.m);
    for (const [i, j, k] of tris) {
      for (const q of [i, j, k]) this.put(at(q, t / 2), up, ink, [ring[q][0] + 7, ring[q][1] + 7, 0, 0], 0, 1);
      if (o.back !== false) for (const q of [i, k, j]) this.put(at(q, -t / 2), down, ink, [ring[q][0] + 7, ring[q][1] + 7, 0, 0], 0, 1);
    }
    const side: Ink = { c: o.edge ?? (ink.season && ink.season !== "own" ? "#d9d2b4" : CREAM), bare: true };
    ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; this.quad([a[0], a[1], t / 2], [a[0], a[1], -t / 2], [b[0], b[1], -t / 2], [b[0], b[1], t / 2], side); });
    const w = o.line ?? 0.012;
    if (w > 0) for (const z of o.back === false ? [1] : [1, -1]) this.contour(ring, w, o.lineInk ?? CREAM, z * (t / 2 + 0.002), z < 0);
    return this;
  }

  /** A thin line just inside a closed outline. */
  contour(ring: readonly Pt[], w: number, c: string, z: number, flip = false, closed = true, season: Seasonal = "own"): this {
    const N = ring.length;
    const normal = (i: number): Pt => {
      const [a, b] = [ring[closed ? (i + N - 1) % N : Math.max(0, i - 1)], ring[closed ? (i + 1) % N : Math.min(N - 1, i + 1)]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    };
    const ink: Ink = { c, print: "plain", bare: true, season };
    for (let i = 0; i < (closed ? N : N - 1); i++) {
      const j = (i + 1) % N;
      const [p, q, n, o] = [ring[i], ring[j], normal(i), normal(j)];
      const inner: [V, V] = [[p[0] + n[0] * w, p[1] + n[1] * w, z], [q[0] + o[0] * w, q[1] + o[1] * w, z]];
      const outer: [V, V] = [[p[0], p[1], z], [q[0], q[1], z]];
      if (flip) this.quad(outer[1], outer[0], inner[0], inner[1], ink);
      else this.quad(outer[0], outer[1], inner[1], inner[0], ink);
    }
    return this;
  }

  /** A soft ball (or part of one): `keep` is asked for every patch, by its direction. */
  ball(c: V, r: V, ink: Ink, keep: (x: number, y: number, z: number) => boolean = () => true, n = 26): this {
    const dir = (i: number, j: number): V => { const [a, b] = [(i / n) * Math.PI * 2, (j / (n / 2)) * Math.PI - Math.PI / 2]; return [Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)]; };
    const nm = new THREE.Matrix3().getNormalMatrix(this.m);
    for (let j = 0; j < n / 2; j++) for (let i = 0; i < n; i++) {
      const m = dir(i + 0.5, j + 0.5);
      if (!keep(m[0], m[1], m[2])) continue;
      const q = [dir(i, j), dir(i + 1, j), dir(i + 1, j + 1), dir(i, j + 1)];
      for (const t of [0, 1, 2, 0, 2, 3]) {
        const d = q[t];
        this.put(new THREE.Vector3(c[0] + d[0] * r[0], c[1] + d[1] * r[1], c[2] + d[2] * r[2]).applyMatrix4(this.m), new THREE.Vector3(d[0] / r[0], d[1] / r[1], d[2] / r[2]).applyMatrix3(nm).normalize(), ink, [(i + (t === 1 || t === 2 ? 1 : 0)) * 0.06, (j + (t > 1 ? 1 : 0)) * 0.06, 0, 0], 0, 1);
      }
    }
    return this;
  }

  /** A sheet lying on the ground (points are x, z): a torn cream rim showing under a printed top. */
  sheet(p: readonly Pt[], y: number, ink: Ink, rim: readonly Pt[] | null): this {
    const lay = (pts: readonly Pt[], h: number, k: Ink) => {
      const ring = signed(pts) < 0 ? [...pts].reverse() : [...pts];
      const up = new THREE.Vector3(0, 1, 0);
      for (const [i, j, l] of THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), []))
        for (const q of [i, l, j]) this.put(new THREE.Vector3(ring[q][0], h, ring[q][1]).applyMatrix4(this.m), up, k, [ring[q][0], ring[q][1], 0, 0], 0, 1);
      ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; this.quad([b[0], 0, b[1]], [a[0], 0, a[1]], [a[0], h, a[1]], [b[0], h, b[1]], { c: CREAM, bare: true, print: "plain" }); });
    };
    if (rim) lay(rim, y, { c: "#f4ecd8", print: "pulp", bare: true });
    lay(p, rim ? y + 0.012 : y, ink);
    return this;
  }

  /** A ribbon along a line on the ground; its print runs along it. */
  ribbon(line: readonly Pt[], w: (i: number) => readonly [number, number], y: number, ink: Ink): this {
    let run = 0;
    const side = (i: number): [Pt, Pt] => {
      const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const n: Pt = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      const [p, q] = w(i);
      return [[line[i][0] - n[0] * p, line[i][1] - n[1] * p], [line[i][0] + n[0] * q, line[i][1] + n[1] * q]];
    };
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < line.length - 1; i++) {
      const [l0, r0] = side(i); const [l1, r1] = side(i + 1);
      const step = Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]);
      const [a0, a1] = [w(i), w(i + 1)];
      const c: [Pt, number, number][] = [[l0, -a0[0], run], [l1, -a1[0], run + step], [r1, a1[1], run + step], [r0, a0[1], run]];
      for (const q of [0, 2, 1, 0, 3, 2]) { const [p, u, v] = c[q]; this.put(new THREE.Vector3(p[0], y, p[1]).applyMatrix4(this.m), up, ink, [u, v, 0, 0], 0, 1); }
      run += step;
    }
    return this;
  }

  /** Another kit's pieces, where we are now. */
  add(o: Kit): this {
    const nm = new THREE.Matrix3().getNormalMatrix(this.m);
    const v = new THREE.Vector3();
    for (let i = 0; i < o.pos.length; i += 3) {
      v.set(o.pos[i], o.pos[i + 1], o.pos[i + 2]).applyMatrix4(this.m); this.pos.push(v.x, v.y, v.z);
      v.set(o.nor[i], o.nor[i + 1], o.nor[i + 2]).applyMatrix3(nm).normalize(); this.nor.push(v.x, v.y, v.z);
    }
    for (const x of o.col) this.col.push(x);
    for (const x of o.face) this.face.push(x);
    for (const x of o.info) this.info.push(x);
    return this;
  }


  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    const put = (name: string, v: number[], n: number) => g.setAttribute(name, new THREE.Float32BufferAttribute(v, n));
    put("position", this.pos, 3); put("normal", this.nor, 3); put("color", this.col, 3); put("aFace", this.face, 4); put("aInfo", this.info, 3);
    // ribbons and sheets are laid from either side: make every ground face look up
    g.computeBoundingSphere();
    return g;
  }
}

const signed = (p: readonly Pt[]): number => p.reduce((s, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * y; }, 0) / 2;
