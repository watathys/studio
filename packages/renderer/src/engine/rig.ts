// Ported from the Lantern Pro engine: templates/lantern-pro/rig.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Pickle short: character + effect card rig (Pool / Actor / Fx copied from the molasses cast.ts without its story
// dependencies) plus a per-frame Stage: the composition asks for people, props and effect cards; flush() assigns
// meshes from fixed pools, draws any new canvases and hides what is unused.
import * as THREE from "three";
import { Pen, bodyFront, bodySide, fxContact, Outfit, FrontOpts, SideOpts } from "./toon";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
/** world roots that hold actors (to find the scene's sun when world.ts does not pass it) */
const ROOTS = new Set<THREE.Object3D>();

/** lit flat character: cardShade() material, receives shadows (dims to the bright floor only), casts its silhouette
 *  when world.ts says so (golden). Drawn after the contact blobs (renderOrder 1). */
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    // rim width is in output pixels: tell the card shader the render height (1920 = 1080 x 1920 frame)
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
/** unlit effect card: hard cut-out (ink drawings), soft see-through (dust, mist) or a multiply ground blob */
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      // no mipmaps: at grazing views the mip chain averages the blob with its white surround and it fades out
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    }
    else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- stage ----------------
const q = (v: number, n = 60) => Math.round(v * n) / n;
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));
/** drawing resolution by camera distance: [canvas w, h, scale from the 600 x 1000 design] (sized for the 1440 final) */
const tier = (d: number): [number, number, number] => d < 3.2 ? [1800, 3000, 3.0] : d < 7 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

export type Person = { o: Outfit; key: string; x: number; y: number; z: number; fo?: FrontOpts; side?: SideOpts; mirror?: boolean;
  sx?: number; sy?: number; roll?: number; seed: number; blob?: number; shadow?: boolean;
  /** Lantern Pro puppet: draws itself (puppet.ts drawPuppet) - key must change whenever the drawing changes */
  pp?: { key: string; draw: (g: CanvasRenderingContext2D) => void } };
export type Card = { key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number;
  /** flat on the ground (rot = yaw), or billboard (rot = roll), or a free orientation (quat) */
  flat?: boolean; rot?: number; soft?: boolean; quat?: THREE.Quaternion; additive?: boolean };

export class Stage {
  root = new THREE.Group();
  pool = new Pool();
  actors: Actor[] = []; fxs: Fx[] = [];
  private people: Person[] = []; private cards: Card[] = [];
  constructor(nActors = 70, nFx = 160) {
    for (let i = 0; i < nActors; i++) this.actors.push(new Actor(this.root));
    for (let i = 0; i < nFx; i++) this.fxs.push(new Fx(this.root));
  }
  person(p: Person) { this.people.push(p); }
  card(c: Card) { this.cards.push(c); }
  /** light2D: canvas angle the key comes FROM; contact = multiply colour of the foot blob */
  flush(cam: THREE.PerspectiveCamera, light2D: number, contact = "#4a4466") {
    const tmp = new THREE.Vector3();
    const blobs: Card[] = [];
    this.people.sort((a, b) => a.key.localeCompare(b.key));
    this.people.forEach((p, i) => {
      const a = this.actors[i]; if (!a) return;
      const d = cam.position.distanceTo(tmp.set(p.x, p.y + 1.1, p.z)) / (p.sy ?? 1);
      const [w, h, k] = tier(d);
      const light = p.side && p.mirror ? Math.PI - light2D : light2D;
      const key = p.pp ? `P|${p.key}|${p.pp.key}` : p.side ? `S|${p.key}|${fkey({ ...p.side, light, seed: p.seed })}` : `F|${p.key}|${fkey({ ...p.fo, light, seed: p.seed })}`;
      a.r = this.pool.req(key, w, h, k, (pen) => (p.pp ? p.pp.draw(pen.g) : p.side ? bodySide(pen, p.o, { ...p.side, light, seed: p.seed }) : bodyFront(pen, p.o, { mode: "stand", ...p.fo, light, seed: p.seed })));
      a.mesh.visible = true; a.mesh.castShadow = p.shadow ?? true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set((p.sx ?? 1) * (p.mirror ? -1 : 1), p.sy ?? 1, 1);
      if (p.blob !== 0) blobs.push({ key: `blob|${contact}`, cw: 128, ch: 128, draw: (pen) => fxContact(pen, contact), x: p.x, y: p.y + 0.015, z: p.z, w: 0.62 * (p.sx ?? 1), h: 0.42, flat: true, rot: 0 });
    });
    for (let i = this.people.length; i < this.actors.length; i++) { this.actors[i].mesh.visible = false; this.actors[i].r = null; }
    const all = [...this.cards, ...blobs];
    all.forEach((c, i) => {
      const fx = this.fxs[i]; if (!fx) return;
      fx.r = this.pool.req(c.key, c.cw, c.ch, 1, c.draw);
      fx.use(!!c.soft || !!c.additive);
      fx.soft.blending = c.additive ? THREE.AdditiveBlending : THREE.NormalBlending;
      const m = fx.mesh; m.visible = true; m.position.set(c.x, c.y, c.z); m.scale.set(c.w, c.h, 1);
      if (c.quat) m.quaternion.copy(c.quat);
      else if (c.flat) { m.rotation.set(-Math.PI / 2, 0, c.rot ?? 0, "YXZ"); m.rotation.order = "XYZ"; m.rotation.set(-Math.PI / 2, 0, c.rot ?? 0); }
      else { m.rotation.order = "YXZ"; m.rotation.set(0, Math.atan2(cam.position.x - c.x, cam.position.z - c.z), c.rot ?? 0); }
    });
    for (let i = all.length; i < this.fxs.length; i++) { this.fxs[i].mesh.visible = false; this.fxs[i].r = null; }
    this.pool.flush();
    this.actors.forEach((a) => a.bind()); this.fxs.forEach((f) => f.bind());
    this.people = []; this.cards = [];
  }
}
