// The film's player: places the people, lights the place, follows the camera and paints the frame. A film gives it a Plan
// (words, places, cast, world, shots); see starter/film.ts.
import * as THREE from 'three';
import type { Word } from '../types';
import { Actor, CastSpec, Pose } from './cast';
import { aim, Cam, handheld, Shot, steady } from './camera';
import { Core, DEFAULT_GRADE, Grade } from './core';
import { Motes } from './fx2';
import { insideOf, type Solid } from './inside';
import { EnvKind, Look, skyLight, TRIM } from './light';
import { Limbs } from './limbs';
import type { World } from './set';
import { Sky } from './sky';
import { lerp, remap, smoothstep } from './util';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** how long a dissolve takes, in seconds: 9 frames unless the shot says */
const dissolveOf = (s: Shot | undefined): number => (!s?.dissolve ? 0 : s.dissolve === true ? 9 / 30 : s.dissolve);

export { voiceClock } from '../core/voice';

/** A pose, and what the body really touches. */
export type Put = Pose & {
  /** world points the hands must be on (l: left of the frame, r: right). Those arms become 3D arms with a fist exactly there */
  hands?: { l?: THREE.Vector3; r?: THREE.Vector3 };
  /** sitting: 3D legs, the thighs fwd metres towards the camera, the shins down to the floor (metres above the place's) */
  seat?: { fwd: number; floor: number };
  /** sitting: how far each foot swings up, 0 to 1 */
  kick?: number;
  /** mirror the drawing */
  flip?: boolean;
  /** the whole figure tipped about the feet, radians (+ falls to the left of the frame) */
  roll?: number;
  /** this person really is inside something: a boat, a car, a bath, a big box */
  within?: boolean;
};

export interface Plan<Who extends string, W extends World> {
  places: { all: readonly string[]; outside: readonly string[]; origin: Record<string, THREE.Vector3> };
  cast: Record<Who, CastSpec>;
  world: (scene: THREE.Scene) => W;
  /** puts every moving prop away (or at rest) at the start of each shot; the shot's act turns on what it needs */
  rest: (world: W) => void;
  shots: () => Shot<Film<Who, W>>[];
}

function blendObj(a: object, b2: object, k: number): object {
  const A = a as Record<string, unknown>;
  const B = b2 as Record<string, unknown>;
  const o: Record<string, unknown> = { ...(k < 0.5 ? A : B) };
  for (const key of Object.keys(B)) {
    const x = A[key];
    const y = B[key];
    if (typeof x === 'number' && typeof y === 'number') o[key] = lerp(x, y, k);
    else if (Array.isArray(x) && Array.isArray(y) && key !== 'shadow') o[key] = y.map((v: number, i: number) => lerp(x[i] as number, v, k));
    else if (typeof x === 'string' && typeof y === 'string' && /^#[0-9a-f]{6}$/i.test(x) && /^#[0-9a-f]{6}$/i.test(y)) o[key] = '#' + new THREE.Color(x).lerp(new THREE.Color(y), k).getHexString();
    else if (x instanceof THREE.Vector3 && y instanceof THREE.Vector3) o[key] = x.clone().lerp(y, k).normalize();
    else if (x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x) && !(x instanceof THREE.Vector3)) o[key] = blendObj(x, y, k);
  }
  return o;
}

