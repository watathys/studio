// The cast, redrawn after a close look at the reference frames (ref 2 0:01, 0:15, 0:46; ref 4 0:03):
// - a big white round head (about a third of the figure), a thick ink outline, a soft grey shade on one side
// - a tuft of hair showing at the side, under the hat
// - the face: small upright oval eyes, short thick brows, a tiny mouth, all shifted towards where the head turns
// - a small torso in shaded, textured cloth (vests, waistcoats), stick arms and legs in ink, small black shoes
// - hats shaded like 3D objects, with a highlight
// Our own designs: no character of theirs is copied.
import { PEOPLE, PERSON, inked, featuresOf, outlineFor, skinOf, sleeveOf, trousersOf, shadeOf } from './people';
import * as THREE from 'three';
import { clamp01, rng } from './util';

export type Face = 'neutral' | 'smug' | 'determined' | 'angry' | 'laugh' | 'shock' | 'worried' | 'blow' | 'smirk' | 'sleepy' | 'smile';
export type Hat = 'flatcap' | 'tophat' | 'cap' | 'beanie' | 'none';
export type Arms = 'down' | 'hips' | 'point' | 'up' | 'lantern' | 'cross' | 'hammer' | 'blow' | 'belly' | 'flail' | 'coin' | 'shrug' | 'grope' | 'fan' | 'cough' | 'raise' | 'hang' | 'match' | 'knock' | 'hold' | 'sip' | 'offer' | 'stir' | 'batup' | 'rub' | 'reach';
/** Calpis short: what a hand holds (drawn at the right hand for hold / sip / stir, between both hands for offer) */
export type Prop = 'cup' | 'bottle' | 'bowl' | 'ladle' | 'chalk' | 'phone' | 'card' | 'cash' | 'bat' | 'flag' | 'jar' | 'spoon' | 'brush' | 'mic' | 'shoe' | 'sticks' | 'bag' | 'tool';
/** Podium short: what a held phone shows (drawn facing the viewer, a cartoon convention) */
export type Screen = 'dark' | 'star1' | 'text' | 'stars5' | 'call' | 'typing';

export interface CastSpec {
  body: string; // vest / coat
  shirt: string; // sleeves are ink; this shows at the collar
  hat: Hat;
  hatColor: string;
  hair: string;
  height?: number; // metres, feet to crown
  belly?: number; // 0..1, a wider bottom
  mustache?: boolean;
  apron?: string;
  scarf?: string;
  waistcoat?: boolean; // buttons + watch chain
  /** round 92: drawn detail on the clothes, as the reference's cast wears it (stitched vests, striped caps, a dotted scarf) */
  hatStripes?: string;
  scarfDots?: string;
  /** round 131: pink cheek ovals, as on about half of the reference's cast (ref 1 0:06: the emperor and both guards; his wall
   *  soldier at 0:42 has none) */
  blush?: boolean;
  /** Podium short: a blonde angled bob (the Karen) */
  bob?: boolean;
  /** Podium short: a tie on the shirt (suits) */
  tie?: string;
  /** Heads of different sizes and shapes give the cast personality.
   *  headW / headH scale the head (and its hat, hair and face) about the chin; headShape changes the outline. */
  headW?: number;
  headH?: number;
  headShape?: 'round' | 'egg' | 'bean' | 'square' | 'pear';
  /** hair drawn over the top of the head (hat 'none' only): a swoop with a curl, a shaggy mop, spikes, a side part, bald */
  hairStyle?: 'tuft' | 'swoop' | 'mop' | 'spiky' | 'side' | 'bald' | 'curly' | 'bun';
  /** A skin tone other than the cast's white, and ears at the sides */
  skin?: string;
  ears?: boolean;
  /** Looks that dress the arms and legs (LOOK.people.limbs 'dressed'): their colours. Left out: from the coat, and dark blue */
  sleeve?: string;
  trousers?: string;
  /** eye spacing (px, default 40) and size (scale, default 1): close-set small eyes vs wide big ones */
  eyeGap?: number;
  eyeScale?: number;
  /** the colour of the iris, in looks whose eyes have one */
  iris?: string;
  /** Octopus short: high-top sneakers in this colour ('sock' = no shoes, white socks), and a number on the jersey */
  shoes?: string;
  num?: string;
  /** Diary short: the moustache's colour, and round glasses */
  mustacheColor?: string;
  glasses?: string;
  seed?: number;
}

export interface Pose {
  face: Face;
  turn?: number; // -1..1: features shift left/right (a three-quarter head)
  look?: number; // pupils
  bob?: number; // px
  lean?: number; // radians, about the feet
  tilt?: number; // head tilt, radians
  shake?: number; // px
  arms?: Arms;
  phase?: number; // 0..1 for arm actions (hammer swing, blow)
  /** a gesture easing in: the arms go from armsFrom to arms as armsK runs 0 to 1 (round 38: arms move, never snap) */
  armsFrom?: Arms;
  armsK?: number;
  walk?: number; // walk cycle phase in cycles; undefined = standing
  blink?: boolean;
  emanata?: number; // 0..1
  soot?: number; // 0..1: blackened by the blast
  squash?: number; // vertical squash (landing), 1 = none
  lanternLit?: boolean;
  /** what's stamped on the coin of arms 'coin' (default none: a plain gold coin; the worked example's is '$', wrong
   *  for most places and centuries) */
  coinMark?: string;
  /** lip sync: a mouth shape drawn over the face's own (1 closed smile, 2 small open, 3 teeth grin, 4 "O"),
   *  so the eyes and brows keep the face's expression while the mouth talks, like the reference's speakers */
  talk?: number;
  /** cold breath: puffs drift from the mouth; the value is a clock in seconds (round 48) */
  breath?: number;
  /** Kewpie short: mayonnaise worn as hair wax, 0..1 (a whipped pompadour on top of the head) */
  mayo?: number;
  /** Calpis short: a held prop */
  prop?: Prop;
  /** Donpen short: a deep bow towards the viewer, 0..1 (the head comes down over the chest, the crown to us) */
  bow?: number;
  /** Octopus short: out of his shoes, in socks */
  barefoot?: boolean;
  /** Diary short: a child's paper crown in this colour; which arms are 3D limbs instead (1 left, 2 right); no drawn legs */
  crown?: string;
  hideArms?: number;
  noLegs?: boolean;
}

const INK = PEOPLE.ink;
const W = 512;
const H = 1024;
/** round 90: the canvas is drawn at twice its layout size. At 1x a mid shot magnified it about 2x at 1080 wide and every
 *  outline went soft (the reference's lines are crisp at 1:1); all drawing stays in the 512x1024 layout under a base scale */
const RES = 2;
const FEET = 1000;
const HEAD_R = 150;
const HEAD_Y = 318;
const T_TOP = 452;
const T_BOT = 690;

const vert = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

export class Actor {
  readonly mesh: THREE.Mesh;
  readonly blob: THREE.Mesh;
  readonly colorMat: THREE.ShaderMaterial;
  readonly normalMat: THREE.ShaderMaterial;
  private ctx: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  private cloth: CanvasPattern;
  readonly height: number;
  private last = '';

