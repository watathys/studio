// The world: one three.js group holding every set, prop and sign that has been needed so far, built lazily and cached.
// Only the objects of the current shot are visible. Sets are built per (set, light) because relighting mutates them.
import * as THREE from "three";
import { Pane } from "../engine/pockyprops";
import { Stage } from "../engine/rig";
import { PROP_BUILDERS } from "./prop-builders";
import { SET_BUILDERS } from "./set-builders";
import type { ShotLayout } from "./layout";
import { SIGN_BACK_DEPTH, panePlacement } from "./sign-geometry";
import type { LightId, SetInstance } from "./types";


const SANS = "'Hiragino Sans', 'Helvetica Neue', Arial, sans-serif";

/** A wall/world sign: a backing box with its pane in front of it. The pane is a Basic (unlit) material, so it reads in dim rooms. */
export function makeSign(words: string): THREE.Group {
  const g = new THREE.Group();
  const len = Math.max(4, words.length), w = Math.min(2.8, Math.max(0.9, 0.3 + 0.075 * len)), h = 0.46;
  const back = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, h + 0.06, SIGN_BACK_DEPTH), new THREE.MeshLambertMaterial({ color: "#241726" }));
  back.castShadow = false;
  g.add(back);
  const pane = new Pane(w, h, 1024, 1.0, true);
  pane.set(words, (c, W, H) => {
    c.fillStyle = "#f6efdc"; c.fillRect(0, 0, W, H);
    c.strokeStyle = "#241726"; c.lineWidth = H * 0.05; c.strokeRect(H * 0.07, H * 0.07, W - H * 0.14, H - H * 0.14);
    let size = H * 0.5;
    c.font = `900 ${size}px ${SANS}`;
    while (c.measureText(words).width > W * 0.86 && size > 12) { size -= 4; c.font = `900 ${size}px ${SANS}`; }
    c.fillStyle = "#241726"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(words, W / 2, H / 2 + size * 0.04);
  });
  pane.mesh.position.z = panePlacement(SIGN_BACK_DEPTH);
  g.add(pane.mesh);
  return g;
}

export class World {
  readonly group = new THREE.Group();
  readonly stage = new Stage(70, 200);
  private sets = new Map<string, SetInstance>();
  private props = new Map<string, THREE.Object3D>();
  private signs = new Map<string, THREE.Group>();
  private visible = new Set<THREE.Object3D>();

  constructor(parent: THREE.Object3D) {
    parent.add(this.group, this.stage.root);
  }

  setFor(setId: string, light: LightId): SetInstance {
    const key = `${setId}|${light}`;
    let s = this.sets.get(key);
    if (!s) {
      const b = SET_BUILDERS[setId];
      if (!b) throw new Error(`lantern-pro: no builder for set "${setId}"`);
      s = b.make(light);
      s.root.visible = false;
      this.group.add(s.root);
      this.sets.set(key, s);
    }
    return s;
  }

  /** the nth instance of a world prop (a shot can hold several of the same id) */
  propFor(id: string, n: number): THREE.Object3D | undefined {
    const key = `${id}#${n}`;
    let o = this.props.get(key);
    if (!o) {
      const make = PROP_BUILDERS[id]?.make;
      if (!make) return undefined;
      o = make();
      o.visible = false;
      this.group.add(o);
      this.props.set(key, o);
    }
    return o;
  }

  signFor(words: string): THREE.Group {
    let s = this.signs.get(words);
    if (!s) { s = makeSign(words); s.visible = false; this.group.add(s); this.signs.set(words, s); }
    return s;
  }

  /** Make exactly the objects of this shot visible (and place them); everything else is hidden. */
  show(layout: ShotLayout): SetInstance {
    for (const o of this.visible) o.visible = false;
    this.visible.clear();
    const on = (o: THREE.Object3D) => { o.visible = true; this.visible.add(o); };
    const inst = this.setFor(layout.set.id, layout.light);
    on(inst.root);
    const used = new Map<string, number>();
    for (const p of layout.props) {
      if (p.def.kind === "held") continue;
      const n = used.get(p.id) ?? 0;
      used.set(p.id, n + 1);
      const o = this.propFor(p.id, n);
      if (!o) continue;
      o.position.set(p.at[0], p.at[1], p.at[2]);
      on(o);
    }
    const sign = layout.shot.text?.find((t) => t.kind === "sign");
    if (sign) {
      const s = this.signFor(sign.words);
      s.position.set(...layout.set.signAt);
      on(s);
    }
    return inst;
  }
}