// ================================================================ the film
export class Film<Who extends string = string, W extends World = World> {
  core: Core;
  scene = new THREE.Scene();
  world: W;
  /** 3D arms, legs and hands you place yourself: f.limbs.of(f.cast.who).arm(...), .mitt(...), .capped(...) */
  limbs: Limbs;
  sky = new Sky();
  cast: Record<Who, Actor>;
  /** a fixed pool: only the current place's lamps use it, so the shaders never recompile */
  private pool: THREE.PointLight[] = [];
  hemi = new THREE.HemisphereLight();
  key = new THREE.DirectionalLight('#ffffff', 1);
  fog = new THREE.FogExp2('#000000', 0.01);
  env: Record<EnvKind, THREE.Texture>;
  readonly shots: Shot<Film<Who, W>>[];
  t = 0;
  private placed = new Set<Who>();
  /** where each body stands in this frame, for the check on furniture */
  private stood = new Map<Who, { p: THREE.Vector3; low: number }>();
  private told = new Set<string>();
  private redraw = true;
  private curT = 0;
  private probeCams = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera()];
  private motes: { place: string; m: Motes }[] = [];

  constructor(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }, private readonly plan: Plan<Who, W>) {
    this.core = new Core(canvas, o);
    this.shots = plan.shots();
    for (const sh of this.shots) steady(sh);
    this.env = skyLight(this.core.renderer);
    const s = this.scene;
    s.fog = this.fog;
    s.add(this.hemi, this.key, this.key.target, this.sky.mesh);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(4096, 4096);
    this.key.shadow.bias = -0.0003;
    this.key.shadow.normalBias = 0.025;
    this.key.shadow.camera.near = 1;
    this.key.shadow.camera.far = 160;
    this.world = plan.world(s);
    this.limbs = new Limbs(s, 28, 120);
    for (let i = 0; i < 9; i++) {
      const l = new THREE.PointLight('#ffffff', 0, 0, 2);
      this.pool.push(l);
      s.add(l);
    }
    for (const place of plan.places.all) {
      if (plan.places.outside.includes(place)) continue;
      const m = new Motes(1200, 9 + this.motes.length, plan.places.origin[place].clone().add(V(-2.8, 0.3, -2.4)), plan.places.origin[place].clone().add(V(2.8, 3.3, 2.6)));
      s.add(m.points);
      this.motes.push({ place, m });
    }
    this.cast = {} as Record<Who, Actor>;
    for (const [who, spec] of Object.entries(plan.cast) as [Who, CastSpec][]) {
      const a = new Actor(spec);
      this.cast[who] = a;
      s.add(a.mesh, a.blob);
      a.hide();
    }
    this.core.collect(s);
  }

  /** The figure with its feet at p (sitting: its hips come down with it). */
  put(who: Who, p: THREE.Vector3, pose: Put): Actor {
    const a = this.cast[who], { hands, seat, kick, flip, roll, within, ...rest } = pose;
    a.place(p.x, p.y, p.z, this.core.camera, flip);
    if (roll) a.mesh.rotateZ(roll);
    const q = this.alive(who, rest);
    if (hands?.l) q.hideArms = (q.hideArms ?? 0) | 1;
    if (hands?.r) q.hideArms = (q.hideArms ?? 0) | 2;
    if (seat) q.noLegs = true;
    if (this.redraw) a.draw(q);
    this.placed.add(who);
    if (!within && Math.abs(roll ?? 0) < 0.5) this.stood.set(who, { p: p.clone(), low: seat ? a.at(0, 672).y : p.y });
    for (const s of [-1, 1] as const) {
      const hand = s < 0 ? hands?.l : hands?.r;
      if (hand) this.reach(a, q, s, hand);
      if (seat) this.leg(a, q, s, p.y - a.mesh.position.y + seat.floor, seat.fwd, kick ?? 0);
    }
    return a;
  }
  /** an arm from the shoulder to a world point, its elbow bent as far as the distance leaves room for */
  private reach(a: Actor, q: Pose, s: -1 | 1, hand: THREE.Vector3) {
    const px = a.height / 1024, from = a.at(s * 78, 502 + (q.bob ?? 0), q.lean ?? 0, 0.035), d = from.distanceTo(hand), full = 250 * px;
    const bend = Math.min(0.17, Math.sqrt(Math.max(0, (full / 2) ** 2 - (d / 2) ** 2)));
    const right = V(1, 0, 0).applyQuaternion(a.mesh.quaternion);
    const elbow = from.clone().lerp(hand, 0.5).addScaledVector(right, s * bend * 0.75).add(V(0, -bend * 0.8, 0.01));
    this.limbs.of(a).arm(from, elbow, hand, 9.5 * px, 19 * px);
  }
  private leg(a: Actor, q: Pose, s: -1 | 1, floor: number, fwd: number, kick: number) {
    const px = a.height / 1024, L = this.limbs.of(a), hip = a.at(s * 36, 672 + (q.bob ?? 0), q.lean ?? 0, 0.01);
    const k = kick * Math.max(0, Math.sin(this.curT * 11 + (s > 0 ? 0 : 2.4)));
    const knee = hip.clone().add(V(s * 0.05, 0.03 + 0.1 * k, fwd)), foot = V(knee.x + s * 0.03, floor + 0.06 + 0.42 * k, knee.z + 0.03 + 0.34 * k);
    L.tube([hip, hip.clone().lerp(knee, 0.6).add(V(0, 0.02, 0)), knee, knee.clone().lerp(foot, 0.5), foot], 9.5 * px, 9.5 * px, 'leg');
    L.shoe(foot.clone().add(V(0, 0, 0.05)), 0.085, s * 0.2);
  }
  /** Three fingers round one edge of a held phone or card (side -1: its left edge, 1: its right). Returns where the fist goes,
   *  behind it: hands: { r: f.grip('ann', phone, 1) }. Call it after the phone's set(). k: 0 = the hand is not there yet */
  grip(who: Who, held: { g: THREE.Object3D }, side: -1 | 1, y = -0.09, k = 1): THREE.Vector3 {
    const { g } = held, s = g.scale.x, q = (x: number, yy: number, z: number) => V(x, yy, z).multiplyScalar(s).applyEuler(g.rotation).add(g.position);
    if (k > 0.95) for (let i = 0; i < 3; i++) this.limbs.of(this.cast[who]).capped([q(side * 0.07, y + i * 0.036, -0.04), q(side * 0.108, y + i * 0.036, -0.012), q(side * 0.076, y + i * 0.036, 0.016)], 0.0165 * s, 0.015 * s);
    return q(side * 0.09, y + 0.03, -0.045);
  }
  /** One big hand holding a phone for a close picture of its screen (no person in the shot): the palm behind it, fingers round
   *  the left edge, the thumb's tip at [x, y, z] on the glass, in the phone's own units (0.092 = half its width, 0.17 = half its height).
   *  m: 1 his right hand, -1 his left. */
  bigHand(who: Who, phone: { g: THREE.Object3D }, tip: [number, number, number], m: -1 | 1 = 1) {
    const { g } = phone, s = g.scale.x, L = this.limbs.of(this.cast[who]), q = (x: number, y: number, z: number) => V(x * m, y, z).multiplyScalar(s).applyEuler(g.rotation).add(g.position);
    for (let i = 0; i < 4; i++) { const y = -i * 0.033; L.capped([q(-0.07, y - 0.01, -0.04), q(-0.105, y - 0.004, -0.012), q(-0.085, y, 0.013)], 0.0135 * s, 0.0125 * s); }
    L.ball(q(0.085, -0.125, -0.066), 0.048 * s);
    L.ball(q(0.116, -0.12, -0.026), 0.028 * s);
    L.tube([q(0.08, -0.125, -0.045), q(0.1, -0.165, -0.043), q(0.115, -0.2, -0.04)], 0.032 * s, 0.03 * s, 'hand');
    L.tube([q(0.112, -0.19, -0.041), q(0.13, -0.27, -0.03), q(0.17, -0.44, 0)], 0.026 * s, 0.026 * s);
    const root = q(0.116, -0.095, 0.02), end = q(...tip);
    L.tube([q(0.12, -0.125, -0.012), root, root.clone().lerp(end, 0.55).add(V(0, 0.006 * s, 0.008 * s)), end], 0.0165 * s, 0.0125 * s, 'hand');
    L.ball(end, 0.0145 * s);
  }

  hideWho(who: Who) { this.cast[who].hide(); }
  private alive(who: Who, pose: Pose): Pose {
    const T2 = this.curT;
    const ph = 1.7 * (Object.keys(this.cast).indexOf(who) + 1);
    const closed = pose.face === 'laugh' || pose.face === 'sleepy' || pose.face === 'blow';
    return {
      ...pose,
      tilt: (pose.tilt ?? 0) + 0.05 * Math.sin(T2 * 1.6 + ph) + 0.02 * Math.sin(T2 * 3.3 + 2 * ph),
      lean: (pose.lean ?? 0) + 0.02 * Math.sin(T2 * 1.05 + 3 * ph),
      bob: (pose.bob ?? 0) + 2.5 * Math.sin(T2 * 2.3 + ph),
      blink: pose.blink || (!closed && (T2 + ph * 0.61) % 3.2 < 0.09),
    };
  }

  private shotsAt(t: number): [Shot, number][] {
    const out: [Shot, number][] = [];
    const S2 = this.shots;
    for (let i = 0; i < S2.length; i++) {
      const s = S2[i];
      const inD = i > 0 ? dissolveOf(s) / 2 : 0;
      const outD = dissolveOf(S2[i + 1]) / 2;
      if (t < s.a - inD || t >= s.b + outD) continue;
      let w = 1;
      if (inD > 0 && t < s.a + inD) w = remap(t, s.a - inD, s.a + inD);
      if (outD > 0 && t > s.b - outD) w = Math.min(w, 1 - remap(t, s.b - outD, s.b + outD));
      if (w > 0.001) out.push([s, w]);
    }
    if (!out.length) out.push([S2[t < S2[0].a ? 0 : S2.length - 1], 1]);
    return out;
  }

  private setLook(look: Look, cam: Cam) {
    const s = this.scene;
    this.hemi.color.set(look.hemiSky);
    this.hemi.groundColor.set(look.hemiGround);
    this.hemi.intensity = look.hemi;
    s.environment = this.env[look.envKind];
    s.environmentIntensity = look.env;
    this.key.color.set(look.keyColor);
    this.key.intensity = look.key;
    const [cx, cz, half] = look.shadow;
    this.key.target.position.set(cx, 0, cz);
    this.key.position.set(cx, 0, cz).addScaledVector(look.keyDir, 70);
    const sc = this.key.shadow.camera;
    if (sc.right !== half) {
      sc.left = sc.bottom = -half;
      sc.right = sc.top = half;
      sc.updateProjectionMatrix();
    }
    this.fog.color.set(look.fog);
    this.fog.density = look.fogDensity;
    const u = this.sky.mat.uniforms;
    const k = look.sky;
    u.uTop.value.set(k.top);
    u.uHorizon.value.set(k.horizon);
    u.uBottom.value.set(k.bottom);
    u.uCloudCol.value.set(k.cloudCol);
    [u.uClouds.value, u.uStars.value, u.uMoon.value, u.uBands.value, u.uRanges.value] = [k.clouds, k.stars, k.moon, k.bands, 0];
    this.sky.mesh.position.copy(cam.pos);
    const w = this.world;
    const on = w.lights.filter((l) => l.place === look.place);
    if (on.length > this.pool.length) throw new Error(`${look.place} has ${on.length} lamps, the pool has ${this.pool.length}`);
    this.pool.forEach((p, i) => {
      const l = on[i];
      p.intensity = l ? l.base * look.lamp * (l.k ?? 1) : 0;
      if (!l) return;
      p.color.set(l.color);
      p.position.copy(l.pos);
      p.distance = l.dist;
    });
    for (const p of this.plan.places.all) w.groups[p].visible = p === look.place;
    for (const g of w.glows) if ('emissiveIntensity' in g.mat) (g.mat as THREE.MeshStandardMaterial).emissiveIntensity = g.base * (g.place === look.place ? Math.max(0.3, look.lamp) : 1);
    for (const sm of w.shafts) {
      const on = sm.place === look.place && look.shafts > 0;
      sm.mat.uniforms.uI.value = on ? look.shafts : 0;
      (sm.mat.uniforms.uCol.value as THREE.Color).set(look.shaftCol);
      sm.mat.uniforms.uTime.value = this.curT;
      for (const m of sm.meshes) m.visible = on;
    }
    for (const { place, m } of this.motes) {
      m.points.visible = place === look.place && look.motes > 0;
      m.mat.uniforms.uI.value = look.motes;
      m.mat.uniforms.uScale.value = this.core.H * 0.9;
      m.mat.uniforms.uTime.value = this.curT;
    }
    this.sky.mat.uniforms.uMoonDir.value.copy(look.moonSky);
    for (const wi of w.windows) {
      if (wi.place !== look.place) continue;
      wi.mat.map = look.morning > 0.5 ? wi.day : wi.night;
      wi.mat.color.setScalar(lerp(1.3, 1.0, look.morning));
    }
    for (const a of Object.values<Actor>(this.cast)) {
      (a.colorMat.uniforms.uTint.value as THREE.Color).setRGB(...look.tint);
      (a.colorMat.uniforms.uRim.value as THREE.Color).setRGB(0, 0, 0);
    }
  }

  private shutterPx(shot: Shot, t0: number, t1: number) {
    const { W: w, H } = this.core;
    const [a, b2] = this.probeCams;
    for (const [q, tt] of [[a, t0], [b2, t1]] as [THREE.PerspectiveCamera, number][]) {
      q.aspect = w / H;
      aim(q, handheld(shot.cam(tt), tt, shot.hand ?? 1));
    }
    let px = 0;
    for (const nx of [-0.8, 0, 0.8])
      for (const ny of [-0.8, 0, 0.8])
        for (const d of [2.5, 5, 15]) {
          const v = V(nx, ny, 0.5).unproject(a).sub(a.position).normalize().multiplyScalar(d).add(a.position);
          const p0 = v.clone().project(a);
          const p1 = v.clone().project(b2);
          if (Math.abs(p1.z) <= 1) px = Math.max(px, Math.hypot(((p1.x - p0.x) * w) / 2, ((p1.y - p0.y) * H) / 2));
        }
    return px;
  }

  private renderShot(shot: Shot, t: number, weight: number) {
    const bl = this.blendAt(shot, t);
    const p: Shot = { ...(shot.part ? shot.part(t) : shot), look: bl.look, aperture: bl.aperture };
    const cam = handheld(shot.cam(t), t, p.hand ?? 1);
    aim(this.core.camera, cam);
    // tells the look how the picture moves, so brush strokes and hatching move with it
    this.core.follow(shot.a, t, (q, at) => { const c = handheld(shot.cam(at), at, p.hand ?? 1); aim(q, c); return c.tgt; });
    this.placed.clear();
    this.stood.clear();
    this.limbs.reset();
    for (const l of this.world.lights) l.k = 1;
    this.plan.rest(this.world);
    this.curT = t;
    this.t = t;
    p.act?.(t, this);
    for (const k of Object.keys(this.cast) as Who[]) if (!this.placed.has(k)) this.cast[k].hide();
    this.sky.mat.uniforms.uTime.value = t;
    this.setLook(p.look, cam);
    this.scene.updateMatrixWorld();
    this.checkFurniture(shot, p.look.place, t);
    this.core.view(this.scene, weight, {
      clear: new THREE.Color(p.look.clear),
      ink: p.look.ink,
      inkFar: 60,
      bloom: p.look.bloom,
      bloomThreshold: p.look.bloomThreshold,
      focus: p.focus ? p.focus(t) : cam.pos.distanceTo(cam.tgt),
      aperture: p.aperture ?? 0,
      night: this.plan.places.outside.includes(p.look.place) && p.look.sky.stars > 0.5 ? 1 : 0,
    });
  }

  /** Says so in the render's log when somebody stands in the middle of a table (the draft reports it as a fault). */
  private checkFurniture(shot: Shot, place: string, t: number) {
    if (!this.stood.size) return;
    const solids: Solid[] = [], box = new THREE.Box3();
    this.world.groups[place].traverseVisible((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !/^(Box|Cylinder|Extrude)Geometry$/.test(m.geometry.type)) return;
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      box.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld);
      solids.push({ x0: box.min.x, x1: box.max.x, y1: box.max.y, z0: box.min.z, z1: box.max.z, round: m.geometry.type === 'CylinderGeometry' });
    });
    const o = this.plan.places.origin[place];
    for (const [who, { p, low }] of this.stood) {
      const a = this.cast[who], px = a.height / 1024, hit = insideOf({ x: p.x, z: p.z, half: 80 * px, turn: a.mesh.rotation.y, low, crown: p.y + 832 * px }, solids);
      if (!hit || this.told.has(`${shot.id} ${who}`)) continue;
      this.told.add(`${shot.id} ${who}`);
      const n = (v: number) => v.toFixed(2);
      console.warn(`[clash] ${who} stands inside the table, desk or counter at ${t.toFixed(1)} s (shot "${shot.id}"): z is ${n(p.z - o.z)}, and its top (${n(hit.y1)} high) runs from z ${n(hit.z0 - o.z)} to ${n(hit.z1 - o.z)}. Behind it is z ${n(hit.z0 - o.z - 0.05)} or less, in front of it ${n(hit.z1 - o.z + 0.15)} or more.`);
    }
  }

  private blendAt(s0: Shot, t: number): { look: Look; aperture: number } {
    const m = s0.mix ? s0.mix(t) : null;
    if (!m) {
      const x = s0.part ? s0.part(t) : s0;
      return { look: x.look, aperture: x.aperture ?? 0 };
    }
    const a = this.blendAt(m.A, t);
    const b2 = this.blendAt(m.B, t);
    return { look: blendObj(a.look, b2.look, m.k) as Look, aperture: lerp(a.aperture, b2.aperture, m.k) };
  }

  frame(t: number, fps: number, quality: number) {
    const shots = this.shotsAt(t);
    const two = shots.length === 2;
    this.core.begin();
    shots.forEach(([shot, w], li) => {
      this.core.setLayer(two ? li : 0);
      let n = quality > 0 ? shot.blur ?? 2 : 1;
      const fast = shot.shutter === undefined && quality > 0 ? smoothstep(25, 70, this.shutterPx(shot, t - 0.5 / fps, t + 0.5 / fps)) : 0;
      const shutter = Math.min(shot.shutterMax ?? 1, shot.shutter ?? lerp(0.15, 0.3, fast)) / fps;
      if (n > 1) n = Math.max(n, Math.min(24, Math.ceil(this.shutterPx(shot, t - shutter / 2, t + shutter / 2) / 5)));
      for (let s = 0; s < n; s++) {
        this.redraw = s === 0;
        this.renderShot(shot, n > 1 ? t + ((s + 0.5) / n - 0.5) * shutter : t, (two ? 1 : w) / n);
      }
    });
    this.core.setLayer(0);
    const gradeOf = (s0: Shot): Grade => {
      const m = s0.mix ? s0.mix(t) : null;
      if (m) return blendObj(gradeOf(m.A), gradeOf(m.B), m.k) as Grade;
      const s = s0.part ? s0.part(t) : s0;
      const g: Grade = { ...DEFAULT_GRADE, ...s.look.grade, ...(s.grade ? s.grade(t) : {}) };
      for (const k of ['exposure', 'gamma', 'lift', 'contrast', 'sat'] as const) g[k] = (g[k] ?? 1) * (TRIM[k] ?? 1);
      return g;
    };
    if (two) {
      const [[s0, w0], [s1, w1]] = shots;
      this.core.finish(gradeOf(s0), gradeOf(s1), w1 / Math.max(1e-6, w0 + w1));
    } else this.core.finish(gradeOf(shots[0][0]));
  }

  dispose() {
    this.core.dispose();
  }
}

