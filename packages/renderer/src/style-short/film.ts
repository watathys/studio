// The film: draws a Plan with the style-short engine. The machinery is the Calpis / Podium kits' (looks per shot,
// 9-frame dissolves on a change of place, adaptive motion blur, handheld drift, ink, bloom, grade); what is on screen
// comes from the plan, so any shot list the planner writes can be drawn. Only the places the plan uses are built.
import * as THREE from 'three';
import { Core, DEFAULT_GRADE, type Grade } from './engine/core';
import { Actor, type CastSpec, type Pose } from './engine/cast';
import { Motes } from './engine/fx2';
import { Sky } from './engine/sky';
import { lerp, noise1, remap, smoothstep } from './engine/util';
import { lookForSet, skyLight, type EnvKind, type Look } from './looks';
import { buildWorld, type Place, type World } from './places/podium';
import { PROP_BUILDERS } from './places/props';
import { solidGroup } from './places/made';
import { TEMPO, type Cam as PlanCam } from './camera';
import type { Plan, ShotPlan } from './plan';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
interface Cam { pos: THREE.Vector3; tgt: THREE.Vector3; fov: number; roll: number }

interface Shot {
  plan: ShotPlan;
  a: number;
  b: number;
  dissolve: boolean;
  look: Look;
  cam: (t: number) => Cam;
  /** extra motion-blur subframes */
  blur: number;
}

/** motes round each room, by place: the corners of the box they drift in (local metres) */
const MOTES: Partial<Record<Place, [THREE.Vector3, THREE.Vector3]>> = {
  tire: [V(-4.4, 0.3, -3.4), V(4.4, 3.6, 7.5)],
  attic: [V(-3, 0.3, -4.3), V(3, 3.2, 4.3)],
  apt: [V(-2.1, 0.3, -2.2), V(2.1, 2.6, 2.2)],
  office: [V(-3.3, 0.3, -3.3), V(3.3, 3.0, 3.3)],
  vc: [V(-3.8, 0.3, -3.8), V(3.6, 3.0, 3.8)],
  stage: [V(-5, 0.3, -6), V(5, 6, 6)],
  hq: [V(-6, 0.3, -6), V(6, 10, 6)],
};

const MADE_MOTES: [THREE.Vector3, THREE.Vector3] = [V(-2.5, 0.3, -1.8), V(2.5, 3, 4)];

const toCam = (c: PlanCam): Cam => ({ pos: V(...c.pos), tgt: V(...c.tgt), fov: c.fov, roll: c.roll });

function handheld(c: Cam, t: number, k = 1): Cam {
  const d = c.pos.distanceTo(c.tgt);
  const a = 0.0045 * k;
  const yaw = (noise1(t * 2.4, 21) + 0.6 * noise1(t * 5.5, 22)) * a;
  const pitch = (noise1(t * 2.2, 23) + 0.6 * noise1(t * 4.7, 24)) * a * 0.8;
  const fw = c.tgt.clone().sub(c.pos).normalize();
  const r = fw.clone().cross(V(0, 1, 0)).normalize();
  const u = r.clone().cross(fw).normalize();
  return { ...c, tgt: c.tgt.clone().addScaledVector(r, yaw * d).addScaledVector(u, pitch * d), roll: c.roll + noise1(t * 1.2, 25) * 0.004 * k };
}

export class Film {
  readonly core: Core;
  readonly scene = new THREE.Scene();
  private world: World;
  private sky = new Sky();
  private hemi = new THREE.HemisphereLight();
  private key = new THREE.DirectionalLight('#ffffff', 1);
  private fog = new THREE.FogExp2('#000000', 0.01);
  private env: Record<EnvKind, THREE.Texture>;
  private shots: Shot[];
  /** one actor per cast member or extra, keyed by shot index and slot */
  private actors = new Map<string, Actor>();
  private props = new Map<string, THREE.Group>();
  private motes: { place: Place; m: Motes }[] = [];
  private readonly tempo: (typeof TEMPO)['calm'];
  private curT = 0;
  private redraw = true;
  private probeCams = [new THREE.PerspectiveCamera(), new THREE.PerspectiveCamera()];

