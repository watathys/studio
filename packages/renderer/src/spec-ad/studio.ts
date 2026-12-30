// The studio of a spec ad: real objects under soft light, seen through a real lens. Every picture is the average of many,
// each with the lamp and the lens a little elsewhere. That gives soft shadows, soft edges and things out of focus.
import * as THREE from "three";
import type { AdCamera } from "@lore/shared";
import { along, clamp, mix, type Gradient } from "./motion";
import type { DrawnPart } from "./parts";
import { block, shapeOf } from "./shapes";
import { leftOf, type Drawn, type Stage } from "./stage";

const [W, H] = [1080, 1920];
/** As far as the flat things on the stage are seen from. */
export const PERSPECTIVE = 2600;
/** How wide the lens is open at blur 1. */
const LENS = 150;
const SHADOW = { map: 2048, reach: 1900, far: 9000 };
/** How large the lamp is, in radians. */
const LAMP = 0.17;
const WALL_BEHIND = 420;
const MOST_SHAPES = 500;

/** How soft something at this height is, in pixels of the stage. */
export const softness = (lift: number, camera: Required<AdCamera>): number => (camera.blur * LENS * Math.abs(lift - camera.focus) * camera.zoom) / (PERSPECTIVE - lift);

const rad = THREE.MathUtils.degToRad;
/** Evenly spread numbers that never repeat a pattern the eye sees. */
const halton = (i: number, base: number): number => { let [f, r, n] = [1, 0, i + 1]; while (n > 0) { f /= base; r += f * (n % base); n = Math.floor(n / base); } return r; };
const onDisc = (u: number, v: number): [number, number] => [Math.sqrt(u) * Math.cos(v * 2 * Math.PI), Math.sqrt(u) * Math.sin(v * 2 * Math.PI)];

