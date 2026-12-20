// What drifts through the air: snow in winter, leaves in autumn.
import * as THREE from "three";
import { clamp, hash, TAU } from "../../flat/geom";
import type { CamState } from "../camera";

const FLAKES = 420;
const LEAVES = 80;
/** The piece of air round what the lens looks at that is filled, in metres. */
const BOX = [15, 5.4, 18] as const;
/** Under a roof nothing falls: left, right, back and front edge of a floor. */
export type Roof = readonly [number, number, number, number];
/** Nothing drifts between the lens and the people: at this share of the way to what is sharp it starts to show, and at the second it is all there. */
const CLEAR = [0.93, 0.99] as const;
interface Fall { share: number; speed: number; sway: number; turn: number }

export class Air {
  readonly group = new THREE.Group();
  private snow: THREE.InstancedMesh; private leaves: THREE.InstancedMesh;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private s = new THREE.Vector3(); private p = new THREE.Vector3();
  constructor() {
    const flake = new THREE.IcosahedronGeometry(0.032, 1); // round from everywhere
    const leaf = new THREE.BufferGeometry();
    leaf.setAttribute("position", new THREE.Float32BufferAttribute([-0.06, 0, 0, 0, 0.024, 0.036, 0.066, 0, 0, -0.06, 0, 0, 0.066, 0, 0, 0, 0.024, -0.036], 3)); leaf.computeVertexNormals();
    // brighter than paper, so that a flake still shows when the lens blurs it
    this.snow = new THREE.InstancedMesh(flake, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.55, 1.7) }), FLAKES);
    this.leaves = new THREE.InstancedMesh(leaf, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), LEAVES);
    for (let i = 0; i < LEAVES; i++) this.leaves.setColorAt(i, new THREE.Color(["#c4230f", "#eab02a", "#a8500f", "#e08a1c"][i % 4]));
    for (const x of [this.snow, this.leaves]) { x.frustumCulled = false; this.group.add(x); }
  }
  pose(t: number, view: CamState, snow: number, litter: number, roofs: readonly Roof[]): void {
    this.fill(this.snow, t, view, roofs, { share: snow, speed: 0.62, sway: 0.14, turn: 0 });
    this.fill(this.leaves, t, view, roofs, { share: litter * 0.8, speed: 0.5, sway: 0.42, turn: 1 });
  }
  private fill(mesh: THREE.InstancedMesh, t: number, { pos, look: at, focus, span }: CamState, roofs: readonly Roof[], o: Fall): void {
    mesh.visible = o.share > 0.02;
    if (!mesh.visible) return;
    const d = Math.hypot(at[0] - pos[0], at[1] - pos[1], at[2] - pos[2]);
    const size = Math.min(1.15, span / 9);
    const wrap = (c: number, mid: number, size: number) => mid - size / 2 + ((((c - mid) % size) + size) % size);
    for (let i = 0; i < mesh.count; i++) {
      const r = (n: number) => hash(i, n, mesh.count);
      const x = wrap(r(2) * BOX[0] + t * 0.2 + o.sway * Math.sin(t * (0.8 + r(5)) + i), at[0], BOX[0]);
      const z = wrap(r(3) * BOX[2], at[2] - 3, BOX[2]);
      const y = BOX[1] - ((r(4) * BOX[1] + t * o.speed * (0.7 + 0.6 * r(1))) % BOX[1]);
      const inside = roofs.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
      const deep = ((x - pos[0]) * (at[0] - pos[0]) + (y - pos[1]) * (at[1] - pos[1]) + (z - pos[2]) * (at[2] - pos[2])) / (d * focus);
      const k = inside ? 0 : size * clamp((o.share - r(6)) / 0.12) * clamp((deep - CLEAR[0]) / (CLEAR[1] - CLEAR[0]));
      this.e.set(o.turn * (t * 6.8 * (r(7) - 0.5) + i), o.turn * (r(8) * TAU + t * (r(9) - 0.5) * 3), 0);
      mesh.setMatrixAt(i, this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e), this.s.setScalar(k * (0.6 + 0.8 * r(10)))));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  dispose(): void { for (const x of [this.snow, this.leaves]) { x.geometry.dispose(); (x.material as THREE.Material).dispose(); x.dispose(); } }
}
