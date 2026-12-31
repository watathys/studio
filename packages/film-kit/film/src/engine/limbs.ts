// Arms, legs and hands in 3D: they reach any point and hold things. A pool shared by all the places, given back at the start
// of every shot. In looks with bare ink sticks everything here is ink; in the others an arm has its owner's sleeve and skin.
import * as THREE from 'three';
import { lerp } from './util';
import { PEOPLE, PERSON, skinOf, sleeveOf, trousersOf } from './people';
import type { Actor } from './cast';

const RINGS = 28, SEG = 12;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Unlit, like the drawn people, and rounded a little by its own shade when it is not ink. */
const limbMat = () => new THREE.ShaderMaterial({
  uniforms: { uColor: { value: new THREE.Color(PEOPLE.ink) }, uRound: { value: 0 } },
  vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec3 uColor; uniform float uRound; varying vec3 vN;
    void main(){ vec3 n = normalize(vN); float l = mix(0.42, 1.08, smoothstep(0.05, 0.62, abs(n.z))) * (0.94 + 0.12 * n.y); gl_FragColor = vec4(uColor * mix(1.0, l, uRound), 1.0); }`,
  side: THREE.DoubleSide,
});

const limbNormals = () => new THREE.ShaderMaterial({
  vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 vN; void main(){ gl_FragColor = vec4(normalize(vN) * 0.5 + 0.5, ${PERSON}); }`,
  side: THREE.DoubleSide,
});