const QUAD = /* glsl */ `varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const FINISH = /* glsl */ `
uniform sampler2D sum; varying vec2 v;
// Khronos neutral: keeps a company's colours what they are.
vec3 neutral(vec3 c) { float x = min(c.r, min(c.g, c.b)); float o = x < .08 ? x - 6.25 * x * x : .04; c -= o; float p = max(c.r, max(c.g, c.b)); if (p < .76) return c; float d = .24; float n = 1. - d * d / (p + d - .76); c *= n / p; float g = 1. - 1. / (.15 * (p - n) + 1.); return mix(c, vec3(n), g); }
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.)), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
void main() { vec4 s = texture2D(sum, v); if (s.a < .001) { gl_FragColor = vec4(0.); return; } gl_FragColor = vec4(srgb(neutral(s.rgb / s.a)) * s.a, s.a); }`;

/** Large soft lamps around the set: they are what gloss and metal reflect. */
function softboxes(renderer: THREE.WebGLRenderer): THREE.Texture {
  const room = new THREE.Scene();
  const lamp = (color: number, power: number, at: [number, number, number], size: [number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(...at);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  room.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), new THREE.MeshBasicMaterial({ color: 0x55585e, side: THREE.BackSide })));
  lamp(0xffffff, 7, [0, 16, 4], [16, 12]);
  lamp(0xffffff, 9, [-15, 4, 6], [3, 18]);
  lamp(0xffffff, 5, [16, 2, -2], [4, 20]);
  lamp(0xffffff, 1.6, [2, 3, 20], [16, 5]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const { texture } = pmrem.fromScene(room, 0.02);
  pmrem.dispose();
  return texture;
}

type Pass = { scene: THREE.Scene; material: THREE.ShaderMaterial };
const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, more: Partial<THREE.ShaderMaterialParameters> = {}): Pass => {
  const material = new THREE.ShaderMaterial({ vertexShader: QUAD, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...more });
  const scene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  scene.add(quad);
  return { scene, material };
};

export class Studio {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly world = new THREE.Group();
  private readonly things = new THREE.Group();
  private readonly lens = new THREE.PerspectiveCamera();
  private readonly flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly key = new THREE.DirectionalLight(0xffffff, 2.6);
  private readonly rim = new THREE.DirectionalLight(0xffffff, 0);
  private readonly ground = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000), new THREE.ShadowMaterial({ transparent: true }));
  private readonly wall = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000), new THREE.ShadowMaterial({ transparent: true }));
  private one: THREE.WebGLRenderTarget;
  private sum: THREE.WebGLRenderTarget;
  private readonly add: Pass;
  private readonly finish: Pass;
  private readonly shapes = new Map<string, THREE.BufferGeometry>();
  private readonly paints = new Map<string, THREE.Material>();

  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
    const { renderer, scene, world, key, ground, wall } = this;
    renderer.setClearColor(0, 0);
    renderer.autoClear = false;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const target = (type: THREE.TextureDataType, depthBuffer: boolean) => new THREE.WebGLRenderTarget(W, H, { type, depthBuffer });
    [this.one, this.sum] = [target(THREE.HalfFloatType, true), target(THREE.FloatType, false)];
    renderer.getContext().getExtension("EXT_float_blend");
    this.add = pass("uniform sampler2D one; uniform float weight; varying vec2 v; void main() { gl_FragColor = texture2D(one, v) * weight; }", { one: { value: this.one.texture }, weight: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.finish = pass(FINISH, { sum: { value: this.sum.texture } }, { blending: THREE.NoBlending });
    scene.environment = softboxes(renderer);
    key.castShadow = true;
    key.shadow.mapSize.set(SHADOW.map, SHADOW.map);
    key.shadow.normalBias = 4;
    key.shadow.bias = -0.0006;
    Object.assign(key.shadow.camera, { left: -SHADOW.reach, right: SHADOW.reach, top: SHADOW.reach, bottom: -SHADOW.reach, near: 100, far: SHADOW.far });
    ground.rotation.x = -Math.PI / 2;
    for (const m of [ground, wall]) m.receiveShadow = true;
    world.matrixAutoUpdate = false;
    world.add(this.things, ground, wall, key, key.target, this.rim, this.rim.target);
    scene.add(world);
  }

  private shape(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
    const known = this.shapes.get(key);
    if (known) return known;
    if (this.shapes.size > MOST_SHAPES) {
      for (const g of this.shapes.values()) g.dispose();
      this.shapes.clear();
    }
    const made = make();
    this.shapes.set(key, made);
    return made;
  }

  private paint(fill: Gradient, finish: DrawnPart["finish"] = "matte", flat = false): THREE.Material {
    const color = along(fill, 0).replace(/,[^,]*\)$/, ")").replace("rgba", "rgb");
    const key = `${color}${finish}${flat}`;
    const known = this.paints.get(key);
    if (known) return known;
    const looks: Record<NonNullable<DrawnPart["finish"]>, THREE.MeshPhysicalMaterialParameters> = {
      matte: { roughness: 0.62, clearcoat: 0.12, clearcoatRoughness: 0.6 },
      gloss: { roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06 },
      metal: { roughness: 0.26, metalness: 1 },
      glass: { roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.24, depthWrite: false },
      glow: {},
    };
    const made = finish === "glow" ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshPhysicalMaterial({ color, flatShading: flat, ...looks[finish] });
    this.paints.set(key, made);
    return made;
  }

  private mesh(geometry: THREE.BufferGeometry, material: THREE.Material, solid = true): THREE.Mesh {
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = m.receiveShadow = solid;
    return m;
  }

  /** A phone without a name: a metal frame, black glass, and a screen in the colour of the piece. */
  private phone(part: DrawnPart): THREE.Object3D {
    const [w, h, d] = part.size.map(Math.round) as [number, number, number];
    const round = part.round || w * 0.165;
    const [edge, bezel] = [w * 0.012, w * 0.036];
    const [ink, frame] = [{ from: [0.12, 0, -0.005, 1], to: [0.12, 0, -0.005, 1], angle: 0 }, { from: [0.45, 0, -0.006, 1], to: [0.45, 0, -0.006, 1], angle: 0 }] as [Gradient, Gradient];
    const g = new THREE.Group();
    const put = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => { const m = this.mesh(geometry, material); m.position.set(x, y, z); g.add(m); };
    const slab = (sw: number, sh: number, sd: number, r: number, bevel?: number) => this.shape(`b${[sw, sh, sd, r, bevel].map((n) => Math.round(n ?? -1))}`, () => block(sw, sh, sd, r, bevel));
    put(slab(w, h, d, round, d * 0.3), this.paint(frame, "metal"), 0, 0, 0);
    put(slab(w - 2 * edge, h - 2 * edge, 6, round - edge, 2), this.paint(ink, "gloss"), 0, 0, d / 2 - 1);
    put(slab(w - 2 * bezel, h - 2 * bezel, 2, round - bezel, 0), this.paint(part.fill, "glow"), 0, 0, d / 2 + 2);
    put(slab(w * 0.27, w * 0.078, 2, w * 0.039, 0), this.paint(ink, "gloss"), 0, h / 2 - bezel - w * 0.075, d / 2 + 4);
    for (const [side, y, long] of [[1, h * 0.18, h * 0.115], [-1, h * 0.25, h * 0.045], [-1, h * 0.165, h * 0.075], [-1, h * 0.07, h * 0.075]] as const) put(slab(10, long, d * 0.32, 4, 2), this.paint(frame, "metal"), (side * w) / 2, y, 0);
    return g;
  }

  private piece(part: DrawnPart, t: number): THREE.Object3D {
    const { shape, size, round, sides, there, at, turn, d, grid } = part;
    const o = shape === "phone" ? this.phone(part) : this.mesh(this.shape(JSON.stringify([shape, size.map((n) => Math.round(n * 2)), Math.round(round), sides, part.part?.toFixed(3), d, grid]), () => shapeOf(part)), this.paint(part.fill, part.finish, !!sides && sides < 24), part.finish !== "glass" && part.finish !== "glow");
    o.position.set(at[0], -at[1], at[2]);
    o.rotation.set(rad(-turn[0]), rad(turn[1]), rad(-turn[2] - (part.spin ?? 0) * t), "YXZ");
    o.scale.setScalar(there);
    return o;
  }

  private build(solids: readonly Drawn[], t: number): void {
    this.things.clear();
    for (const d of solids) {
      const g = new THREE.Group();
      g.position.set(d.x, -d.y, d.lift);
      g.rotation.set(rad(-d.turnX), rad(d.turnY), rad(-d.rotate), "YXZ");
      const pop = d.pop < 0.999 || d.pop > 1.001 ? d.pop : 1;
      g.scale.setScalar(Math.max(0.0001, d.scale * pop * leftOf(d.gone)));
      for (const p of d.parts ?? []) g.add(this.piece(p, t));
      this.things.add(g);
    }
  }

  /** The same view the flat things have, with the lens moved by `x`, `y` and still sharp at the height in focus. */
  private look(c: Required<AdCamera>, x: number, y: number, px: number, py: number): void {
    const { lens, world } = this;
    const [near, far] = [40, 14000];
    const sharp = PERSPECTIVE - c.focus * c.zoom;
    const k = near / sharp;
    const [hw, hh] = [(W / 2) * (sharp / PERSPECTIVE), (H / 2) * (sharp / PERSPECTIVE)];
    const [jx, jy] = [((px - 0.5) / W) * 2 * hw, ((py - 0.5) / H) * 2 * hh];
    lens.position.set(x, y, PERSPECTIVE);
    lens.projectionMatrix.makePerspective((-hw - x + jx) * k, (hw - x + jx) * k, (hh - y + jy) * k, (-hh - y + jy) * k, near, far);
    lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert();
    lens.updateMatrixWorld();
    const turn = (m: "makeRotationX" | "makeRotationY" | "makeRotationZ", a: number) => new THREE.Matrix4()[m](a);
    world.matrix.makeScale(c.zoom, c.zoom, c.zoom).multiply(turn("makeRotationZ", rad(-c.roll))).multiply(turn("makeRotationX", rad(-c.tiltX))).multiply(turn("makeRotationY", rad(c.tiltY))).multiply(new THREE.Matrix4().makeTranslation(-c.x, c.y, 0));
    world.updateMatrixWorld(true);
  }

  /** Draws the solids of the stage at `t`, as the average of `count` pictures. `from` keeps pictures that are laid over each other apart. */
  draw(canvas: HTMLCanvasElement, stage: Stage, t: number, { count, from }: { count: number; from: number }): void {
    const { renderer, key, rim, ground, wall, one, sum, add, finish, lens, flat, scene } = this;
    const solids = stage.at(t).filter((d) => d.parts);
    const camera = stage.camera(t);
    const { light, tint } = stage.mood(t);
    if (renderer.domElement.width !== canvas.width || renderer.domElement.height !== canvas.height) {
      renderer.setSize(canvas.width, canvas.height, false);
      for (const target of [one, sum]) target.setSize(canvas.width, canvas.height);
    }
    this.build(solids, t);
    scene.environmentIntensity = mix(0.55, 0.8, light);
    key.intensity = mix(2.3, 2.1, light);
    const floor = stage.floor(t);
    ground.position.set(540, -floor.y, 0);
    wall.position.set(540, -960, -WALL_BEHIND);
    (ground.material as THREE.ShadowMaterial).opacity = 0.36 * floor.strength;
    (wall.material as THREE.ShadowMaterial).opacity = 0.24 * (1 - floor.strength);
    ground.visible = floor.strength > 0.01;
    wall.visible = floor.strength < 0.99;
    rim.intensity = tint ? 3.2 * tint.strength * mix(1, 0.35, light) : 0;
    if (tint) rim.color.setStyle(along(tint.color, 0).replace(/,[^,]*\)$/, ")").replace("rgba", "rgb"));
    const middle = new THREE.Vector3(camera.x, -camera.y, 0);
    rim.target.position.copy(middle);
    rim.position.copy(middle).add(new THREE.Vector3(2600, 500, -1500));
    key.target.position.copy(middle);

    renderer.setRenderTarget(sum);
    renderer.clear();
    add.material.uniforms.weight!.value = 1 / count;
    for (let i = from; i < from + count; i++) {
      const [lx, ly] = onDisc(halton(i, 2), halton(i, 3));
      const [ax, ay] = onDisc(halton(i, 5), halton(i, 7));
      key.position.copy(middle).add(new THREE.Vector3(-0.5 + ax * LAMP * 2, 0.95 + ay * LAMP, 0.85 - ax * LAMP).normalize().multiplyScalar(4200));
      this.look(camera, lx * LENS * camera.blur, ly * LENS * camera.blur, halton(i, 11), halton(i, 13));
      renderer.setRenderTarget(one);
      renderer.clear();
      renderer.render(scene, lens);
      renderer.setRenderTarget(sum);
      renderer.render(add.scene, flat);
    }
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(finish.scene, flat);
    const to = canvas.getContext("2d")!;
    to.clearRect(0, 0, canvas.width, canvas.height);
    to.drawImage(renderer.domElement, 0, 0);
  }
}

/** Pictures to average: more when something is out of focus, or every edge would be seen many times. */
export const picturesFor = (camera: Required<AdCamera>): number => Math.round(mix(36, 64, clamp(camera.blur * 1.6)));

let studio: Studio | undefined;
export const theStudio = (): Studio => (studio ??= new Studio());