  constructor(readonly spec: CastSpec) {
    const cv = document.createElement('canvas');
    cv.width = W * RES;
    cv.height = H * RES;
    this.ctx = inked(cv.getContext('2d')!);
    this.ctx.setTransform(RES, 0, 0, RES, 0, 0);
    this.tex = new THREE.CanvasTexture(cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    this.tex.generateMipmaps = true;
    this.tex.minFilter = THREE.LinearMipmapLinearFilter;
    // the figure from feet (y 1000) to crown (y 168) is 832 px; the hat adds more above
    this.height = (spec.height ?? 1.55) * (H / (FEET - (HEAD_Y + HEAD_R - 2 * HEAD_R * (spec.headH ?? 1) * PEOPLE.head))); // feet to the crown of a scaled head
    const width = this.height * (W / H);
    const geo = new THREE.PlaneGeometry(width, this.height);
    geo.translate(0, this.height / 2 - this.height * ((H - FEET) / H), 0);
    this.colorMat = new THREE.ShaderMaterial({
      uniforms: { map: { value: this.tex }, uTint: { value: new THREE.Color(1, 1, 1) }, uRim: { value: new THREE.Color(0, 0, 0) }, uRimSide: { value: 1 } },
      vertexShader: vert,
      fragmentShader: /* glsl */ `
        uniform sampler2D map; uniform vec3 uTint; uniform vec3 uRim; uniform float uRimSide;
        varying vec2 vUv;
        void main() {
          vec4 c = texture2D(map, vUv);
          if (c.a < 0.5) discard;
          // the canvas is sRGB: the sampler hands back linear colour already
          float side = uRimSide > 0.0 ? vUv.x : 1.0 - vUv.x;
          float rim = smoothstep(0.5, 0.9, side) * 0.7 + 0.2;
          // the fire's rim light turns the near side warm without raising its brightness: added on top, it pushed
          // a white face past white and bloomed into a glare on the cheek (round 35)
          float f = uRim.r * 2.0 * rim;
          vec3 warm = vec3(1.0 + 0.3 * f, 1.0 - 0.08 * f, 1.0 - 0.45 * f);
          gl_FragColor = vec4(c.rgb * uTint * warm, 1.0);
        }`,
      side: THREE.DoubleSide,
    });
    this.normalMat = new THREE.ShaderMaterial({
      uniforms: { map: { value: this.tex } },
      vertexShader: vert,
      fragmentShader: /* glsl */ `uniform sampler2D map; varying vec2 vUv;
        void main() { if (texture2D(map, vUv).a < 0.5) discard; gl_FragColor = vec4(0.5, 0.5, 1.0, ${PERSON}); }`,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, this.colorMat);
    this.mesh.userData.normalMaterial = this.normalMat;
    this.mesh.castShadow = true;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.tex, alphaTest: 0.5 });
    const bc = document.createElement('canvas');
    bc.width = bc.height = 128;
    const b = bc.getContext('2d')!;
    const gr = b.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(10,8,14,0.5)');
    gr.addColorStop(1, 'rgba(10,8,14,0)');
    b.fillStyle = gr;
    b.fillRect(0, 0, 128, 128);
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.9, width * 0.4), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bc), transparent: true, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2;
    this.blob.layers.set(1);
    // woven cloth: fine noise and thread lines, multiplied over the clothes
    const pc = document.createElement('canvas');
    pc.width = pc.height = 64;
    const p = pc.getContext('2d')!;
    const r = rng(spec.seed ?? 7);
    for (let y = 0; y < 64; y++)
      for (let x = 0; x < 64; x++) {
        const v = 200 + Math.floor(r() * 45) + ((x + y) % 4 === 0 ? -18 : 0) + (y % 3 === 0 ? -10 : 0);
        p.fillStyle = `rgb(${v},${v},${v})`;
        p.fillRect(x, y, 1, 1);
      }
    this.cloth = this.ctx.createPattern(pc, 'repeat')!;
  }

  place(x: number, y: number, z: number, camera: THREE.Camera, flip = false) {
    this.mesh.position.set(x, y, z);
    this.blob.position.set(x, y + 0.02, z + 0.03);
    const c = camera.position;
    this.mesh.rotation.set(0, Math.atan2(c.x - x, c.z - z), 0);
    this.mesh.scale.x = flip ? -1 : 1;
    this.mesh.visible = true;
    this.blob.visible = true;
  }

  /** Diary short: a point of the drawn figure (layout px: x from the centre, y from the canvas top) in the world */
  at(px: number, py: number, lean = 0, out = 0.02) {
    const dx = px * Math.cos(lean) - (py - FEET) * Math.sin(lean);
    const dy = px * Math.sin(lean) + (py - FEET) * Math.cos(lean);
    this.mesh.updateMatrixWorld();
    return this.mesh.localToWorld(new THREE.Vector3((dx * this.height) / H, (-dy * this.height) / H, out));
  }

  hide() {
    this.mesh.visible = false;
    this.blob.visible = false;
    this.mesh.position.set(0, -500, 0);
  }

  /** round 92: stripes running up a cap's crown, clipped to it, the outline drawn again over them */
  private stripes(path: () => void, col: string, x0: number, x1: number, yb: number, yt: number) {
    const c = this.ctx;
    c.save();
    path();
    c.clip();
    c.strokeStyle = col;
    c.lineWidth = 11;
    for (let x = x0 + 18; x < x1; x += 36) {
      c.beginPath();
      c.moveTo(x, yb + 4);
      c.quadraticCurveTo(x * 0.92, (yb + yt) / 2, x * 0.6, yt);
      c.stroke();
    }
    c.restore();
    path();
    c.strokeStyle = INK;
    c.lineWidth = 13;
    c.stroke();
  }

  /** round 92: a dashed stitch line just inside a piece of clothing's edge (the reference's vests are stitched round) */
  private stitch(path: () => void, cx: number, cy: number, sx: number, sy: number) {
    const c = this.ctx;
    c.save();
    path();
    c.clip();
    c.translate(cx, cy);
    c.scale(sx, sy);
    c.translate(-cx, -cy);
    path();
    c.setLineDash([13, 11]);
    c.lineWidth = 4 / Math.min(sx, sy);
    c.strokeStyle = 'rgba(250,244,230,0.6)';
    c.stroke();
    c.restore();
  }

  /** Shaded cloth: base colour, a soft light-to-shadow gradient, the weave. */
  private fillCloth(color: string, path: () => void, x0: number, y0: number, x1: number, y1: number) {
    const c = this.ctx;
    path();
    c.fillStyle = color;
    c.fill();
    c.save();
    path();
    c.clip();
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = this.cloth;
    c.fillRect(x0, y0, x1 - x0, y1 - y0);
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.55, 'rgba(235,232,240,1)');
    g.addColorStop(1, 'rgba(150,140,165,1)');
    c.fillStyle = g;
    c.fillRect(x0, y0, x1 - x0, y1 - y0);
    c.globalCompositeOperation = 'screen';
    const hl = c.createRadialGradient(x0 + (x1 - x0) * 0.3, y0 + (y1 - y0) * 0.2, 2, x0 + (x1 - x0) * 0.3, y0 + (y1 - y0) * 0.2, (x1 - x0) * 0.6);
    hl.addColorStop(0, 'rgba(255,250,240,0.28)');
    hl.addColorStop(1, 'rgba(255,250,240,0)');
    c.fillStyle = hl;
    c.fillRect(x0, y0, x1 - x0, y1 - y0);
    c.restore();
    path();
    c.strokeStyle = INK;
    c.lineWidth = 12;
    c.stroke();
  }

  draw(p: Pose) {
    const key = JSON.stringify(p) + this.bottleWord + this.screen + this.batAngle.toFixed(2);
    if (key === this.last) return;
    this.last = key;
    const c = this.ctx;
    const s = this.spec;
    c.setTransform(RES, 0, 0, RES, 0, 0);
    c.clearRect(0, 0, W, H);
    c.save();
    c.lineJoin = 'round';
    c.lineCap = 'round';
    const squash = p.squash ?? 1;
    c.translate(W / 2 + (p.shake ?? 0), (p.bob ?? 0));
    c.translate(0, FEET);
    c.rotate(p.lean ?? 0);
    c.scale(1 / Math.sqrt(squash), squash);
    c.translate(0, -FEET);
    const soot = clamp01(p.soot ?? 0);
    const belly = s.belly ?? 0;

    // legs: ink sticks, a little bend; walking swings them
    const legX = 38 + belly * 8;
    const wk = p.walk;
    for (const side of p.noLegs ? [] : [-1, 1]) {
      let fx = side * (legX + 10);
      let fy = FEET - 14;
      let kx = side * (legX + 4);
      let ky = (T_BOT + FEET) / 2;
      if (wk !== undefined) {
        const a = Math.sin((wk + (side > 0 ? 0.5 : 0)) * Math.PI * 2);
        fx += a * 46;
        fy -= Math.max(0, -Math.cos((wk + (side > 0 ? 0.5 : 0)) * Math.PI * 2)) * 30;
        kx += a * 30 + 10;
      }
      this.limb(trousersOf(s), 40, () => {
        c.moveTo(side * legX * 0.8, T_BOT - 10);
        c.quadraticCurveTo(kx, ky, fx, fy);
      });
      const sh = p.barefoot ? 'sock' : s.shoes;
      if (sh) {
        // a high-top seen from the side, toe outwards (or a white sock)
        c.save();
        c.translate(fx, fy + 12);
        c.scale(side, 1);
        const sock = sh === 'sock';
        c.beginPath();
        c.moveTo(-22, -66);
        c.lineTo(20, -66);
        c.quadraticCurveTo(22, -40, 44, -32);
        c.quadraticCurveTo(66, -26, 64, -2);
        c.lineTo(-24, -2);
        c.closePath();
        c.fillStyle = sock ? '#f6f4ee' : sh;
        c.fill();
        c.strokeStyle = INK;
        c.lineWidth = 9;
        c.stroke();
        if (!sock) {
          c.fillStyle = '#fff6e0';
          c.beginPath();
          c.roundRect(-28, -14, 96, 16, 6);
          c.fill();
          c.lineWidth = 7;
          c.stroke();
          c.strokeStyle = '#ffffff';
          c.lineWidth = 5;
          for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(4 + i * 9, -54 + i * 11); c.lineTo(22 + i * 9, -52 + i * 9); c.stroke(); }
        }
        c.restore();
        continue;
      }
      c.fillStyle = PEOPLE.shoe;
      c.beginPath();
      c.ellipse(fx + side * 16, fy + 4 - 5 * (PEOPLE.shoeSize - 1), 36 * PEOPLE.shoeSize, 16 * PEOPLE.shoeSize, side * 0.08, 0, Math.PI * 2);
      c.fill();
      if (PEOPLE.shoe !== INK) { c.strokeStyle = INK; c.lineWidth = 8; c.stroke(); }
      c.fillStyle = 'rgba(255,255,255,0.16)';
      c.beginPath();
      c.ellipse(fx + side * 14, fy - 2, 18, 5, side * 0.08, 0, Math.PI * 2);
      c.fill();
    }

    // arms (behind or in front of the torso by pose)
    const arms = p.arms ?? 'down';
    const ph = p.phase ?? 0;
    const shY = T_TOP + 46;
    const dir = (p.turn ?? 0) < 0 ? -1 : 1;
    const handOf = (side: number, pose: Arms = arms): [number, number, number, number] => {
      // returns hand x, y and an elbow offset
      switch (pose) {
        case 'hips':
          return [side * 128, T_TOP + 150, side * 120, T_TOP + 80];
        case 'point':
          return side > 0 ? [235, shY - 70, 160, shY - 40] : [-118, T_BOT - 30, -120, T_TOP + 120];
        case 'up':
          return [side * 180, HEAD_Y - 110, side * 170, T_TOP - 20];
        case 'flail': {
          const a = Math.sin(ph * Math.PI * 2 * 3 + side) * 0.6;
          return [side * (170 + 30 * a), HEAD_Y - 60 + 80 * a, side * 160, T_TOP];
        }
        case 'lantern':
          return side > 0 ? [150, T_TOP + 60 - 90 * ph, 140, T_TOP + 120] : [-112, T_BOT - 40, -120, T_TOP + 120];
        case 'cross':
          return [side * -40, T_TOP + 110, side * 70, T_TOP + 130];
        case 'hammer': {
          const a = Math.sin(ph * Math.PI * 2);
          return side > 0 ? [150 + 40 * a, shY - 60 - 90 * a, 150, T_TOP + 40] : [-112, T_BOT - 40, -120, T_TOP + 120];
        }
        case 'knock': {
          // round 88: a hammer raised over his head and brought down in front of his vest onto a crate in front of him
          // (the blow reads against the white vest; the canvas is 512 wide, so a blow out to the side gets cut off).
          // Phase 0.25 is the hammer up, 0.75 the blow
          if (side < 0) return [-112, T_BOT - 36, -122, T_TOP + 120];
          const u = (1 - Math.sin(ph * Math.PI * 2)) / 2;
          return [125 - 60 * u, HEAD_Y - 130 + (T_BOT - 20 - (HEAD_Y - 130)) * u, 175 - 20 * u, T_TOP - 70 + 120 * u];
        }
        case 'blow':
          return side > 0 ? [80, HEAD_Y + 110, 140, T_TOP + 90] : [-112, T_BOT - 40, -120, T_TOP + 120];
        case 'belly':
          return [side * 50, T_TOP + 165, side * 115, T_TOP + 110];
        case 'coin':
          return side > 0 ? [130, T_TOP + 30, 150, T_TOP + 110] : [-60, T_TOP + 150, -115, T_TOP + 110];
        case 'shrug':
          return [side * 160, T_TOP + 20, side * 140, T_TOP + 90];
        case 'grope': {
          // feeling the way in the dark: both hands out ahead, patting the air
          const w = Math.sin(ph * Math.PI * 2 + (side === dir ? 0 : 1.7));
          return side === dir ? [dir * 225, shY - 34 + 14 * w, dir * 160, shY - 14] : [dir * 165, shY - 2 + 14 * w, dir * 40, shY + 40];
        }
        case 'fan': {
          // waving the flour away from his face; the other hand stays down
          const w = Math.sin(ph * Math.PI * 2 * 3);
          return side > 0 ? [(p.turn ?? 0) * 48 + 120 + 80 * w, HEAD_Y + 40 + 16 * Math.cos(ph * Math.PI * 2 * 6), 190, T_TOP - 10] : [-112, T_BOT - 36, -122, T_TOP + 120];
        }
        case 'match': {
          // a lit match held up, then lowered to the flour pile as phase runs 0 to 1 (round 50)
          if (side < 0) return [-118, T_BOT - 30, -120, T_TOP + 120];
          const e = Math.min(1, Math.max(0, ph));
          return [112 + 110 * e, shY + 10 + (T_BOT - 20 - (shY + 10)) * e, 170 + 30 * e, shY + 90 - 50 * e];
        }
        case 'hang':
          // the lantern lifted high to hook it on a beam (round 46)
          return side > 0 ? [200, HEAD_Y - 150, 236, shY - 90] : [-118, T_BOT - 30, -120, T_TOP + 120];
        case 'batup': {
          // Podium: a bat raised high in the right hand, the left arm pumping as he runs
          const a = Math.sin(ph * Math.PI * 2 * 2);
          return side > 0 ? [168 + 8 * a, HEAD_Y - 80 - 12 * a, 215, shY - 30] : [-150 + 30 * a, T_TOP + 40 - 30 * a, -150, T_TOP + 20];
        }
        case 'raise':
          // one hand up beside the head: making a point ("the air")
          return side < 0 ? [-215, HEAD_Y - 50, -205, T_TOP + 10] : [112, T_BOT - 36, 122, T_TOP + 120];
        case 'cough':
          return side > 0 ? [(p.turn ?? 0) * 48 + 18, HEAD_Y + 66, 150, T_TOP + 70] : [-112, T_BOT - 36, -122, T_TOP + 120];
        case 'hold':
          // Calpis: a cup or bottle held at the chest, out to the side so the vest frames it
          return side > 0 ? [128, T_TOP + 96, 168, T_TOP + 150] : [-112, T_BOT - 36, -122, T_TOP + 120];
        case 'rub': {
          // Kewpie: one hand working something into the hair, the other holding the jar at the chest
          const a = Math.sin(ph * Math.PI * 2);
          return side > 0 ? [84 + 30 * a, HEAD_Y - 128 - 6 * Math.abs(a), 236, HEAD_Y + 70] : [-140, T_TOP + 92, -178, T_TOP + 150];
        }
        case 'sip':
          // Calpis: the cup at the lips (drawn over the face like 'cough')
          return side > 0 ? [(p.turn ?? 0) * 48 + 36, HEAD_Y + 118, 160, T_TOP + 60] : [-112, T_BOT - 36, -122, T_TOP + 120];
        case 'offer':
          // Calpis: both hands forward at the chest, holding a bowl out
          return [side * 66, T_TOP + 120, side * 150, T_TOP + 140];
        case 'stir': {
          // Calpis: a ladle stirred in a circle, low in front
          const a = ph * Math.PI * 2;
          return side > 0 ? [60 + 46 * Math.cos(a), T_TOP + 150 + 14 * Math.sin(a), 170, T_TOP + 110] : [-70, T_TOP + 160, -130, T_TOP + 130];
        }
        default:
          return [side * 112, T_BOT - 36, side * 122, T_TOP + 120];
      }
    };
    const drawArm = (side: number) => {
      if ((p.hideArms ?? 0) & (side < 0 ? 1 : 2)) return;
      if (arms === 'reach' && side < 0) return; // Kewpie: that arm is a 3D one, reaching for a shelf
      let [hx, hy, ex, ey] = handOf(side);
      const k = p.armsFrom !== undefined ? clamp01(p.armsK ?? 1) : 1;
      if (k < 1) {
        const [hx0, hy0, ex0, ey0] = handOf(side, p.armsFrom);
        const e = k * k * (3 - 2 * k);
        hx = hx0 + (hx - hx0) * e;
        hy = hy0 + (hy - hy0) * e;
        ex = ex0 + (ex - ex0) * e;
        ey = ey0 + (ey - ey0) * e;
      }
      const sx = side * 82;
      this.limb(sleeveOf(s), 32, () => {
        c.moveTo(sx, shY);
        c.quadraticCurveTo(ex, ey, hx, hy);
      });
      this.hand(hx, hy, 17);
      if (side > 0 && (arms === 'lantern' || arms === 'hang') && p.lanternLit !== undefined) this.lantern(hx, hy + 12, p.lanternLit ?? false);
      if (side > 0 && arms === 'hammer') this.hammer(hx, hy, Math.sin(ph * Math.PI * 2));
      if (side > 0 && arms === 'knock') this.hammer(hx, hy, 0, -0.35 + 2.55 * ((1 - Math.sin(ph * Math.PI * 2)) / 2), 1.3);
      if (side > 0 && arms === 'coin') this.coins(hx, hy, p.coinMark ?? '');
      if (arms === 'rub') { if (side < 0 && p.prop) this.prop(p.prop, hx, hy, 'hold'); }
      else if (side > 0 && p.prop && (k > 0.5 || p.armsFrom === undefined)) this.prop(p.prop, arms === 'offer' ? 0 : hx, hy, arms);
      if (side > 0 && (arms === 'match' || (p.armsFrom === 'match' && k < 0.5))) this.match(hx, hy, arms === 'match' ? ph : 1);
    };
    // a hand at the face (fanning, coughing) is drawn over the head; the other arm hangs behind the torso
    const late = arms === 'fan' || arms === 'cough' || arms === 'hang' || arms === 'match' || arms === 'sip' || arms === 'batup' || arms === 'rub'; // 'hang' lifts the lantern over the hat brim; the match's flame rises past the face
    const front = !late && arms !== 'down' && arms !== 'point' && arms !== 'lantern' && arms !== 'hammer' && arms !== 'blow';
    if (late) drawArm(-1);
    else if (!front) {
      drawArm(-1);
      drawArm(1);
    }

    // torso: a rounded vest, wider at the bottom with a belly
    const tw = 92;
    const bw = 100 + belly * 40;
    const torso = () => {
      c.beginPath();
      c.moveTo(-tw, T_TOP + 30);
      c.quadraticCurveTo(-tw, T_TOP, -tw + 30, T_TOP);
      c.lineTo(tw - 30, T_TOP);
      c.quadraticCurveTo(tw, T_TOP, tw, T_TOP + 30);
      c.quadraticCurveTo(bw + 6, (T_TOP + T_BOT) / 2 + 30, bw - 8, T_BOT - 18);
      c.quadraticCurveTo(bw - 10, T_BOT + 4, bw - 40, T_BOT + 4);
      c.lineTo(-bw + 40, T_BOT + 4);
      c.quadraticCurveTo(-bw + 10, T_BOT + 4, -bw + 8, T_BOT - 18);
      c.quadraticCurveTo(-bw - 6, (T_TOP + T_BOT) / 2 + 30, -tw, T_TOP + 30);
      c.closePath();
    };
    this.fillCloth(s.body, torso, -bw - 10, T_TOP, bw + 10, T_BOT + 6);
    this.stitch(torso, 0, (T_TOP + T_BOT) / 2, 0.86, 0.91);
    // shirt collar and front
    c.save();
    torso();
    c.clip();
    c.fillStyle = s.shirt;
    c.beginPath();
    c.moveTo(-30, T_TOP - 4);
    c.lineTo(30, T_TOP - 4);
    c.lineTo(12, T_TOP + 120);
    c.lineTo(-12, T_TOP + 120);
    c.closePath();
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 6;
    c.stroke();
    if (s.tie) {
      c.fillStyle = s.tie;
      c.beginPath();
      c.moveTo(-10, T_TOP + 4);
      c.lineTo(10, T_TOP + 4);
      c.lineTo(14, T_TOP + 96);
      c.lineTo(0, T_TOP + 116);
      c.lineTo(-14, T_TOP + 96);
      c.closePath();
      c.fill();
      c.lineWidth = 5;
      c.stroke();
    }
    if (s.apron) {
      const ap = () => {
        c.beginPath();
        c.moveTo(-70, T_TOP + 120);
        c.lineTo(70, T_TOP + 120);
        c.lineTo(bw - 6, T_BOT + 10);
        c.lineTo(-bw + 6, T_BOT + 10);
        c.closePath();
      };
      this.fillCloth(s.apron, ap, -bw, T_TOP + 120, bw, T_BOT + 10);
      c.save();
      this.stitch(ap, 0, (T_TOP + 120 + T_BOT) / 2, 0.84, 0.86);
      c.restore();
    }
    if (s.num) {
      c.fillStyle = '#ffffff';
      c.font = '900 118px Inter';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.strokeStyle = INK;
      c.lineWidth = 14;
      c.strokeText(s.num, 0, T_TOP + 172);
      c.fillText(s.num, 0, T_TOP + 172);
    }
    // buttons, pockets, chain
    c.fillStyle = s.waistcoat ? '#e8c35a' : '#2a2026';
    for (let i = 0; i < (s.num ? 0 : 3); i++) {
      c.beginPath();
      c.arc(0, T_TOP + 140 + i * 36, 7, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 3;
      c.stroke();
    }
    if (s.waistcoat) {
      c.strokeStyle = '#f0cf6a';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(0, T_TOP + 176);
      c.quadraticCurveTo(-40, T_TOP + 215, -78, T_TOP + 168);
      c.stroke();
    } else if (!s.num) {
      c.strokeStyle = INK;
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(-70, T_TOP + 150);
      c.lineTo(-36, T_TOP + 150);
      c.stroke();
    }
    c.restore();
    if (s.scarf) {
      const sc = () => {
        c.beginPath();
        c.moveTo(-60, T_TOP - 6);
        c.quadraticCurveTo(0, T_TOP + 34, 60, T_TOP - 6);
        c.lineTo(46, T_TOP + 22);
        c.quadraticCurveTo(0, T_TOP + 56, -46, T_TOP + 22);
        c.closePath();
      };
      this.fillCloth(s.scarf, sc, -60, T_TOP - 6, 60, T_TOP + 56);
      if (s.scarfDots) {
        c.save();
        sc();
        c.clip();
        c.fillStyle = s.scarfDots;
        for (let i = 0; i < 7; i++) {
          c.beginPath();
          c.arc(-48 + i * 16, T_TOP + 8 + 14 * Math.sin(i * 1.7) + (i % 2) * 8, 4.5, 0, Math.PI * 2);
          c.fill();
        }
        c.restore();
        sc();
        c.strokeStyle = INK;
        c.lineWidth = 12;
        c.stroke();
      }
    }
    if (front) {
      drawArm(-1);
      drawArm(1);
    }

    // head
    c.save();
    const bow = p.bow ?? 0;
    c.translate(0, HEAD_Y + 175 * bow);
    c.rotate((p.tilt ?? 0) * (1 - bow));
    c.scale(1, 1 - 0.12 * bow);
    const hw = (s.headW ?? 1) * PEOPLE.head;
    const hh = (s.headH ?? 1) * PEOPLE.head;
    // scale the whole head (hat, hair, face) about the chin, so the neck stays on the body
    c.translate(0, HEAD_R);
    c.scale(hw, hh);
    c.translate(0, -HEAD_R);
    const turn = p.turn ?? 0;
    const shape = s.headShape ?? 'round';
    const headPath = () => {
      c.beginPath();
      if (shape === 'round') {
        c.arc(0, 0, HEAD_R, 0, Math.PI * 2);
        return;
      }
      for (let i = 0; i <= 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        const cx = Math.cos(a);
        const sy = Math.sin(a); // + is down (the jaw)
        let x = cx;
        let y = sy;
        if (shape === 'egg') x = cx * (0.9 + 0.12 * sy);
        else if (shape === 'pear') x = cx * (0.84 + 0.2 * Math.max(0, sy) + 0.06 * sy);
        else if (shape === 'bean') {
          x = cx * (1 + 0.08 * Math.max(0, sy) * Math.max(0, sy));
          y = sy * (sy > 0 ? 0.92 : 1.0);
        } else if (shape === 'square') {
          const e = 2 / 3.4;
          x = Math.sign(cx) * Math.pow(Math.abs(cx), e);
          y = Math.sign(sy) * Math.pow(Math.abs(sy), e) * 0.97;
        }
        if (i === 0) c.moveTo(x * HEAD_R, y * HEAD_R);
        else c.lineTo(x * HEAD_R, y * HEAD_R);
      }
      c.closePath();
    };
    if (s.ears) {
      // ears sit behind the head's outline, a little toward the back of the turn
      for (const side of [-1, 1]) {
        c.save();
        c.translate(side * (HEAD_R - 6) - turn * 14, 22);
        c.rotate(side * 0.18);
        c.beginPath();
        c.ellipse(0, 0, 30, 44, 0, 0, Math.PI * 2);
        c.fillStyle = skinOf(s);
        c.fill();
        c.strokeStyle = INK;
        c.lineWidth = 12;
        c.stroke();
        c.beginPath();
        c.ellipse(side * 4, 2, 13, 24, 0, side > 0 ? -1.2 : 1.9, side > 0 ? 1.2 : 4.3);
        c.strokeStyle = 'rgba(120,70,50,0.6)';
        c.lineWidth = 5;
        c.stroke();
        c.restore();
      }
    }
    headPath();
    c.fillStyle = skinOf(s);
    c.fill();
    // soft shade on the side away from the turn
    c.save();
    headPath();
    c.clip();
    const sg = c.createRadialGradient(turn * 60 - 20, -40, HEAD_R * 0.4, turn * 30, 0, HEAD_R * 1.15);
    sg.addColorStop(0, 'rgba(0,0,0,0)');
    sg.addColorStop(0.75, 'rgba(60,55,80,0.05)');
    sg.addColorStop(1, 'rgba(60,55,80,0.22)');
    c.fillStyle = sg;
    c.fillRect(-HEAD_R, -HEAD_R, HEAD_R * 2, HEAD_R * 2);
    // hair: a tuft at the back side, under the hat
    if (!s.bob && (s.hairStyle ?? 'tuft') === 'tuft') {
    c.fillStyle = s.hair;
    const hs = turn >= 0 ? -1 : 1;
    c.beginPath();
    c.moveTo(hs * HEAD_R, -70);
    c.quadraticCurveTo(hs * (HEAD_R - 70), -60, hs * (HEAD_R - 60), 10);
    c.quadraticCurveTo(hs * (HEAD_R - 40), 40, hs * (HEAD_R - 10), 50);
    c.lineTo(hs * (HEAD_R + 10), 60);
    c.lineTo(hs * (HEAD_R + 10), -80);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(20,16,22,0.5)';
    c.lineWidth = 4;
    c.stroke();
    }
    if (soot > 0) {
      // round 37: cartoon soot is smudges with clean skin showing through (a clean ring round the eyes, the
      // middle of the face), never a flat dark face: flat, it read as a dark-skinned face, not a burnt one
      const smudge = (x: number, y: number, rx: number, ry: number, a: number) => {
        c.save();
        c.translate(x, y);
        c.scale(1, ry / rx);
        const g = c.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx);
        g.addColorStop(0, `rgba(48,40,42,${a * soot})`);
        g.addColorStop(0.6, `rgba(48,40,42,${a * soot * 0.75})`);
        g.addColorStop(1, 'rgba(48,40,42,0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, rx, 0, Math.PI * 2);
        c.fill();
        c.restore();
      };
      const tx = turn * 48;
      smudge(tx - 10, -118, 150, 60, 0.85); // under the hat brim
      smudge(tx - 108, 46, 62, 50, 0.8); // cheeks
      smudge(tx + 104, 70, 56, 44, 0.75);
      smudge(tx + 18, 128, 70, 34, 0.8); // chin
      smudge(tx - 52, -46, 26, 16, 0.6); // a streak over one brow
      for (const [x, y, r] of [[-70, 96, 9], [64, -30, 7], [96, 6, 6], [-112, -10, 8], [30, 92, 6]]) smudge(tx + x, y, r, r, 0.95);
    }
    if (s.blush && soot < 0.5 && !PEOPLE.features) {
      // round 131: a soft pink oval low and outside each eye, wider than tall
      const tx = turn * 48;
      for (const side of [-1, 1]) {
        c.save();
        c.translate(tx + side * 72, 34);
        c.scale(1, 0.55);
        const g = c.createRadialGradient(0, 0, 2, 0, 0, 24);
        g.addColorStop(0, 'rgba(240,128,142,0.92)');
        g.addColorStop(0.6, 'rgba(240,128,142,0.65)');
        g.addColorStop(1, 'rgba(240,128,142,0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, 24, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }
    c.restore();
    headPath();
    outlineFor(c, skinOf(s));
    c.strokeStyle = INK;
    // the reference's heads carry a heavy ink line (about 5% of the head's width; strip_lipsync_0012)
    c.lineWidth = 16;
    c.stroke();
    if (s.bob) this.bobHair(turn);
    else if (s.hat === 'none' && s.hairStyle && s.hairStyle !== 'tuft') this.hairTop(s.hairStyle, turn, headPath);
    c.save();
    if (bow > 0) { headPath(); c.clip(); c.translate(0, 128 * bow); }
    featuresOf(c, () => this.face(bow > 0.4 ? { ...p, blink: true } : p, turn, 0));
    c.restore(); // ink lines stay ink: the soot is smudges now, the face stays light
    this.hat(turn, soot);
    if (p.crown) this.crown(p.crown, turn);
    if (p.mayo) this.mayo(p.mayo, turn);
    c.restore();
    if (late) drawArm(1);
    this.breath(p);
    this.emanata(p);
    c.restore();
    this.tex.needsUpdate = true;
  }

  /** what the look puts inside an eye: a bite out of it (pie), or an iris and two glints */
  private eye(x: number, y: number, rx: number, ry: number, look: number) {
    const c = this.ctx, kind = PEOPLE.eye.kind;
    if (kind === 'dot') return;
    c.save();
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    c.clip();
    if (kind === 'pie') {
      const a = look >= 0 ? -0.75 : Math.PI + 0.75;
      c.fillStyle = '#fbf8ee';
      c.beginPath();
      c.moveTo(x, y);
      c.arc(x, y, ry * 1.5, a - 0.42, a + 0.42);
      c.closePath();
      c.fill();
    } else {
      c.fillStyle = this.spec.iris ?? '#7a4a34';
      c.beginPath();
      c.ellipse(x, y + ry * 0.42, rx * 0.86, ry * 0.62, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = PEOPLE.ink;
      c.beginPath();
      c.ellipse(x, y + ry * 0.12, rx * 0.44, ry * 0.42, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.ellipse(x + rx * 0.3, y - ry * 0.42, rx * 0.36, ry * 0.26, 0, 0, Math.PI * 2);
      c.ellipse(x - rx * 0.36, y + ry * 0.42, rx * 0.17, ry * 0.13, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  /** an arm or a leg: a bare ink stick, or a sleeve or trouser leg of that width, by the look */
  private limb(color: string, w: number, path: () => void) {
    const c = this.ctx, stick = PEOPLE.limbs === 'stick';
    c.beginPath();
    path();
    if (!stick && PEOPLE.outline !== 'none') { c.strokeStyle = PEOPLE.outline === 'ink' ? INK : shadeOf(color); c.lineWidth = w + 14 * PEOPLE.line; c.stroke(); }
    c.strokeStyle = stick ? INK : color;
    c.lineWidth = stick ? PEOPLE.stick : w;
    c.stroke();
  }

  private hand(x: number, y: number, r: number) {
    const c = this.ctx, col = PEOPLE.hand === 'ink' ? INK : PEOPLE.hand === 'glove' ? '#fbf8ee' : skinOf(this.spec);
    c.fillStyle = col;
    c.beginPath();
    c.arc(x, y, PEOPLE.hand === 'ink' ? r : r * 1.35, 0, Math.PI * 2);
    c.fill();
    if (PEOPLE.hand !== 'ink') { c.strokeStyle = INK; c.lineWidth = 9; c.stroke(); }
  }

  private viseme(k: number, tx: number, soot: number) {
    const c = this.ctx;
    const line = soot > 0.5 ? '#ffffff' : INK;
    c.strokeStyle = line;
    c.lineJoin = 'round';
    if (PEOPLE.features && k !== 1) {
      // on a dark face an open mouth is one small light shape, without a rim or teeth
      c.fillStyle = PEOPLE.features;
      c.beginPath();
      if (k === 3) c.arc(tx, 60, 17, 0, Math.PI);
      else c.ellipse(tx, 68, k === 2 ? 11 : 10, k === 2 ? 8 : 14, 0, 0, Math.PI * 2);
      c.fill();
      return;
    }
    if (k === 1) {
      c.lineWidth = 7;
      c.beginPath();
      c.moveTo(tx - 20, 62);
      c.quadraticCurveTo(tx, 74, tx + 20, 62);
      c.stroke();
    } else if (k === 2) {
      c.fillStyle = '#4a1a20';
      c.beginPath();
      c.ellipse(tx, 68, 21, 11, 0, 0, Math.PI * 2);
      c.fill();
      c.save();
      c.clip();
      c.fillStyle = '#ffffff';
      c.fillRect(tx - 24, 55, 48, 7);
      c.restore();
      c.lineWidth = 6;
      c.stroke();
    } else if (k === 3) {
      // the teeth grin: a white band with tooth lines, a dark outline
      const x0 = tx - 32;
      const y0 = 54;
      const w = 64;
      const h = 28;
      c.beginPath();
      c.moveTo(x0 + 8, y0);
      c.lineTo(x0 + w - 8, y0);
      c.quadraticCurveTo(x0 + w, y0, x0 + w - 2, y0 + 10);
      c.quadraticCurveTo(x0 + w - 8, y0 + h, x0 + w / 2, y0 + h);
      c.quadraticCurveTo(x0 + 8, y0 + h, x0 + 2, y0 + 10);
      c.quadraticCurveTo(x0, y0, x0 + 8, y0);
      c.closePath();
      c.fillStyle = '#ffffff';
      c.fill();
      c.save();
      c.clip();
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(x0, y0 + h * 0.5);
      c.lineTo(x0 + w, y0 + h * 0.5);
      for (let i = 1; i < 6; i++) {
        c.moveTo(x0 + (w * i) / 6, y0);
        c.lineTo(x0 + (w * i) / 6, y0 + h);
      }
      c.stroke();
      c.restore();
      c.lineWidth = 7;
      c.stroke();
    } else {
      c.fillStyle = '#4a1a20';
      c.beginPath();
      c.ellipse(tx, 70, 15, 20, 0, 0, Math.PI * 2);
      c.fill();
      c.save();
      c.clip();
      c.fillStyle = '#e07a78';
      c.beginPath();
      c.ellipse(tx, 88, 13, 8, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
      c.lineWidth = 6;
      c.stroke();
    }
    c.strokeStyle = INK;
  }

  private face(p: Pose, turn: number, soot: number) {
    const c = this.ctx;
    const tx = turn * 48;
    const look = (p.look ?? 0) * 6;
    const ex = this.spec.eyeGap ?? 40;
    const ey = 6;
    const es = this.spec.eyeScale ?? 1;
    c.fillStyle = INK;
    c.strokeStyle = INK;
    const eyes = (rx0 = 10, ry0 = 15, lid = 0) => {
      const rx = rx0 * es;
      const ry = ry0 * es;
      for (const side of [-1, 1]) {
        const x = tx + side * ex + look;
        if (soot > 0.5) {
          c.fillStyle = '#ffffff';
          c.beginPath();
          c.ellipse(x, ey, rx + 9, ry + 8, 0, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = INK;
        }
        c.beginPath();
        if (p.blink) c.ellipse(x, ey + 4, rx + 3, 3.5, 0, 0, Math.PI * 2);
        else c.ellipse(x, ey, rx * PEOPLE.eye.w, ry * PEOPLE.eye.h, 0, 0, Math.PI * 2);
        c.fill();
        if (!p.blink) this.eye(x, ey, rx * PEOPLE.eye.w, ry * PEOPLE.eye.h, p.look ?? 0);
        if (lid > 0 && !p.blink) {
          // a heavy lid: covers the top of the eye with a straight line
          c.fillStyle = soot > 0.5 ? '#2c2628' : skinOf(this.spec);
          c.fillRect(x - rx - 3, ey - ry - 3, rx * 2 + 6, ry * 2 * lid + 3);
          c.fillStyle = INK;
          c.lineWidth = 7;
          c.beginPath();
          c.moveTo(x - rx - 8, ey - ry + ry * 2 * lid);
          c.lineTo(x + rx + 6, ey - ry + ry * 2 * lid - 2);
          c.stroke();
        }
      }
    };
    const brows = (inner: number, outer: number, y = -34, w = 11) => {
      c.lineWidth = w;
      c.strokeStyle = soot > 0.5 ? '#ffffff' : INK;
      for (const side of [-1, 1]) {
        c.beginPath();
        c.moveTo(tx + side * 20, y + inner);
        c.lineTo(tx + side * 60, y + outer);
        c.stroke();
      }
      c.strokeStyle = INK;
    };
    const mouth = (draw: () => void, w = 7) => {
      if (p.talk) return; // the viseme below replaces it
      c.lineWidth = w;
      c.strokeStyle = soot > 0.5 ? '#ffffff' : INK;
      c.beginPath();
      draw();
      c.stroke();
      c.strokeStyle = INK;
    };
    if (PEOPLE.nose) {
      // a small nose towards the turn, a shade deeper than the skin
      c.strokeStyle = shadeOf(skinOf(this.spec));
      c.lineWidth = 8;
      c.beginPath();
      c.moveTo(tx + turn * 14 - 2, 22);
      c.quadraticCurveTo(tx + turn * 14 + (turn < 0 ? -15 : 15), 38, tx + turn * 14 - 3, 40);
      c.stroke();
      c.strokeStyle = INK;
    }
    switch (p.face) {
      case 'neutral':
        eyes();
        brows(0, -2);
        mouth(() => {
          c.moveTo(tx - 14, 64);
          c.lineTo(tx + 14, 64);
        });
        break;
      case 'smug':
        eyes(10, 14, 0.45);
        brows(-2, 4, -30);
        mouth(() => {
          c.moveTo(tx - 16, 66);
          c.quadraticCurveTo(tx + 4, 70, tx + 20, 58);
        });
        break;
      case 'sleepy':
        eyes(10, 14, 0.55);
        brows(4, 4, -26);
        mouth(() => {
          c.moveTo(tx - 12, 66);
          c.lineTo(tx + 12, 66);
        });
        break;
      case 'determined':
        eyes(10, 14, 0.25);
        brows(12, -6);
        mouth(() => {
          c.moveTo(tx - 18, 66);
          c.lineTo(tx + 18, 62);
        });
        break;
      case 'smirk':
        eyes(10, 15);
        brows(2, -6);
        mouth(() => {
          c.moveTo(tx - 18, 64);
          c.quadraticCurveTo(tx + 6, 72, tx + 24, 54);
        });
        break;
      case 'smile': // Kewpie: a plain, warm smile (level brows; the smirk's slanted ones read as angry on a small face)
        eyes(10, 15);
        brows(-3, 1, -40);
        mouth(() => {
          c.moveTo(tx - 24, 58);
          c.quadraticCurveTo(tx, 80, tx + 24, 58);
        });
        break;
      case 'angry':
        eyes(10, 14);
        brows(22, -10, -36, 13);
        mouth(() => {
          c.moveTo(tx - 22, 74);
          c.quadraticCurveTo(tx, 56, tx + 22, 74);
        });
        break;
      case 'worried':
        eyes(10, 15);
        brows(-14, 6, -38);
        mouth(() => {
          c.moveTo(tx - 20, 70);
          c.bezierCurveTo(tx - 8, 60, tx + 8, 78, tx + 20, 66);
        });
        break;
      case 'laugh': {
        c.lineWidth = 9;
        c.strokeStyle = INK;
        for (const side of [-1, 1]) {
          c.beginPath();
          c.arc(tx + side * ex, ey + 10, 14, Math.PI * 1.1, Math.PI * 1.9);
          c.stroke();
        }
        brows(-6, 2, -40);
        if (PEOPLE.features) {
          // on a dark face a laugh is closed eyes and one curved line: never a big light grin
          c.lineWidth = 8;
          c.beginPath();
          c.moveTo(tx - 24, 58);
          c.quadraticCurveTo(tx, 84, tx + 24, 58);
          c.stroke();
          break;
        }
        c.fillStyle = '#4a1a20';
        c.beginPath();
        c.moveTo(tx - 40, 46);
        c.quadraticCurveTo(tx, 52, tx + 40, 46);
        c.quadraticCurveTo(tx + 34, 104, tx, 106);
        c.quadraticCurveTo(tx - 34, 104, tx - 40, 46);
        c.closePath();
        c.fill();
        c.lineWidth = 7;
        c.stroke();
        c.fillStyle = '#e07a78';
        c.beginPath();
        c.ellipse(tx, 92, 18, 9, 0, 0, Math.PI * 2);
        c.fill();
        break;
      }
      case 'shock': {
        if (PEOPLE.features) {
          // on a dark face: two bigger plain eyes and a small mouth, no white rings
          c.fillStyle = PEOPLE.features;
          for (const side of [-1, 1]) { c.beginPath(); c.ellipse(tx + side * 38 + look * 0.5, ey - 2, 12, 15, 0, 0, Math.PI * 2); c.fill(); }
          brows(-8, -2, -44);
          if (!this.spec.mustache) { c.beginPath(); c.ellipse(tx + look * 0.3, 70, 7, 9, 0, 0, Math.PI * 2); c.fill(); }
          break;
        }
        for (const side of [-1, 1]) {
          c.fillStyle = '#ffffff';
          c.beginPath();
          c.arc(tx + side * 40, ey - 2, 24, 0, Math.PI * 2);
          c.fill();
          c.lineWidth = 7;
          c.strokeStyle = INK;
          c.stroke();
          c.fillStyle = INK;
          c.beginPath();
          c.arc(tx + side * 40 + look, ey - 2, 7, 0, Math.PI * 2);
          c.fill();
        }
        brows(-8, -2, -50);
        c.fillStyle = '#4a1a20';
        c.beginPath();
        c.ellipse(tx + look * 0.3, 70, 12, 16, 0, 0, Math.PI * 2);
        c.fill();
        c.lineWidth = 6;
        c.strokeStyle = soot > 0.5 ? '#ffffff' : INK;
        c.stroke();
        break;
      }
      case 'blow': {
        eyes(9, 12, 0.3);
        brows(8, -4);
        // puffed cheeks and a small round mouth
        c.fillStyle = PEOPLE.features ? skinOf(this.spec) : PEOPLE.skin ? '#ec9a86' : '#f4d9d2';
        for (const side of [-1, 1]) {
          c.beginPath();
          c.arc(tx + side * 58, 50, 22, 0, Math.PI * 2);
          c.fill();
        }
        c.fillStyle = INK;
        c.beginPath();
        c.ellipse(tx + 22, 62, 9, 8, 0, 0, Math.PI * 2);
        c.fill();
        break;
      }
    }
    if (p.talk) this.viseme(p.talk, tx, soot);
    if (this.spec.glasses) {
      c.strokeStyle = this.spec.glasses;
      c.lineWidth = 7;
      for (const side of [-1, 1]) {
        c.beginPath();
        c.arc(tx + side * (ex + 1), ey, 31, 0, Math.PI * 2);
        c.stroke();
        c.beginPath();
        c.moveTo(tx + side * (ex + 32), ey - 6);
        c.lineTo(side * (HEAD_R - 12), ey - 16);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(tx - 9, ey - 6);
      c.lineTo(tx + 9, ey - 6);
      c.stroke();
      c.strokeStyle = INK;
    }
    if (this.spec.mustache) {
      // on a dark face it is a soft shape without a rim, in a middle tone: pale and outlined it would read as lips
      c.fillStyle = PEOPLE.features ? shadeOf(this.spec.hair) : soot > 0.5 ? '#111' : this.spec.mustacheColor ?? '#3b2a22';
      c.strokeStyle = INK;
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(tx, 44);
      c.bezierCurveTo(tx - 20, 34, tx - 46, 40, tx - 62, 30);
      c.bezierCurveTo(tx - 58, 54, tx - 26, 60, tx, 52);
      c.bezierCurveTo(tx + 26, 60, tx + 58, 54, tx + 62, 30);
      c.bezierCurveTo(tx + 46, 40, tx + 20, 34, tx, 44);
      c.closePath();
      c.fill();
      if (!PEOPLE.features) c.stroke();
    }
  }

  /** Diary short: a crown cut from coloured paper, a bit too small */
  private crown(col: string, turn: number) {
    const c = this.ctx;
    c.save();
    c.translate(turn * 20, 0);
    c.rotate(0.1);
    c.beginPath();
    c.moveTo(-86, -112);
    c.lineTo(-98, -206);
    c.lineTo(-52, -164);
    c.lineTo(-30, -214);
    c.lineTo(0, -166);
    c.lineTo(32, -214);
    c.lineTo(54, -164);
    c.lineTo(98, -206);
    c.lineTo(86, -112);
    c.quadraticCurveTo(0, -140, -86, -112);
    c.closePath();
    c.fillStyle = col;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 11;
    c.stroke();
    ['#e8443a', '#3a8ad8', '#e8443a'].forEach((k, i) => {
      c.fillStyle = k;
      c.beginPath();
      c.arc(-46 + i * 46, -146 + (i === 1 ? -4 : 2), 11, 0, Math.PI * 2);
      c.fill();
    });
    c.restore();
  }

  private hat(turn: number, soot: number) {
    const c = this.ctx;
    const s = this.spec;
    const tone = (base: string, x0: number, y0: number, x1: number, y1: number, path: () => void, gloss = 0.35) => {
      path();
      c.fillStyle = base;
      c.fill();
      c.save();
      path();
      c.clip();
      c.globalCompositeOperation = 'multiply';
      const g = c.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.6, '#d8d4e0');
      g.addColorStop(1, '#7a7090');
      c.fillStyle = g;
      c.fillRect(x0 - 10, y0 - 10, x1 - x0 + 20, y1 - y0 + 20);
      c.globalCompositeOperation = 'screen';
      const hx = x0 + (x1 - x0) * (0.32 - turn * 0.1);
      const hl = c.createRadialGradient(hx, y0 + (y1 - y0) * 0.3, 1, hx, y0 + (y1 - y0) * 0.3, (x1 - x0) * 0.35);
      hl.addColorStop(0, `rgba(255,255,255,${gloss})`);
      hl.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = hl;
      c.fillRect(x0 - 10, y0 - 10, x1 - x0 + 20, y1 - y0 + 20);
      if (soot > 0) {
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = soot * 0.7;
        c.fillStyle = '#1d1a1b';
        c.fillRect(x0 - 10, y0 - 10, x1 - x0 + 20, y1 - y0 + 20);
        c.globalAlpha = 1;
      }
      c.restore();
      path();
      c.strokeStyle = INK;
      c.lineWidth = 13;
      c.stroke();
    };
    const tilt = turn * 0.06;
    c.save();
    c.rotate(tilt);
    switch (s.hat) {
      case 'flatcap': {
        // a flat cap: a wide puffy crown with the peak to the turn side
        const crown = () => {
          c.beginPath();
          c.moveTo(-HEAD_R - 6, -48);
          c.bezierCurveTo(-HEAD_R - 10, -150, HEAD_R - 10, -175, HEAD_R + 8, -70);
          c.quadraticCurveTo(HEAD_R - 10, -36, 0, -40);
          c.quadraticCurveTo(-HEAD_R + 20, -36, -HEAD_R - 6, -48);
          c.closePath();
        };
        tone(s.hatColor, -HEAD_R, -170, HEAD_R, -36, crown, 0.25);
        if (s.hatStripes) this.stripes(crown, s.hatStripes, -HEAD_R, HEAD_R, -36, -175);
        const ps = turn >= 0 ? 1 : -1;
        const peak = () => {
          c.beginPath();
          c.moveTo(ps * 10, -48);
          c.quadraticCurveTo(ps * (HEAD_R + 30), -70, ps * (HEAD_R + 50), -40);
          c.quadraticCurveTo(ps * (HEAD_R + 10), -26, ps * 10, -38);
          c.closePath();
        };
        tone(s.hatColor, -HEAD_R, -70, HEAD_R + 50, -26, peak, 0.2);
        // a stitched seam
        c.strokeStyle = 'rgba(20,16,22,0.45)';
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(-HEAD_R + 30, -60);
        c.bezierCurveTo(-60, -150, 60, -150, HEAD_R - 20, -80);
        c.stroke();
        break;
      }
      case 'tophat': {
        const brim = () => {
          c.beginPath();
          c.ellipse(0, -HEAD_R + 40, HEAD_R + 34, 24, 0, 0, Math.PI * 2);
        };
        const body = () => {
          c.beginPath();
          c.moveTo(-96, -HEAD_R + 40);
          c.lineTo(-104, -HEAD_R - 118);
          c.quadraticCurveTo(0, -HEAD_R - 140, 104, -HEAD_R - 118);
          c.lineTo(96, -HEAD_R + 40);
          c.quadraticCurveTo(0, -HEAD_R + 60, -96, -HEAD_R + 40);
          c.closePath();
        };
        tone(s.hatColor, -HEAD_R - 34, -HEAD_R + 16, HEAD_R + 34, -HEAD_R + 64, brim, 0.3);
        tone(s.hatColor, -104, -HEAD_R - 140, 104, -HEAD_R + 50, body, 0.55);
        const band = () => {
          c.beginPath();
          c.moveTo(-97, -HEAD_R + 6);
          c.lineTo(-99, -HEAD_R - 26);
          c.quadraticCurveTo(0, -HEAD_R - 10, 99, -HEAD_R - 26);
          c.lineTo(97, -HEAD_R + 6);
          c.quadraticCurveTo(0, -HEAD_R + 26, -97, -HEAD_R + 6);
          c.closePath();
        };
        tone('#7a1f2a', -99, -HEAD_R - 30, 99, -HEAD_R + 26, band, 0.3);
        break;
      }
      case 'cap': {
        const crown = () => {
          c.beginPath();
          c.moveTo(-HEAD_R + 4, -40);
          c.bezierCurveTo(-HEAD_R + 4, -190, HEAD_R - 4, -190, HEAD_R - 4, -40);
          c.quadraticCurveTo(0, -60, -HEAD_R + 4, -40);
          c.closePath();
        };
        tone(s.hatColor, -HEAD_R, -190, HEAD_R, -40, crown, 0.3);
        if (s.hatStripes) this.stripes(crown, s.hatStripes, -HEAD_R, HEAD_R, -40, -190);
        const ps = turn >= 0 ? 1 : -1;
        const peak = () => {
          c.beginPath();
          c.ellipse(ps * 50, -44, 100, 20, ps * 0.05, 0, Math.PI * 2);
        };
        tone(s.hatColor, ps * 50 - 100, -64, ps * 50 + 100, -24, peak, 0.2);
        c.fillStyle = INK;
        c.beginPath();
        c.arc(0, -158, 12, 0, Math.PI * 2);
        c.fill();
        break;
      }
      case 'beanie': {
        const b = () => {
          c.beginPath();
          c.moveTo(-HEAD_R + 2, -40);
          c.bezierCurveTo(-HEAD_R, -200, HEAD_R, -200, HEAD_R - 2, -40);
          c.quadraticCurveTo(0, -54, -HEAD_R + 2, -40);
          c.closePath();
        };
        tone(s.hatColor, -HEAD_R, -200, HEAD_R, -40, b, 0.2);
        c.strokeStyle = 'rgba(20,16,22,0.35)';
        c.lineWidth = 5;
        for (let i = -4; i <= 4; i++) {
          c.beginPath();
          c.moveTo(i * 30, -50);
          c.lineTo(i * 26, -150);
          c.stroke();
        }
        const fold = () => {
          c.beginPath();
          c.roundRect(-HEAD_R + 2, -84, HEAD_R * 2 - 4, 44, 16);
        };
        tone(s.hatColor, -HEAD_R, -84, HEAD_R, -40, fold, 0.2);
        break;
      }
      default:
        break;
    }
    c.restore();
  }

  /** Kewpie: a whipped pompadour of mayonnaise with drips; k grows it from the scalp */
  private mayo(k: number, turn: number) {
    const c = this.ctx;
    const Rr = HEAD_R;
    const tx = turn * 26;
    const shape = () => {
      c.beginPath();
      c.moveTo(-Rr + 2, -52);
      c.bezierCurveTo(-Rr - 26, -Rr + 10, -96, -Rr - 34, -46 + tx, -Rr - 26);
      c.bezierCurveTo(-40 + tx, -Rr - 74, 34 + tx, -Rr - 84, 30 + tx, -Rr - 40);
      c.bezierCurveTo(92 + tx, -Rr - 46, Rr + 26, -Rr + 6, Rr - 2, -52);
      c.quadraticCurveTo(Rr + 6, -6, Rr - 14, -4); // a drip at the right
      c.quadraticCurveTo(Rr - 32, -8, Rr - 34, -58);
      c.quadraticCurveTo(tx + 60, -84, tx + 34, -80);
      c.quadraticCurveTo(tx + 32, -44, tx + 14, -46); // a drip over the brow
      c.quadraticCurveTo(tx - 2, -50, tx - 6, -82);
      c.quadraticCurveTo(-60 + tx, -88, -Rr + 38, -62);
      c.quadraticCurveTo(-Rr + 34, -20, -Rr + 16, -20);
      c.quadraticCurveTo(-Rr - 2, -24, -Rr + 2, -52);
      c.closePath();
    };
    c.save();
    c.translate(0, -60);
    c.scale(1, Math.max(0.05, k));
    c.translate(0, 60);
    shape();
    const g = c.createLinearGradient(-60, -Rr - 80, 70, 0);
    g.addColorStop(0, '#fff3c4');
    g.addColorStop(0.5, '#f8df8e');
    g.addColorStop(1, '#e2ba5c');
    c.fillStyle = g;
    c.fill();
    c.save();
    shape();
    c.clip();
    c.lineCap = 'round';
    for (const [dy, a, w] of [[-26, 'rgba(190,140,50,0.55)', 8], [-2, 'rgba(190,140,50,0.5)', 8], [-38, 'rgba(255,255,255,0.9)', 11]] as [number, string, number][]) {
      c.strokeStyle = a;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(-Rr + 22, -Rr + 58 + dy);
      c.bezierCurveTo(-60, -Rr + dy + 6, 40, -Rr + 44 + dy, Rr - 24, -Rr + 40 + dy);
      c.stroke();
    }
    c.restore();
    shape();
    c.strokeStyle = INK;
    c.lineWidth = 12;
    c.stroke();
    c.restore();
  }

  private match(hx: number, hy: number, ph: number) {
    const c = this.ctx;
    const e = Math.min(1, Math.max(0, ph));
    // held up, then tipped down and out towards the pile
    let dx = 0.45 * e;
    let dy = -1 + 1.9 * e;
    const n = Math.hypot(dx, dy) || 1;
    dx /= n;
    dy /= n;
    const tx = hx + dx * 96;
    const ty = hy + dy * 96;
    c.strokeStyle = INK;
    c.lineWidth = 16;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(hx, hy);
    c.lineTo(tx, ty);
    c.stroke();
    c.strokeStyle = '#e8c48a';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(hx + dx * 6, hy + dy * 6);
    c.lineTo(tx - dx * 4, ty - dy * 4);
    c.stroke();
    // the flame always points up
    const flame = (w: number, h: number, col: string, oy: number) => {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(tx, ty - h + oy);
      c.quadraticCurveTo(tx + w, ty - h * 0.25 + oy, tx, ty + w * 0.6 + oy);
      c.quadraticCurveTo(tx - w, ty - h * 0.25 + oy, tx, ty - h + oy);
      c.fill();
    };
    c.lineWidth = 6;
    flame(34, 92, INK, 0);
    flame(27, 81, '#ff8a2a', -4);
    flame(14, 48, '#ffe07a', -3);
  }

  private breath(p: Pose) {
    if (p.breath === undefined) return;
    const c = this.ctx;
    const dir = (p.turn ?? 0) >= 0 ? 1 : -1;
    const mx = (p.turn ?? 0) * 48 + dir * 34;
    // each puff is three circles: ink on all of them first, then white over all, so only the outer edge is inked
    for (let i = 0; i < 3; i++) {
      const age = (((p.breath * 0.85 + i / 3) % 1) + 1) % 1;
      const a = (1 - age) * Math.min(1, age / 0.12);
      if (a <= 0.02) continue;
      const x = mx + dir * (50 + 130 * age);
      const y = HEAD_Y + 84 - 74 * age;
      const r = 16 + 30 * age;
      const blobs: [number, number, number][] = [[x, y, r], [x + dir * r * 0.85, y - r * 0.3, r * 0.75], [x - dir * r * 0.55, y + r * 0.25, r * 0.6]];
      c.globalAlpha = a;
      c.fillStyle = INK;
      for (const [bx, by, br] of blobs) {
        c.beginPath();
        c.arc(bx, by, br + 6, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = '#f3f6ff';
      for (const [bx, by, br] of blobs) {
        c.beginPath();
        c.arc(bx, by, br, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.globalAlpha = 1;
  }

  private emanata(p: Pose) {
    const c = this.ctx;
    const k = clamp01(p.emanata ?? 0);
    if (k <= 0) return;
    outlineFor(c, '#8a5a4a');
    c.strokeStyle = INK;
    c.lineWidth = 9;
    if (p.face === 'shock' || p.face === 'angry') {
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI * 0.95 + (i / 6) * Math.PI * 0.9;
        const r0 = HEAD_R + 30;
        const r1 = r0 + 46 * k;
        c.beginPath();
        c.moveTo(Math.cos(a) * r0, HEAD_Y + Math.sin(a) * r0);
        c.lineTo(Math.cos(a) * r1, HEAD_Y + Math.sin(a) * r1);
        c.stroke();
      }
    }
    if (p.face === 'shock' || p.face === 'worried') {
      c.fillStyle = '#8fd0f5';
      const dx = (p.turn ?? 0) >= 0 ? -118 : 118;
      const dy = HEAD_Y - 44 + 26 * (1 - k);
      c.beginPath();
      c.moveTo(dx, dy - 34);
      c.quadraticCurveTo(dx + 24, dy + 6, dx, dy + 16);
      c.quadraticCurveTo(dx - 24, dy + 6, dx, dy - 34);
      c.globalAlpha = k;
      c.fill();
      c.lineWidth = 6;
      c.stroke();
      c.globalAlpha = 1;
    }
    if (p.face === 'laugh') {
      for (const side of [-1, 1])
        for (let i = 0; i < 3; i++) {
          const a = (side > 0 ? -0.45 : Math.PI + 0.45) + (i - 1) * 0.32 * side;
          const r0 = HEAD_R + 22;
          const r1 = r0 + 32 * k;
          c.beginPath();
          c.moveTo(Math.cos(a) * r0, HEAD_Y - 26 + Math.sin(a) * r0);
          c.lineTo(Math.cos(a) * r1, HEAD_Y - 26 + Math.sin(a) * r1);
          c.stroke();
        }
    }
    if (p.face === 'angry') {
      // steam puffs off the top
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.lineWidth = 6;
      for (const side of [-1, 1]) {
        const x = side * 120;
        const y = HEAD_Y - HEAD_R - 40 - 30 * k;
        c.beginPath();
        c.arc(x, y, 22 * k, 0, Math.PI * 2);
        c.arc(x + side * 26, y - 22, 16 * k, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
    }
    if (p.face === 'blow') {
      c.strokeStyle = 'rgba(255,255,255,0.95)';
      c.lineWidth = 7;
      // the puff leaves on the side he's turned to (the hook: Mole blows out the lamp on his left)
      const dir = (p.turn ?? 0) < -0.05 ? -1 : 1;
      for (let i = 0; i < 3; i++) {
        const y = HEAD_Y + 50 + (i - 1) * 22;
        c.beginPath();
        c.moveTo(dir * 110, y);
        c.lineTo(dir * (110 + 70 * k), y + (i - 1) * 10);
        c.stroke();
      }
    }
  }

  private lantern(x: number, y: number, lit: boolean) {
    const c = this.ctx;
    c.strokeStyle = INK;
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(x, y - 12);
    c.lineTo(x, y + 4);
    c.stroke();
    c.fillStyle = lit ? '#ffd98a' : '#5a5560';
    c.beginPath();
    c.roundRect(x - 26, y + 4, 52, 66, 10);
    c.fill();
    c.stroke();
    if (lit) {
      c.fillStyle = '#fff6d8';
      c.beginPath();
      c.ellipse(x, y + 40, 9, 16, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#2a2428';
    c.fillRect(x - 30, y + 2, 60, 10);
    c.fillRect(x - 30, y + 66, 60, 10);
  }

  private hammer(x: number, y: number, a: number, rot?: number, size = 1) {
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    c.rotate(rot ?? -0.6 + a * 0.9);
    c.scale(size, size);
    c.fillStyle = '#8a5a34';
    c.strokeStyle = INK;
    c.lineWidth = 6;
    c.beginPath();
    c.roundRect(-8, -90, 16, 110, 6);
    c.fill();
    c.stroke();
    c.fillStyle = '#6a6a72';
    c.beginPath();
    c.roundRect(-34, -112, 68, 30, 6);
    c.fill();
    c.stroke();
    c.restore();
  }

  /** Calpis short: held props, drawn in the cast's ink style */
  private prop(kind: Prop, x: number, y: number, arms: Arms) {
    const c = this.ctx;
    c.save();
    c.strokeStyle = INK;
    c.lineJoin = 'round';
    if (kind === 'cup') {
      // a tall glass of milky white drink with ice, held at its base
      const w = 62, h = 96, top = arms === 'sip' ? y - 40 : y - h + 10;
      c.fillStyle = 'rgba(220,235,245,0.9)';
      c.beginPath();
      c.moveTo(x - w / 2, top); c.lineTo(x + w / 2, top); c.lineTo(x + w / 2 - 6, top + h); c.lineTo(x - w / 2 + 6, top + h); c.closePath();
      c.fill();
      c.fillStyle = '#fbfaf3';
      c.beginPath();
      c.moveTo(x - w / 2 + 3, top + 16); c.lineTo(x + w / 2 - 3, top + 16); c.lineTo(x + w / 2 - 7, top + h - 4); c.lineTo(x - w / 2 + 7, top + h - 4); c.closePath();
      c.fill();
      c.fillStyle = 'rgba(200,225,240,0.95)';
      c.fillRect(x - 18, top + 20, 16, 14); c.fillRect(x + 4, top + 26, 15, 13);
      c.fillStyle = 'rgba(255,255,255,0.7)';
      c.fillRect(x - w / 2 + 8, top + 22, 7, h - 34);
      c.lineWidth = 8;
      c.beginPath();
      c.moveTo(x - w / 2, top); c.lineTo(x + w / 2, top); c.lineTo(x + w / 2 - 6, top + h); c.lineTo(x - w / 2 + 6, top + h); c.closePath();
      c.stroke();
    } else if (kind === 'bottle') {
      // a white bottle with blue polka dots and a blue cap
      const w = 54, h = 138, top = y - h + 18;
      const body = () => {
        c.beginPath();
        c.moveTo(x - 13, top); c.lineTo(x + 13, top); c.lineTo(x + 13, top + 22);
        c.quadraticCurveTo(x + w / 2, top + 34, x + w / 2, top + 50); c.lineTo(x + w / 2, top + h - 8);
        c.quadraticCurveTo(x + w / 2, top + h, x + w / 2 - 8, top + h); c.lineTo(x - w / 2 + 8, top + h);
        c.quadraticCurveTo(x - w / 2, top + h, x - w / 2, top + h - 8); c.lineTo(x - w / 2, top + 50);
        c.quadraticCurveTo(x - w / 2, top + 34, x - 13, top + 22); c.closePath();
      };
      body(); c.fillStyle = '#f8f8f4'; c.fill();
      c.save(); body(); c.clip();
      c.fillStyle = '#2f6fd0';
      for (let yy = top + 40, row = 0; yy < top + h; yy += 18, row++)
        for (let xx = x - w / 2 + (row % 2) * 9; xx < x + w / 2 + 9; xx += 18) { c.beginPath(); c.arc(xx, yy, 4.5, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = '#ffffff'; c.fillRect(x - w / 2, top + 64, w, 30);
      c.fillStyle = '#1d4fa8'; c.font = '900 15px Inter'; c.textAlign = 'center'; c.fillText(this.bottleWord, x, top + 85);
      c.restore();
      c.lineWidth = 7; body(); c.stroke();
      c.fillStyle = '#1d4fa8'; c.fillRect(x - 15, top - 14, 30, 16); c.strokeRect(x - 15, top - 14, 30, 16);
    } else if (kind === 'bowl') {
      // a wooden bowl of white milk, held out in both hands
      const cy = y - 6;
      c.fillStyle = '#9a6234';
      c.beginPath(); c.ellipse(x, cy, 92, 30, 0, 0, Math.PI); c.lineTo(x - 92, cy); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(x - 92, cy); c.quadraticCurveTo(x - 86, cy + 62, x, cy + 64); c.quadraticCurveTo(x + 86, cy + 62, x + 92, cy); c.fill();
      c.lineWidth = 8; c.stroke();
      c.fillStyle = '#fbf7ec'; c.beginPath(); c.ellipse(x, cy, 84, 22, 0, 0, Math.PI * 2); c.fill();
      c.lineWidth = 7; c.beginPath(); c.ellipse(x, cy, 92, 28, 0, 0, Math.PI * 2); c.stroke();
    } else if (kind === 'ladle') {
      c.lineWidth = 12; c.strokeStyle = '#7a4a26';
      c.beginPath(); c.moveTo(x, y); c.lineTo(x - 40, y + 240); c.stroke();
      c.strokeStyle = INK; c.lineWidth = 5; c.beginPath(); c.moveTo(x + 6, y); c.lineTo(x - 34, y + 240); c.stroke();
    } else if (kind === 'chalk') {
      c.fillStyle = '#f4f1e8'; c.lineWidth = 5; c.beginPath(); c.rect(x - 7, y - 34, 14, 30); c.fill(); c.stroke();
    } else this.extraProp(kind, x, y);
    c.restore();
  }


  /** Podium notes: hair over the top of the head, in the head's own (scaled) frame */
  /** Diary short: hair that fills the head's own outline above a hairline, so any head shape is covered to its edge */
  private cap(headPath: () => void, line: () => void) {
    const c = this.ctx;
    c.save();
    headPath();
    c.clip();
    c.beginPath();
    line();
    c.lineTo(HEAD_R + 40, -HEAD_R - 60);
    c.lineTo(-HEAD_R - 40, -HEAD_R - 60);
    c.closePath();
    c.fillStyle = this.spec.hair;
    c.fill();
    c.beginPath();
    line();
    c.strokeStyle = INK;
    c.lineWidth = 12;
    c.stroke();
    c.restore();
    headPath();
    c.strokeStyle = INK;
    c.lineWidth = 16;
    outlineFor(c, skinOf(this.spec));
    c.stroke();
    if (PEOPLE.outline !== 'self') return;
    // the hair's own edge over the head's
    c.save();
    c.beginPath();
    line();
    c.lineTo(HEAD_R + 40, -HEAD_R - 60);
    c.lineTo(-HEAD_R - 40, -HEAD_R - 60);
    c.closePath();
    c.clip();
    headPath();
    outlineFor(c, this.spec.hair);
    c.stroke();
    c.restore();
  }

  private hairTop(style: NonNullable<CastSpec['hairStyle']>, turn: number, headPath: () => void) {
    const c = this.ctx;
    const s = this.spec;
    const tx = turn * 30;
    const Rr = HEAD_R;
    if (style === 'bald') {
      c.save();
      headPath();
      c.clip();
      c.fillStyle = 'rgba(255,255,255,0.7)';
      c.beginPath();
      c.ellipse(tx - 40, -Rr + 38, 34, 14, -0.3, 0, Math.PI * 2);
      c.fill();
      // a ring of hair low round the back of the head
      c.fillStyle = s.hair;
      for (const side of [-1, 1]) {
        c.beginPath();
        c.ellipse(side * (Rr - 6), 0, 26, 56, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
      return;
    }
    const fill = (draw: () => void, clipToHead: boolean) => {
      c.save();
      if (clipToHead) {
        headPath();
        c.clip();
      }
      draw();
      c.fillStyle = s.hair;
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.28)';
      c.lineWidth = 6;
      c.stroke();
      c.restore();
      draw();
      c.strokeStyle = INK;
      c.lineWidth = clipToHead ? 0 : 12;
      if (!clipToHead) c.stroke();
    };
    if (style === 'bun') {
      // Kewpie: hair combed up into a bun (1920s Japan)
      c.fillStyle = s.hair;
      c.strokeStyle = INK;
      c.lineWidth = 12;
      c.beginPath();
      c.ellipse(tx * 0.4, -Rr - 34, 62, 46, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      this.cap(headPath, () => {
        c.moveTo(-Rr - 10, 34);
        c.quadraticCurveTo(-Rr + 14, -50, tx - 54, -84);
        c.quadraticCurveTo(tx, -104, tx + 54, -84);
        c.quadraticCurveTo(Rr - 14, -50, Rr + 10, 34);
      });
      c.strokeStyle = '#e8384a';
      c.lineWidth = 12;
      c.beginPath();
      c.moveTo(tx * 0.4 + 44, -Rr - 62);
      c.lineTo(tx * 0.4 + 84, -Rr - 34);
      c.stroke();
      return;
    }
    if (style === 'curly') {
      // Dark curls: a tall loose mop of curls on top with short sides and a few curls over the brow.
      // Outline trick: every clump is stroked fat in ink first, then all of them are filled, so only the outer edge stays.
      const R2 = rng((s.seed ?? 7) * 13 + 5);
      const clumps: [number, number, number][] = [];
      for (let i = 0; i <= 11; i++) {
        const a = Math.PI * (1.1 + 0.8 * (i / 11));
        const mid = 1 - Math.abs(i / 11 - 0.5) * 2; // 1 at the top
        clumps.push([Math.cos(a) * (Rr + 6) + tx * 0.3, Math.sin(a) * (Rr + 4 + 34 * mid) - 6, 30 + 12 * mid + R2() * 6]);
      }
      for (let i = 0; i <= 7; i++) {
        const a = Math.PI * (1.2 + 0.6 * (i / 7));
        clumps.push([Math.cos(a) * (Rr - 30) + tx * 0.4, Math.sin(a) * (Rr + 34) - 10, 34 + R2() * 8]);
      }
      // a few curls falling over the forehead (above the brows at y -34)
      for (const [x, y, r] of [[-58, -82, 24], [-18, -78, 22], [26, -84, 24], [64, -90, 22]] as [number, number, number][]) clumps.push([x + tx, y, r]);
      // the short sides
      for (const side of [-1, 1]) {
        clumps.push([side * (Rr - 10) - turn * 10, -46, 22]);
        clumps.push([side * (Rr - 4) - turn * 10, -14, 15]);
      }
      const all = (dr: number) => {
        c.beginPath();
        c.ellipse(tx * 0.4, -Rr * 0.72, Rr * 0.9 + dr, Rr * 0.34 + dr, 0, 0, Math.PI * 2);
        for (const [x, y, r] of clumps) {
          c.moveTo(x + r + dr, y);
          c.arc(x, y, r + dr, 0, Math.PI * 2);
        }
      };
      all(9);
      c.fillStyle = INK;
      c.fill();
      all(0);
      c.fillStyle = s.hair;
      c.fill();
      // curl highlights: little open loops
      c.strokeStyle = 'rgba(96,70,54,0.7)';
      c.lineWidth = 4;
      c.lineCap = 'round';
      for (const [k, [x, y, r]] of clumps.entries()) {
        if (r < 18 || k % 2) continue;
        c.beginPath();
        c.arc(x - r * 0.15, y - r * 0.1, r * 0.48, Math.PI * (0.9 + R2() * 0.3), Math.PI * (1.9 + R2() * 0.4));
        c.stroke();
      }
      c.lineCap = 'butt';
    } else if (style === 'swoop') {
      // a big swept quiff with a curl at the front, like a teen cashier's
      fill(() => {
        c.beginPath();
        c.moveTo(-Rr - 4, -10);
        c.bezierCurveTo(-Rr - 10, -Rr - 40, tx - 30, -Rr - 70, tx + 20, -Rr - 66);
        c.bezierCurveTo(tx + 70, -Rr - 90, tx + 110, -Rr - 40, tx + 70, -Rr - 30);
        c.bezierCurveTo(tx + 120, -Rr - 30, Rr + 10, -90, Rr + 4, -10);
        c.quadraticCurveTo(Rr - 20, -70, tx + 60, -62);
        c.quadraticCurveTo(tx, -48, tx - 50, -66);
        c.quadraticCurveTo(-Rr + 30, -80, -Rr - 4, -10);
        c.closePath();
      }, false);
      c.strokeStyle = 'rgba(40,24,14,0.45)';
      c.lineWidth = 5;
      for (const k of [-60, -10, 40]) {
        c.beginPath();
        c.moveTo(tx + k - 40, -Rr + 10);
        c.quadraticCurveTo(tx + k, -Rr - 30, tx + k + 50, -Rr - 10);
        c.stroke();
      }
    } else if (style === 'mop') {
      // a shaggy mop with a jagged fringe over the brows' top
      fill(() => {
        c.beginPath();
        c.moveTo(-Rr - 8, 20);
        c.bezierCurveTo(-Rr - 20, -Rr - 30, Rr + 20, -Rr - 30, Rr + 8, 20);
        for (let i = 0; i <= 10; i++) {
          const x = Rr + 8 - (i / 10) * (2 * Rr + 16);
          const y = (i % 2 ? -50 : -78) + (Math.abs(x) > Rr - 30 ? 60 : 0);
          c.lineTo(x, y);
        }
        c.closePath();
      }, false);
    } else if (style === 'spiky') {
      fill(() => {
        c.beginPath();
        c.moveTo(-Rr + 6, -60);
        for (let i = 0; i <= 8; i++) {
          const a = Math.PI + (i / 8) * Math.PI;
          const r = i % 2 ? Rr + 46 : Rr - 4;
          c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.95 - 10);
        }
        c.lineTo(Rr - 6, -60);
        c.quadraticCurveTo(0, -84, -Rr + 6, -60);
        c.closePath();
      }, false);
    } else if (style === 'side') {
      // a neat side part, combed over
      this.cap(headPath, () => {
        c.moveTo(-Rr - 6, 0);
        c.quadraticCurveTo(-Rr + 20, -70, tx - 70, -96);
        c.quadraticCurveTo(tx - 50, -66, tx + 50, -72);
        c.quadraticCurveTo(Rr - 10, -70, Rr + 6, 0);
      });
      c.strokeStyle = 'rgba(20,16,22,0.6)';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(tx - 70, -96);
      c.quadraticCurveTo(tx - 50, -Rr + 10, tx - 40, -Rr - 6);
      c.stroke();
    }
  }

  /** Podium short: the Karen's angled blonde bob, longer at the front side, a swept fringe above the brows, dark roots */
  private bobHair(turn: number) {
    const c = this.ctx;
    const R0 = HEAD_R;
    const tx = turn * 30;
    const shape = () => {
      c.beginPath();
      c.moveTo(-R0 - 20, 70);
      c.quadraticCurveTo(-R0 - 34, -60, -R0 + 10, -R0 + 6);
      c.quadraticCurveTo(tx - 10, -R0 - 40, R0 - 6, -R0 + 2);
      c.quadraticCurveTo(R0 + 36, -60, R0 + 24, 118);
      c.lineTo(R0 - 26, 128);
      c.quadraticCurveTo(R0 - 18, 20, R0 - 46, -40);
      // the swept fringe, clear of the brows (brows sit at y -34)
      c.quadraticCurveTo(tx + 30, -58, tx - 40, -64);
      c.quadraticCurveTo(-R0 + 30, -56, -R0 + 26, 10);
      c.quadraticCurveTo(-R0 + 22, 50, -R0 + 6, 74);
      c.closePath();
    };
    shape();
    const g = c.createLinearGradient(0, -R0 - 30, 0, 130);
    g.addColorStop(0, '#6a4a2a');
    g.addColorStop(0.16, '#e6c264');
    g.addColorStop(1, '#f2d98a');
    c.fillStyle = g;
    c.fill();
    c.save();
    shape();
    c.clip();
    c.strokeStyle = 'rgba(255,246,210,0.75)';
    c.lineWidth = 7;
    for (const x of [-110, -60, 40, 95, 130]) {
      c.beginPath();
      c.moveTo(x, -R0);
      c.quadraticCurveTo(x * 1.08, 0, x * 1.02, 110);
      c.stroke();
    }
    c.strokeStyle = 'rgba(150,104,40,0.55)';
    c.lineWidth = 5;
    for (const x of [-130, -85, 70, 115]) {
      c.beginPath();
      c.moveTo(x, -R0 + 10);
      c.quadraticCurveTo(x * 1.06, 0, x, 110);
      c.stroke();
    }
    c.restore();
    shape();
    c.strokeStyle = INK;
    c.lineWidth = 12;
    c.stroke();
  }

  /** Podium short: what a held phone shows */
  screen: Screen = 'dark';

  private phoneScreen(x: number, y: number, w: number, h: number) {
    const c = this.ctx;
    const sc = this.screen;
    c.fillStyle = sc === 'dark' ? '#1e2230' : '#f6f7fb';
    c.fillRect(x, y, w, h);
    const star = (cx: number, cy: number, r: number, on: boolean, col: string) => {
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 ? r * 0.45 : r;
        c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      c.closePath();
      c.fillStyle = on ? col : '#d0d4dc';
      c.fill();
    };
    if (sc === 'star1' || sc === 'stars5' || sc === 'typing') {
      const n = sc === 'stars5' ? 5 : 1;
      const col = sc === 'stars5' ? '#f2b630' : '#e2402e';
      for (let i = 0; i < 5; i++) star(x + w * (0.14 + i * 0.18), y + h * 0.22, w * 0.085, i < n, col);
      c.fillStyle = '#9aa0ac';
      for (let i = 0; i < 4; i++) c.fillRect(x + w * 0.1, y + h * (0.42 + i * 0.12), w * (i === 3 ? 0.45 : 0.8), h * 0.05);
    } else if (sc === 'text') {
      c.fillStyle = '#3a7bf0';
      c.fillRect(x + w * 0.08, y + h * 0.18, w * 0.8, h * 0.34);
      c.fillStyle = '#ffffff';
      for (let i = 0; i < 2; i++) c.fillRect(x + w * 0.14, y + h * (0.25 + i * 0.12), w * (0.66 - i * 0.2), h * 0.05);
      c.fillStyle = '#f2b630';
      c.fillRect(x + w * 0.08, y + h * 0.58, w * 0.62, h * 0.1);
    } else if (sc === 'call') {
      c.fillStyle = '#2ab05a';
      c.beginPath();
      c.arc(x + w / 2, y + h * 0.75, w * 0.18, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#9aa0ac';
      c.fillRect(x + w * 0.2, y + h * 0.22, w * 0.6, h * 0.08);
    }
  }

  /** Podium: the bat's angle in the hand (radians from straight up, + leans it back over the head) */
  batAngle = -0.35;

  private extraProp(kind: Prop, x: number, y: number) {
    const c = this.ctx;
    if (kind === 'shoe') {
      // the canvas basketball shoe, held by the heel, toe to the right
      c.translate(x, y + 16);
      c.scale(1.25, 1.25);
      c.beginPath();
      c.moveTo(-46, -84); c.lineTo(-4, -84); c.quadraticCurveTo(2, -50, 34, -40); c.quadraticCurveTo(66, -34, 64, -6); c.lineTo(-48, -6); c.closePath();
      c.fillStyle = '#f0e2c0'; c.fill(); c.lineWidth = 9; c.stroke();
      c.fillStyle = '#c8402e'; c.beginPath(); c.arc(-26, -56, 11, 0, 7); c.fill();
      c.fillStyle = '#b8543a'; c.beginPath(); c.roundRect(-54, -16, 124, 18, 7); c.fill(); c.lineWidth = 7; c.stroke();
      c.strokeStyle = '#8a4a30'; c.lineWidth = 5;
      for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-10 + i * 11, -68 + i * 10); c.lineTo(8 + i * 10, -70 + i * 11); c.stroke(); }
      return;
    }
    if (kind === 'bag') {
      c.lineWidth = 6; c.beginPath(); c.arc(x, y + 14, 18, Math.PI, 0); c.stroke();
      c.fillStyle = '#ffd21f'; c.beginPath(); c.rect(x - 42, y + 14, 84, 92); c.fill(); c.lineWidth = 8; c.stroke();
      c.fillStyle = '#c8202e'; c.fillRect(x - 38, y + 46, 76, 24);
      return;
    }
    if (kind === 'tool') {
      // a cobbler's hammer
      c.lineCap = 'round'; c.lineWidth = 22; c.beginPath(); c.moveTo(x, y + 22); c.lineTo(x + 8, y - 70); c.stroke();
      c.strokeStyle = '#b07a42'; c.lineWidth = 11; c.stroke();
      c.strokeStyle = INK; c.lineWidth = 8; c.fillStyle = '#9aa0ac'; c.beginPath(); c.roundRect(x - 34, y - 96, 82, 32, 8); c.fill(); c.stroke();
      return;
    }
    if (kind === 'sticks') {
      // chopsticks holding up a slice of octopus arm, suckers towards us
      c.lineCap = 'round';
      for (const d of [0, 1]) { c.strokeStyle = INK; c.lineWidth = 15; c.beginPath(); c.moveTo(x - 6 + d * 16, y + 16); c.lineTo(x + 38 + d * 5, y - 104); c.stroke(); c.strokeStyle = '#a8502e'; c.lineWidth = 7; c.stroke(); }
      c.lineWidth = 46; c.strokeStyle = INK; c.beginPath(); c.moveTo(x + 6, y - 92); c.quadraticCurveTo(x + 42, y - 138, x + 82, y - 96); c.stroke();
      c.lineWidth = 32; c.strokeStyle = '#d8604e'; c.stroke();
      c.lineWidth = 4; c.strokeStyle = '#a83a34'; c.fillStyle = '#fbe4d8';
      for (const [dx, dy] of [[8, -96], [26, -112], [46, -116], [66, -108], [80, -94]]) { c.beginPath(); c.arc(x + dx, y + dy, 8, 0, 7); c.fill(); c.stroke(); }
      return;
    }
    if (kind === 'mic') {
      c.strokeStyle = INK; c.lineCap = 'round'; c.lineWidth = 24; c.beginPath(); c.moveTo(x - 6, y + 26); c.lineTo(x + 6, y - 40); c.stroke();
      c.strokeStyle = '#4a4a58'; c.lineWidth = 12; c.stroke();
      c.strokeStyle = INK; c.fillStyle = '#e0202c'; c.lineWidth = 8; c.beginPath(); c.arc(x + 9, y - 56, 23, 0, 7); c.fill(); c.stroke();
      return;
    }
    if (kind === 'jar') {
      const w = 88, h = 96, top = y - h + 26;
      c.lineWidth = 8;
      c.fillStyle = '#f6e2a0';
      c.beginPath(); c.roundRect(x - w / 2, top, w, h, 16); c.fill(); c.stroke();
      c.fillStyle = '#fffaf0'; c.fillRect(x - w / 2 + 5, top + 26, w - 10, 52);
      c.fillStyle = '#c8202e'; c.font = '900 21px Inter'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText('KEWPIE', x, top + 54);
      c.fillStyle = '#1d3a6a'; c.font = '900 11px Inter'; c.fillText('MAYONNAISE', x, top + 70);
      c.fillStyle = '#d8202e';
      c.beginPath(); c.roundRect(x - w / 2 + 6, top - 20, w - 12, 24, 6); c.fill(); c.stroke();
      return;
    }
    if (kind === 'spoon') {
      // held just under the mouth: a spoon with a dollop
      c.lineCap = 'round';
      c.strokeStyle = INK; c.lineWidth = 17; c.beginPath(); c.moveTo(x + 6, y + 8); c.lineTo(x - 22, y - 34); c.stroke();
      c.strokeStyle = '#d8dce4'; c.lineWidth = 8; c.beginPath(); c.moveTo(x + 6, y + 8); c.lineTo(x - 22, y - 34); c.stroke();
      c.strokeStyle = INK; c.lineWidth = 7; c.fillStyle = '#d8dce4';
      c.beginPath(); c.ellipse(x - 28, y - 42, 27, 13, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#f8df8e';
      c.beginPath(); c.moveTo(x - 50, y - 46); c.quadraticCurveTo(x - 46, y - 74, x - 24, y - 84); c.quadraticCurveTo(x - 20, y - 66, x - 6, y - 46); c.quadraticCurveTo(x - 28, y - 36, x - 50, y - 46); c.fill(); c.stroke();
      return;
    }
    if (kind === 'brush') {
      c.lineCap = 'round';
      c.strokeStyle = INK; c.lineWidth = 15; c.beginPath(); c.moveTo(x - 26, y + 34); c.lineTo(x + 6, y - 74); c.stroke();
      c.strokeStyle = '#c89a5a'; c.lineWidth = 7; c.beginPath(); c.moveTo(x - 26, y + 34); c.lineTo(x + 6, y - 74); c.stroke();
      c.fillStyle = '#d8202e'; c.strokeStyle = INK; c.lineWidth = 6; c.beginPath(); c.moveTo(x - 6, y - 74); c.quadraticCurveTo(x + 2, y - 112, x + 18, y - 122); c.quadraticCurveTo(x + 24, y - 90, x + 16, y - 68); c.closePath(); c.fill(); c.stroke();
      return;
    }
    if (kind === 'flag') {
      // 10.5M draft 4: an American flag on a pole held upright in the fist; the cloth flies to the left, above his head
      // (the card is only 256 wide to the right of the hand), hanging a little limp
      const px = x + 4, bot = y + 70, top = 16, fw = 176, fh = 106, sag = 10;
      c.save();
      c.lineCap = 'round';
      c.strokeStyle = INK; c.lineWidth = 15;
      c.beginPath(); c.moveTo(px, bot); c.lineTo(px, top - 4); c.stroke();
      c.strokeStyle = '#c8a46a'; c.lineWidth = 8;
      c.beginPath(); c.moveTo(px, bot - 3); c.lineTo(px, top - 2); c.stroke();
      const cloth = () => {
        c.beginPath();
        c.moveTo(px - 5, top + 4);
        c.quadraticCurveTo(px - fw * 0.5, top + 4 + sag * 2, px - fw, top + 4 + sag);
        c.lineTo(px - fw, top + 4 + sag + fh);
        c.quadraticCurveTo(px - fw * 0.5, top + 4 + fh + sag * 2, px - 5, top + 4 + fh);
        c.closePath();
      };
      c.save();
      cloth(); c.clip();
      const sh = (fh + sag * 2) / 9;
      for (let i = 0; i < 9; i++) {
        c.fillStyle = i % 2 ? '#f6f2ea' : '#c8283a';
        c.fillRect(px - fw - 4, top + i * sh, fw + 4, sh + 1);
      }
      // the blue canton next to the pole, with rows of white stars
      const cw = fw * 0.44, ch = sh * 5;
      c.fillStyle = '#23336e';
      c.fillRect(px - cw - 5, top - 2, cw + 2, ch + 6);
      c.fillStyle = '#f6f2ea';
      for (let r2 = 0; r2 < 4; r2++) for (let k = 0; k < 5; k++) {
        c.beginPath(); c.arc(px - cw + 4 + k * 14 + (r2 % 2) * 7, top + 13 + r2 * 13, 3.4, 0, Math.PI * 2); c.fill();
      }
      c.restore();
      c.lineWidth = 7; c.strokeStyle = INK; cloth(); c.stroke();
      c.fillStyle = '#e8c45a'; c.beginPath(); c.arc(px, top - 10, 11, 0, Math.PI * 2); c.fill();
      c.lineWidth = 6; c.strokeStyle = INK; c.stroke();
      c.restore();
      return;
    }
    if (kind === 'bat') {
      // a wooden baseball bat held by the handle, barrel up
      c.save();
      c.translate(x, y - 6);
      c.rotate(this.batAngle);
      c.beginPath();
      c.moveTo(-7, 34);
      c.lineTo(7, 34);
      c.lineTo(10, -40);
      c.quadraticCurveTo(22, -120, 20, -205);
      c.quadraticCurveTo(0, -226, -20, -205);
      c.quadraticCurveTo(-22, -120, -10, -40);
      c.closePath();
      const g = c.createLinearGradient(-20, 0, 20, 0);
      g.addColorStop(0, '#b77a42');
      g.addColorStop(0.45, '#e2b072');
      g.addColorStop(1, '#a0683a');
      c.fillStyle = g;
      c.fill();
      c.lineWidth = 7;
      c.strokeStyle = INK;
      c.stroke();
      c.fillStyle = '#2a2a30';
      c.fillRect(-8, 6, 16, 26);
      c.beginPath();
      c.ellipse(0, 38, 13, 7, 0, 0, Math.PI * 2);
      c.fillStyle = '#b77a42';
      c.fill();
      c.stroke();
      c.restore();
      return;
    }
    if (kind === 'phone') {
      const w = 64, h = 112, top = y - h + 22, left = x - w / 2;
      c.fillStyle = '#1a1a22';
      c.beginPath();
      c.roundRect(left - 6, top - 6, w + 12, h + 12, 12);
      c.fill();
      this.phoneScreen(left, top, w, h);
      c.lineWidth = 7;
      c.strokeStyle = INK;
      c.beginPath();
      c.roundRect(left - 6, top - 6, w + 12, h + 12, 12);
      c.stroke();
    } else if (kind === 'card') {
      const w = 92, h = 58, top = y - h + 8, left = x - w / 2;
      c.fillStyle = '#2f6fd0';
      c.beginPath();
      c.roundRect(left, top, w, h, 8);
      c.fill();
      c.fillStyle = '#f2c230';
      c.fillRect(left + 12, top + 16, 20, 15);
      c.fillStyle = 'rgba(255,255,255,0.8)';
      c.fillRect(left + 12, top + 40, 58, 6);
      c.lineWidth = 6;
      c.strokeStyle = INK;
      c.beginPath();
      c.roundRect(left, top, w, h, 8);
      c.stroke();
    } else if (kind === 'cash') {
      // a bundle of bills with a paper band
      const w = 110, h = 56, top = y - h + 10, left = x - w / 2;
      for (let k = 2; k >= 0; k--) {
        c.fillStyle = k ? '#7fae6a' : '#9cc884';
        c.beginPath();
        c.roundRect(left + k * 4, top - k * 6, w, h, 6);
        c.fill();
        c.lineWidth = 5;
        c.strokeStyle = INK;
        c.stroke();
      }
      c.fillStyle = '#f4ecd0';
      c.fillRect(x - 14, top, 28, h);
      c.fillStyle = '#2e5a2a';
      c.font = '900 26px Inter';
      c.textAlign = 'center';
      c.fillText('¥', left + 26, top + 38);
      c.fillText('¥', left + w - 26, top + 38);
    }
  }

  /** the word on a held bottle's label (Calpis short: CALPIS in Japan, CALPICO overseas) */
  bottleWord = 'CALPIS';

  private coins(x: number, y: number, mark: string) {
    const c = this.ctx;
    c.fillStyle = '#e9c057';
    c.strokeStyle = INK;
    c.lineWidth = 5;
    c.beginPath();
    c.ellipse(x, y - 30, 40, 46, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    if (mark) {
      c.fillStyle = INK;
      c.font = '900 40px Inter';
      c.textAlign = 'center';
      c.fillText(mark, x, y - 16);
    } else {
      c.lineWidth = 3; // a plain coin: a raised rim
      c.beginPath();
      c.ellipse(x, y - 30, 28, 33, 0, 0, Math.PI * 2);
      c.stroke();
    }
  }
}