export class Limb {
  readonly m: THREE.Mesh;
  private pos: THREE.BufferAttribute;
  private nor: THREE.BufferAttribute;
  constructor(parent: THREE.Object3D, mat: THREE.Material = limbMat()) {
    const g = new THREE.BufferGeometry(), n = (RINGS + 1) * (SEG + 1) * 3, ix: number[] = [];
    this.pos = new THREE.BufferAttribute(new Float32Array(n), 3);
    this.nor = new THREE.BufferAttribute(new Float32Array(n), 3);
    for (let i = 0; i < RINGS; i++) for (let j = 0; j < SEG; j++) { const a = i * (SEG + 1) + j, b = a + SEG + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setIndex(ix);
    mat.side = THREE.DoubleSide;
    this.m = new THREE.Mesh(g, mat);
    this.m.castShadow = true;
    this.m.frustumCulled = false;
    this.m.userData.normalMaterial = limbNormals();
    this.m.visible = false;
    parent.add(this.m);
  }
  set(pts: THREE.Vector3[], r: number, r1 = r) {
    const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const P = V(), T = V(), U = V(), S = V(), D = V(), ref = V(0.31, 0.2, 0.93).normalize();
    for (let i = 0; i <= RINGS; i++) {
      const u = i / RINGS, rr = lerp(r, r1, u);
      c.getPoint(u, P); c.getTangent(u, T);
      U.copy(ref).addScaledVector(T, -ref.dot(T)).normalize(); S.copy(T).cross(U).normalize();
      for (let j = 0; j <= SEG; j++) {
        const a = (j / SEG) * Math.PI * 2, k = i * (SEG + 1) + j;
        D.copy(U).multiplyScalar(Math.cos(a)).addScaledVector(S, Math.sin(a));
        this.pos.setXYZ(k, P.x + D.x * rr, P.y + D.y * rr, P.z + D.z * rr);
        this.nor.setXYZ(k, D.x, D.y, D.z);
      }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
    this.m.visible = true;
  }
}

/** what the next limb is a part of */
type Part = 'arm' | 'leg' | 'hand' | 'shoe';
const DRESSED = PEOPLE.limbs === 'dressed';

export class Limbs {
  private limbs: Limb[] = [];
  private balls: THREE.Mesh[] = [];
  private i = 0;
  private j = 0;
  private who: Actor | null = null;
  constructor(root: THREE.Object3D, tubes = 24, balls = 96) {
    const g = new THREE.SphereGeometry(1, 18, 12);
    for (let i = 0; i < tubes; i++) this.limbs.push(new Limb(root));
    for (let i = 0; i < balls; i++) { const b = new THREE.Mesh(g, limbMat()); b.userData.normalMaterial = limbNormals(); b.castShadow = true; b.visible = false; root.add(b); this.balls.push(b); }
  }
  reset() { for (const l of this.limbs) l.m.visible = false; for (const b of this.balls) b.visible = false; this.i = this.j = 0; }
  /** whose arms and hands come next (their sleeve, their skin, the light on them) */
  of(who: Actor): this { this.who = who; return this; }

  private paint(m: THREE.Mesh, part: Part) {
    const u = (m.material as THREE.ShaderMaterial).uniforms, s = this.who?.spec;
    const stick = part === 'hand' ? PEOPLE.hand === 'ink' : part === 'shoe' ? PEOPLE.shoe === PEOPLE.ink : !DRESSED;
    const col = stick || !s ? PEOPLE.ink : part === 'hand' ? (PEOPLE.hand === 'glove' ? '#fbf8ee' : skinOf(s)) : part === 'shoe' ? PEOPLE.shoe : part === 'leg' ? trousersOf(s) : sleeveOf(s);
    (u.uColor.value as THREE.Color).set(col);
    if (this.who && !stick) (u.uColor.value as THREE.Color).multiply(this.who.colorMat.uniforms.uTint.value as THREE.Color);
    u.uRound.value = stick ? 0 : 1;
  }
  private fat(part: Part) { return part === 'hand' ? (PEOPLE.hand === 'ink' ? 1 : 1.15) : part === 'shoe' ? PEOPLE.shoeSize : DRESSED ? 1.7 : PEOPLE.stick / 18; }

  tube(pts: THREE.Vector3[], r: number, r1 = r, part: Part = 'arm') {
    const l = this.limbs[this.i++];
    if (!l) throw new Error('Limbs: more tubes in one frame than the pool holds; make the pool bigger');
    this.paint(l.m, part);
    const k = this.fat(part);
    l.set(pts, r * k, r1 * k);
  }
  /** a whole arm with its hand: the sleeve stops at the wrist, so no cloth sticks out past the fingers */
  arm(shoulder: THREE.Vector3, elbow: THREE.Vector3, hand: THREE.Vector3, r: number, handR = r * 2) {
    const back = elbow.clone().sub(hand), wrist = DRESSED ? Math.min(handR * 0.85, back.length() * 0.5) : 0;
    this.tube([shoulder, elbow, hand.clone().add(back.setLength(wrist))], r);
    this.ball(hand, handR);
  }
  ball(p: THREE.Vector3, r: number, sx = 1, sy = 1, sz = 1, rz = 0, part: Part = 'hand') {
    const b = this.balls[this.j++];
    if (!b) throw new Error('Limbs: more balls in one frame than the pool holds; make the pool bigger');
    this.paint(b, part);
    const k = r * this.fat(part);
    b.visible = true; b.position.copy(p); b.scale.set(k * sx, k * sy, k * sz); b.rotation.set(0, 0, rz);
  }
  shoe(p: THREE.Vector3, r: number, ry = 0) { this.ball(p, r, 0.8, 0.62, 1.45, 0, 'shoe'); this.balls[this.j - 1].rotation.set(0, ry, 0); }
  /** a finger: a tube with round ends */
  capped(pts: THREE.Vector3[], r: number, r1 = r) { this.tube(pts, r, r1, 'hand'); this.ball(pts[pts.length - 1], r1); this.ball(pts[0], r); }
  /** a rounded mitt: a palm at p, and one thumb over the edge it holds (dir: along the edge, thumb: over it) */
  mitt(p: THREE.Vector3, dir: THREE.Vector3, thumb: THREE.Vector3, r: number) {
    this.ball(p, r * 1.25);
    this.capped([p, p.clone().addScaledVector(dir, r).addScaledVector(thumb, r * 0.7), p.clone().addScaledVector(dir, r * 1.9).addScaledVector(thumb, r * 1.05)], r * 0.52);
  }
}