  constructor(canvas: HTMLCanvasElement, o: { width: number; height: number; scale: number }, plan: Plan) {
    this.core = new Core(canvas, o);
    this.tempo = TEMPO[plan.pace];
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
    const places = new Set(plan.shots.map((x) => x.set.place));
    const made = [...new Map(plan.shots.filter((x) => x.set.made).map((x) => [x.set.id, x.set])).values()];
    this.world = buildWorld(s, places, made);
    const at = new Map(plan.shots.map((x) => [x.set.place, V(x.set.at, 0, 0)]));
    for (const [place, origin] of at) {
      const box = MOTES[place] ?? (made.some((x) => x.place === place && x.indoor) ? MADE_MOTES : undefined);
      if (!box) continue;
      const m = new Motes(1400, 9 + this.motes.length, origin.clone().add(box[0]), origin.clone().add(box[1]));
      s.add(m.points);
      this.motes.push({ place, m });
    }
    // actors are shared between shots by character (a canvas each is costly); extras by their spec
    const actorFor = (key: string, spec: CastSpec) => {
      if (!this.actors.has(key)) {
        const a = new Actor(spec);
        s.add(a.mesh, a.blob);
        a.hide();
        this.actors.set(key, a);
      }
    };
    plan.shots.forEach((sp, i) => {
      sp.cast.forEach((c) => actorFor(this.castKey(sp, c.slot), c.spec));
      sp.extras.forEach((x, j) => actorFor(`extra:${x.spec.seed}:${j}`, x.spec));
      sp.props.forEach((p, j) => {
        const own = p.def.made;
        const build = own ? () => solidGroup(own.solids) : PROP_BUILDERS[p.id];
        if (!build) return;
        const g = build();
        g.position.set(...p.at);
        g.visible = false;
        s.add(g);
        this.props.set(`${i}:${j}`, g);
      });
    });
    this.shots = plan.shots.map((sp) => ({
      plan: sp,
      a: sp.a,
      b: sp.b,
      dissolve: sp.dissolve,
      look: lookForSet(sp.set, sp.light),
      cam: (t: number) => toCam(sp.cam(t)),
      blur: sp.placed.shot.camera.move === 'swoop' || sp.placed.shot.camera.move === 'track' ? 4 : 2,
    }));
    this.core.collect(s);
  }

  /** the same character in two slots of one shot gets a second actor */
  private castKey(sp: ShotPlan, slot: number) {
    const c = sp.cast[slot]!;
    const twin = sp.cast.slice(0, slot).filter((x) => x.char === c.char).length;
    return `${c.char}:${twin}`;
  }

  private alive(seed: number, pose: Pose): Pose {
    const t = this.curT * this.tempo.life;
    const ph = 1.7 * ((seed % 13) + 1);
    const closed = pose.face === 'laugh' || pose.face === 'sleepy' || pose.face === 'blow';
    return {
      ...pose,
      tilt: (pose.tilt ?? 0) + 0.05 * Math.sin(t * 1.6 + ph) + 0.02 * Math.sin(t * 3.3 + 2 * ph),
      lean: (pose.lean ?? 0) + 0.02 * Math.sin(t * 1.05 + 3 * ph),
      bob: (pose.bob ?? 0) + 2.5 * Math.sin(t * 2.3 + ph),
      blink: pose.blink || (!closed && (t + ph * 0.61) % 3.2 < 0.09),
    };
  }

  /** stage one shot's people, props and board at time t (only on the first subframe are canvases redrawn) */
  private act(i: number, t: number) {
    const sp = this.shots[i]!.plan;
    const cam = this.core.camera;
    const used = new Set<Actor>();
    sp.cast.forEach((c) => {
      const a = this.actors.get(this.castKey(sp, c.slot))!;
      a.place(c.at[0], c.at[1], c.at[2], cam, false);
      if (c.lies) a.lie();
      a.own = c.own ?? null;
      a.screen = c.prop === 'phone' ? 'text' : 'dark';
      if (this.redraw) a.draw(this.alive(c.spec.seed ?? c.slot, { face: c.face, arms: c.arms, turn: c.turn, look: c.turn * 0.6, ...(c.prop ? { prop: c.prop } : {}) }));
      used.add(a);
    });
    sp.extras.forEach((x, j) => {
      const a = this.actors.get(`extra:${x.spec.seed}:${j}`)!;
      a.place(x.at[0], x.at[1], x.at[2], cam, false);
      if (this.redraw) a.draw(this.alive((x.spec.seed ?? 0) + j * 5, { face: 'neutral', arms: 'down', turn: x.turn }));
      used.add(a);
    });
    for (const a of this.actors.values()) if (!used.has(a)) a.hide();
    for (const [k, g] of this.props) g.visible = k.startsWith(`${i}:`);
    this.world.boards[sp.set.place]?.set(sp.sign);
  }

  /** Half the time place `i` takes to melt in; never so long that a short shot is all melting. */
  private half(i: number): number {
    const [p, s] = [this.shots[i - 1], this.shots[i]];
    return p && s?.dissolve ? Math.min(this.tempo.dissolve, 0.8 * Math.min(p.b - p.a, s.b - s.a)) / 2 : 0;
  }

  private shotsAt(t: number): [number, number][] {
    const out: [number, number][] = [];
    const S = this.shots;
    for (let i = 0; i < S.length; i++) {
      const s = S[i]!;
      const inD = this.half(i);
      const outD = this.half(i + 1);
      if (t < s.a - inD || t >= s.b + outD) continue;
      let w = 1;
      if (inD > 0 && t < s.a + inD) w = remap(t, s.a - inD, s.a + inD);
      if (outD > 0 && t > s.b - outD) w = Math.min(w, 1 - remap(t, s.b - outD, s.b + outD));
      if (w > 0.001) out.push([i, w]);
    }
    if (!out.length) out.push([t < (S[0]?.a ?? 0) ? 0 : S.length - 1, 1]);
    return out.slice(0, 2);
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
    this.sky.mat.uniforms.uMoonDir.value.copy(look.moonSky);
    const w = this.world;
    for (const l of w.lights) l.light.intensity = l.place === look.place ? l.base * look.lamp : 0;
    for (const g of w.glows) if ('emissiveIntensity' in g.mat) g.mat.emissiveIntensity = g.base * (g.place === look.place ? Math.max(0.3, look.lamp) : 1);
    for (const sm of w.shafts) {
      const on = sm.place === look.place && look.shafts > 0;
      sm.mat.uniforms.uI!.value = on ? look.shafts : 0;
      (sm.mat.uniforms.uCol!.value as THREE.Color).set(look.shaftCol);
      sm.mat.uniforms.uTime!.value = this.curT;
      for (const m of sm.meshes) m.visible = on;
    }
    for (const { place, m } of this.motes) {
      m.points.visible = place === look.place && look.motes > 0;
      m.mat.uniforms.uI.value = look.motes;
      m.mat.uniforms.uScale.value = this.core.H * 0.9;
      m.mat.uniforms.uTime.value = this.curT;
    }
    for (const wi of w.windows) {
      if (wi.place !== look.place) continue;
      wi.mat.map = look.morning > 0.5 ? wi.day : wi.night;
      wi.mat.color.setScalar(lerp(1.3, 1.0, look.morning));
    }
    for (const a of this.actors.values()) {
      (a.colorMat.uniforms.uTint!.value as THREE.Color).setRGB(...look.tint);
      (a.colorMat.uniforms.uRim!.value as THREE.Color).setRGB(0, 0, 0);
    }
  }

  private aim(q: THREE.PerspectiveCamera, c: Cam) {
    q.fov = c.fov;
    q.updateProjectionMatrix();
    q.position.copy(c.pos);
    q.up.set(0, 1, 0);
    q.lookAt(c.tgt);
    if (c.roll) q.rotateZ(c.roll);
    q.updateMatrixWorld();
  }

  private shutterPx(shot: Shot, t0: number, t1: number) {
    const { W: w, H } = this.core;
    const [a, b] = this.probeCams as [THREE.PerspectiveCamera, THREE.PerspectiveCamera];
    for (const [q, tt] of [[a, t0], [b, t1]] as [THREE.PerspectiveCamera, number][]) {
      q.aspect = w / H;
      this.aim(q, handheld(shot.cam(tt), tt, this.tempo.hand));
    }
    let px = 0;
    for (const nx of [-0.8, 0, 0.8])
      for (const ny of [-0.8, 0, 0.8])
        for (const d of [2.5, 5, 15]) {
          const v = V(nx, ny, 0.5).unproject(a).sub(a.position).normalize().multiplyScalar(d).add(a.position);
          const p0 = v.clone().project(a);
          const p1 = v.clone().project(b);
          if (Math.abs(p1.z) <= 1) px = Math.max(px, Math.hypot(((p1.x - p0.x) * w) / 2, ((p1.y - p0.y) * H) / 2));
        }
    return px;
  }

  private renderShot(i: number, t: number, weight: number) {
    const shot = this.shots[i]!;
    const cam = handheld(shot.cam(t), t, this.tempo.hand);
    this.aim(this.core.camera, cam);
    this.curT = t;
    this.act(i, t);
    this.sky.mat.uniforms.uTime.value = t;
    this.setLook(shot.look, cam);
    this.scene.updateMatrixWorld();
    this.core.view(this.scene, weight, {
      clear: new THREE.Color(shot.look.clear),
      ink: shot.look.ink,
      inkFar: 60,
      bloom: shot.look.bloom,
      bloomThreshold: shot.look.bloomThreshold,
      focus: cam.pos.distanceTo(cam.tgt),
      aperture: 0,
    });
  }

  private gradeOf(shot: Shot): Grade {
    const g: Grade = { ...DEFAULT_GRADE, ...shot.look.grade };
    for (const k of ['exposure', 'gamma', 'lift', 'contrast', 'sat'] as const) g[k] = (g[k] ?? 1) * (shot.look.trim[k] ?? 1);
    return g;
  }

  /** Draw the film at t seconds; quality 0 = one subframe (previews, stills), 1 = each shot's motion blur. */
  frame(t: number, fps: number, quality: number) {
    const shots = this.shotsAt(t);
    const two = shots.length === 2;
    this.core.begin();
    shots.forEach(([i, w], li) => {
      const shot = this.shots[i]!;
      this.core.setLayer(two ? li : 0);
      let n = quality > 0 ? shot.blur : 1;
      const fast = quality > 0 ? smoothstep(25, 70, this.shutterPx(shot, t - 0.5 / fps, t + 0.5 / fps)) : 0;
      const shutter = lerp(0.15, 0.3, fast) / fps;
      if (n > 1) n = Math.max(n, Math.min(24, Math.ceil(this.shutterPx(shot, t - shutter / 2, t + shutter / 2) / 5)));
      for (let s = 0; s < n; s++) {
        this.redraw = s === 0;
        this.renderShot(i, n > 1 ? t + ((s + 0.5) / n - 0.5) * shutter : t, (two ? 1 : w) / n);
      }
    });
    this.core.setLayer(0);
    if (two) {
      const [[i0, w0], [i1, w1]] = shots as [[number, number], [number, number]];
      this.core.finish(this.gradeOf(this.shots[i0]!), this.gradeOf(this.shots[i1]!), w1 / Math.max(1e-6, w0 + w1));
    } else this.core.finish(this.gradeOf(this.shots[shots[0]![0]]!));
  }

  dispose() {
    this.core.dispose();
  }
}
