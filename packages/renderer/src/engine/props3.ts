// Ported from the Lantern Pro engine: templates/lantern-pro/getup-kit/src/props3.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Listerine short: hero prop (an original amber mouthwash bottle with swappable front / back labels), the coin tower
// for the revenue jump, and the 2D effect drawings (stink waft, price tag, magazine ad, rubber stamp, breaking heart,
// diagnosis clipboard, question marks). No real brand marks: labels carry plain words only.
import * as THREE from "three";
import { Pen, INK } from "./toon";
import { rnd } from "./paintkit";

const ctex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
const SERIF = "Georgia, 'Times New Roman', serif";

/** label art (1024 x 512, wraps ~130 deg of the bottle): cream paper, red rules, one word big, small print */
const labelTex = (word: string, sub: string, accent = "#8a1f22") => ctex(1024, 512, (g) => {
  g.fillStyle = "#f3e8cc"; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = "rgba(160,120,60,0.12)"; for (let k = 0; k < 400; k++) g.fillRect(1024 * rnd(k, 1), 512 * rnd(k, 2), 3, 3);
  g.strokeStyle = accent; g.lineWidth = 14; g.strokeRect(40, 36, 944, 440); g.lineWidth = 4; g.strokeRect(62, 58, 900, 396);
  g.fillStyle = accent; g.textAlign = "center"; g.textBaseline = "middle";
  let size = 170; g.font = `bold ${size}px ${SERIF}`; while (g.measureText(word).width > 820 && size > 60) { size -= 6; g.font = `bold ${size}px ${SERIF}`; }
  g.fillText(word, 512, 230);
  g.fillStyle = "#3a2a24"; g.font = `italic 52px ${SERIF}`; g.fillText(sub, 512, 352);
  g.fillRect(300, 400, 424, 5);
});
export const LABELS = {
  antiseptic: () => labelTex("ANTISEPTIC", "for wounds & surgery"),
  floor: () => labelTex("ANTISEPTIC", "also cleans floors"),
  mouthwash: () => labelTex("MOUTHWASH", "a refreshing rinse"),
  halitosis: () => labelTex("HALITOSIS", "the cure for", "#1f4a8a"),
};
export type LabelId = keyof typeof LABELS;

/** a 20 cm amber glass bottle, origin at its base centre. setLabels(front, back) swaps label art (cached). */
export class Bottle {
  root = new THREE.Group();
  private front: THREE.MeshPhongMaterial; private back: THREE.MeshPhongMaterial;
  private cache = new Map<LabelId, THREE.Texture>();
  constructor(scale = 1) {
    const pts: THREE.Vector2[] = [];
    const prof: [number, number][] = [[0.0, 0], [0.031, 0.0], [0.035, 0.006], [0.035, 0.12], [0.032, 0.135], [0.02, 0.152], [0.0125, 0.162], [0.0125, 0.182], [0.0145, 0.184], [0.0145, 0.19], [0.0, 0.19]];
    prof.forEach(([r, y]) => pts.push(new THREE.Vector2(r, y)));
    const glass = new THREE.MeshPhongMaterial({ color: "#7a3410", specular: "#ffd8a8", shininess: 140, emissive: "#2a0e02", transparent: true, opacity: 0.93 });
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), glass); this.root.add(body);
    // liquid line seen through the glass: a slightly smaller darker core
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.11, 32), new THREE.MeshPhongMaterial({ color: "#4a1a06", emissive: "#1a0800", shininess: 30 })); core.position.y = 0.062; this.root.add(core);
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.0115, 0.022, 20), new THREE.MeshLambertMaterial({ color: "#c79a62" })); cork.position.y = 0.198; this.root.add(cork);
    this.front = new THREE.MeshPhongMaterial({ map: this.tex("antiseptic"), shininess: 8, specular: "#222222" });
    this.back = new THREE.MeshPhongMaterial({ map: this.tex("halitosis"), shininess: 8, specular: "#222222" });
    const arc = (2.3 * Math.PI) / 4;
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.0356, 0.0356, 0.07, 32, 1, true, -arc / 2, arc), this.front); f.position.y = 0.066; this.root.add(f);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0356, 0.0356, 0.07, 32, 1, true, Math.PI - arc / 2, arc), this.back); b.position.y = 0.066; this.root.add(b);
    this.root.scale.setScalar(scale);
    this.root.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  }
  private tex(id: LabelId) { let t = this.cache.get(id); if (!t) { t = LABELS[id](); this.cache.set(id, t); } return t; }
  setLabels(front: LabelId, back: LabelId = "halitosis") {
    const tf = this.tex(front), tb = this.tex(back);
    if (this.front.map !== tf) { this.front.map = tf; this.front.needsUpdate = true; }
    if (this.back.map !== tb) { this.back.map = tb; this.back.needsUpdate = true; }
  }
}

/** a tower of big gold coins (radius 1.1 m, 0.1 m thick); setCount(n) shows the bottom n of up to max, wobble jitter */
export class CoinTower {
  root = new THREE.Group(); private mesh: THREE.InstancedMesh; readonly max: number;
  static H = 0.1;
  constructor(max = 150) {
    this.max = max;
    const face = ctex(512, 512, (g) => {
      const gr = g.createRadialGradient(220, 200, 20, 256, 256, 256); gr.addColorStop(0, "#ffe9a0"); gr.addColorStop(0.7, "#e2ac3a"); gr.addColorStop(1, "#b07a1a"); g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
      g.strokeStyle = "#9a6a14"; g.lineWidth = 18; g.beginPath(); g.arc(256, 256, 214, 0, 6.283); g.stroke();
      g.fillStyle = "#a8741a"; g.font = `bold 300px ${SERIF}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("$", 256, 270);
      g.fillStyle = "#ffeeb0"; g.fillText("$", 248, 260);
    });
    const edge = ctex(512, 64, (g) => { g.fillStyle = "#d39a2a"; g.fillRect(0, 0, 512, 64); g.fillStyle = "#a8701a"; for (let x = 0; x < 512; x += 8) g.fillRect(x, 0, 3, 64); g.fillStyle = "rgba(255,240,180,0.5)"; g.fillRect(0, 6, 512, 6); });
    edge.wrapS = THREE.RepeatWrapping; edge.repeat.set(6, 1);
    const mats = [new THREE.MeshPhongMaterial({ map: edge, specular: "#fff0b0", shininess: 70, emissive: "#3a2400" }), new THREE.MeshPhongMaterial({ map: face, specular: "#fff6d0", shininess: 90, emissive: "#2a1a00" }), new THREE.MeshPhongMaterial({ map: face, specular: "#fff6d0", shininess: 90, emissive: "#2a1a00" })];
    this.mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.1, 1.1, CoinTower.H * 0.96, 40), mats, max);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    for (let i = 0; i < max; i++) { p.set(0.06 * (rnd(i, 1) - 0.5), CoinTower.H * (i + 0.5), 0.06 * (rnd(i, 2) - 0.5)); q.setFromEuler(new THREE.Euler(0.01 * (rnd(i, 3) - 0.5), rnd(i, 4) * 6, 0.01 * (rnd(i, 5) - 0.5))); m.compose(p, q, s); this.mesh.setMatrixAt(i, m); }
    this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.root.add(this.mesh);
  }
  setCount(n: number) { this.mesh.count = Math.max(0, Math.min(this.max, Math.round(n))); this.root.visible = this.mesh.count > 0; }
  top() { return this.mesh.count * CoinTower.H; }
}

// ---------------- 2D effect drawings ----------------
/** a stink waft: three wavy sickly-green ribbons rising (cw 256 x ch 384); t = 0..1 phase */
export const fxStink = (p: Pen, t: number) => {
  const g = p.g; g.lineCap = "round";
  for (let k = 0; k < 3; k++) {
    const x0 = 70 + k * 58, ph = t * 6.283 + k * 1.7; g.beginPath();
    for (let i = 0; i <= 30; i++) { const v = i / 30, y = 360 - 330 * v, x = x0 + 26 * Math.sin(ph + v * 9) * (0.4 + v); i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.strokeStyle = INK; g.lineWidth = 24; g.globalAlpha = 0.85; g.stroke(); g.strokeStyle = "#a8c84a"; g.lineWidth = 15; g.stroke(); g.strokeStyle = "#d8ec8a"; g.lineWidth = 5; g.stroke(); g.globalAlpha = 1;
  }
};
/** a paper price tag / caption card (cw 640 x ch 260) */
export const fxTag = (p: Pen, text: string, col = "#2a3a20") => {
  const g = p.g;
  p.poly([[60, 14], [626, 14], [626, 246], [60, 246], [12, 130]], "#f6ecd0", 9);
  p.ell(58, 130, 12, 12, "#c9b890", 4);
  g.fillStyle = col; g.textAlign = "center"; g.textBaseline = "middle";
  let size = 130; g.font = `bold ${size}px ${SERIF}`; while (g.measureText(text).width > 500 && size > 40) { size -= 4; g.font = `bold ${size}px ${SERIF}`; }
  g.fillText(text, 345, 136);
};
/** an original 1920s magazine ad page (cw 600 x ch 800): headline, a sad lady at a window, copy, a bottle */
export const fxAd = (p: Pen) => {
  const g = p.g;
  g.fillStyle = "#f1e6cc"; g.fillRect(8, 8, 584, 784); g.strokeStyle = INK; g.lineWidth = 10; g.strokeRect(8, 8, 584, 784);
  g.strokeStyle = "#7a2a2a"; g.lineWidth = 3; g.strokeRect(28, 28, 544, 744);
  g.fillStyle = "#241c22"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = `italic 40px ${SERIF}`; g.fillText("Why was she always", 300, 78); g.fillText("left out?", 300, 122);
  // illustration: a lady in a cloche, alone at a window, a couple dancing far off
  g.fillStyle = "#d9c8a8"; g.fillRect(48, 152, 504, 330);
  g.fillStyle = "#3a4a7a"; g.fillRect(320, 176, 200, 160); g.fillStyle = "#f6e8b8"; g.beginPath(); g.arc(470, 210, 18, 0, 6.283); g.fill();
  g.fillStyle = "#5a4a6a"; g.beginPath(); g.ellipse(400, 300, 12, 15, 0, 0, 6.283); g.ellipse(430, 296, 12, 15, 0, 0, 6.283); g.fill(); g.fillRect(390, 312, 52, 24);
  p.ell(170, 300, 46, 54, "#f2d4b6", 5); p.ell(170, 262, 54, 34, "#c8607a", 5, 180, 360); p.stroke([[150, 312], [160, 318], [170, 312]], 4); p.stroke([[140, 290], [158, 296]], 4); p.stroke([[182, 296], [200, 290]], 4);
  p.poly([[110, 356], [230, 356], [256, 482], [84, 482]], "#e48aa0", 5);
  g.fillStyle = "#7a2a2a"; g.font = `bold 92px ${SERIF}`; g.fillText("HALITOSIS", 300, 556);
  g.fillStyle = "#241c22"; g.font = `bold 28px ${SERIF}`; g.fillText("(UNPLEASANT BREATH)", 300, 608);
  g.fillStyle = "#8a8090"; for (let c = 0; c < 2; c++) for (let k = 0; k < 6; k++) g.fillRect(52 + c * 190, 646 + k * 18, 170 * (k === 5 ? 0.55 : 1), 6);
  // small bottle bottom right
  p.poly([[470, 640], [500, 640], [500, 652], [520, 668], [520, 760], [450, 760], [450, 668], [470, 652]], "#8a4a1c", 4); p.poly([[454, 690], [516, 690], [516, 730], [454, 730]], "#f3e8cc", 3);
};
/** a red rubber stamp "HALITOSIS" (cw 720 x ch 240); k = 0..1 ink coverage */
export const fxStamp = (p: Pen, word = "HALITOSIS", k = 1) => {
  const g = p.g; g.save(); g.translate(360, 120); g.rotate(-0.06);
  g.strokeStyle = "#c0282a"; g.lineWidth = 16; g.strokeRect(-330, -95, 660, 190); g.lineWidth = 5; g.strokeRect(-306, -72, 612, 144);
  g.fillStyle = "#c0282a"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `bold 118px ${SERIF}`; g.fillText(word, 0, 8);
  g.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(0,0,0,${0.5 + 0.5 * rnd(i, 3)})`; g.fillRect(-350 + 700 * rnd(i, 1), -110 + 220 * rnd(i, 2), 3 + 6 * rnd(i, 4), 2 + 3 * rnd(i, 5)); }
  if (k < 1) { g.fillStyle = "rgba(0,0,0,1)"; g.fillRect(-360 + 720 * k, -120, 720, 240); }
  g.restore();
};
/** a red heart that cracks and splits (cw = ch = 384); t = 0 whole .. 1 split apart */
export const fxHeart = (p: Pen, t: number) => {
  const half = (side: number) => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI; const x = 16 * Math.sin(a) ** 3, y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)); pts.push([192 + side * x * 9, 180 + y * 9]); }
    const crack: [number, number][] = [[192, 312], [204, 262], [180, 222], [200, 170], [186, 120], [192, 100]];
    const off = side * 34 * t, rot = side * 0.22 * t;
    const all = [...pts, ...crack].map(([x, y]) => { const dx = x - 192, dy = y - 312; return [192 + off + dx * Math.cos(rot) - dy * Math.sin(rot), 312 + dx * Math.sin(rot) + dy * Math.cos(rot)] as [number, number]; });
    p.poly(all, "#e0384a", 9); p.ell(192 + side * 70 + off, 150, 22, 14, "#ff9aa6", 0, 0, 360, side * 30);
  };
  half(-1); half(1);
};
/** a doctor's clipboard with the diagnosis (cw 420 x ch 560) */
export const fxDiag = (p: Pen) => {
  const g = p.g;
  p.poly([[20, 40], [400, 40], [400, 548], [20, 548]], "#9a6a3a", 8);
  p.poly([[44, 70], [376, 70], [376, 528], [44, 528]], "#f8f2e2", 5);
  p.poly([[150, 18], [270, 18], [270, 74], [150, 74]], "#c9ccd2", 6);
  g.fillStyle = "#241c22"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `bold 40px ${SERIF}`; g.fillText("DIAGNOSIS", 210, 124);
  g.fillStyle = "#8a8090"; for (let k = 0; k < 4; k++) g.fillRect(74, 168 + k * 26, 270 * (k === 3 ? 0.5 : 1), 7);
  g.fillStyle = "#b8282a"; g.font = `bold 50px ${SERIF}`; g.fillText("HALITOSIS", 210, 330);
  g.strokeStyle = "#b8282a"; g.lineWidth = 6; g.beginPath(); g.ellipse(210, 332, 160, 50, -0.04, 0, 6.283); g.stroke();
  g.fillStyle = "#8a8090"; for (let k = 0; k < 4; k++) g.fillRect(74, 420 + k * 26, 270 * (k === 3 ? 0.6 : 1), 7);
};
/** floating question mark (cw 128 x ch 192) */
export const fxQuestion = (p: Pen) => {
  const g = p.g; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `bold 170px ${SERIF}`;
  g.lineWidth = 16; g.strokeStyle = INK; g.strokeText("?", 64, 100); g.fillStyle = "#ffe27a"; g.fillText("?", 64, 100);
};
/** a calendar page (cw 300 x ch 360): year in big type */
export const fxCalendar = (p: Pen, year: number) => {
  const g = p.g;
  p.poly([[10, 10], [290, 10], [290, 350], [10, 350]], "#f8f2e2", 8);
  g.fillStyle = "#b8282a"; g.fillRect(14, 14, 272, 80);
  g.fillStyle = "#ffffff"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `bold 52px ${SERIF}`; g.fillText("YEAR", 150, 56);
  g.fillStyle = "#241c22"; g.font = `bold 104px ${SERIF}`; g.fillText(String(year), 150, 220);
};

// ---------------- cash (Thys's call: bills, not coins) ----------------
const BILL = "#bcd9a8", BILL_D = "#86a878", BAND = "#f4e8c4";
/** the face of a (made-up) banknote: green border, oval with a plain profile, $ corners (1024 x 440) */
const billFace = () => ctex(1024, 440, (g) => {
  g.fillStyle = "#cfe3c2"; g.fillRect(0, 0, 1024, 440); g.strokeStyle = "#4f7a48"; g.lineWidth = 22; g.strokeRect(14, 14, 996, 412);
  g.lineWidth = 4; g.strokeRect(46, 46, 932, 348);
  g.fillStyle = "#b8d4a8"; g.beginPath(); g.ellipse(512, 220, 120, 150, 0, 0, 6.283); g.fill(); g.strokeStyle = "#4f7a48"; g.lineWidth = 8; g.stroke();
  g.fillStyle = "#6a9060"; g.beginPath(); g.ellipse(512, 210, 55, 70, 0, 0, 6.283); g.fill(); g.fillRect(452, 270, 120, 70);
  g.fillStyle = "#3f6a3a"; g.font = `bold 120px ${SERIF}`; g.textAlign = "center"; g.textBaseline = "middle";
  for (const [x, y] of [[120, 110], [904, 110], [120, 330], [904, 330]]) g.fillText("$", x, y);
  g.font = `bold 46px ${SERIF}`; g.fillText("ONE HUNDRED", 512, 400);
});
/** the edge of bundled bills: rows of bundles (brick bond), fine paper lines, a cream band round each bundle */
const bundleSides = (cols: number, rows: number) => ctex(512, 512, (g) => {
  const bw = 512 / cols, bh = 512 / rows;
  g.fillStyle = "#3f5a3a"; g.fillRect(0, 0, 512, 512);
  for (let r = 0; r < rows; r++) for (let c = -1; c <= cols; c++) {
    const x = c * bw + (r % 2 ? bw / 2 : 0) + 3, y = r * bh + 2, w = bw - 6, h = bh - 4;
    g.fillStyle = r % 3 === 1 ? "#b2cfa4" : BILL; g.fillRect(x, y, w, h);
    g.fillStyle = BILL_D; for (let k = 3; k < h - 2; k += 3.2) g.fillRect(x, y + k, w, 1);
    g.fillStyle = BAND; g.fillRect(x + w * 0.42, y - 1, w * 0.16, h + 2); g.fillStyle = "#c9b88a"; g.fillRect(x + w * 0.42, y + h * 0.45, w * 0.16, 2);
    g.fillStyle = "rgba(255,255,255,0.25)"; g.fillRect(x, y, w, 2);
  }
});

/** a little stack of bundled bills (the $115,000), origin at its base centre */
export class BillStack {
  root = new THREE.Group();
  constructor(n = 9) {
    const side = bundleSides(1, 1), face = billFace();
    const sideM = new THREE.MeshLambertMaterial({ map: side }), topM = new THREE.MeshLambertMaterial({ map: face });
    const mats = [sideM, sideM, topM, topM, sideM, sideM];
    for (let i = 0; i < n; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.045, 0.09), mats), lay = Math.floor(i / 3), k = i % 3;
      b.position.set(-0.1 + 0.1 * k + 0.012 * (rnd(i, 1) - 0.5), 0.0225 + 0.045 * lay, 0.03 * (rnd(i, 2) - 0.5)); b.rotation.y = 1.571 * (k === 1 ? 1 : 0) * 0 + 0.12 * (rnd(i, 3) - 0.5);
      b.castShadow = true; b.receiveShadow = true; this.root.add(b);
    }
  }
}

/** a towering block of bundled cash (the $8,000,000): three slightly skewed sections + loose bundles on top */
export class BillTower {
  root = new THREE.Group(); readonly H: number;
  constructor(H = 14, W = 2.4, D = 1.6) {
    this.H = H;
    const face = billFace(), seg = 3, sh = H / seg;
    for (let i = 0; i < seg; i++) {
      const sx = bundleSides(3, 7), sz = bundleSides(2, 7);
      sx.wrapS = sx.wrapT = sz.wrapS = sz.wrapT = THREE.RepeatWrapping; sx.repeat.set(W / 1.44, sh / 1.2); sz.repeat.set(D / 1.08, sh / 1.2);
      const mX = new THREE.MeshLambertMaterial({ map: sx }), mZ = new THREE.MeshLambertMaterial({ map: sz }), top = new THREE.MeshLambertMaterial({ map: face });
      const b = new THREE.Mesh(new THREE.BoxGeometry(W * (1 - 0.03 * i), sh, D * (1 - 0.03 * i)), [mZ, mZ, top, top, mX, mX]);
      b.position.set(0.05 * (rnd(i, 7) - 0.5), sh * (i + 0.5), 0.05 * (rnd(i, 8) - 0.5)); b.rotation.y = 0.04 * (rnd(i, 9) - 0.5);
      b.castShadow = true; b.receiveShadow = true; this.root.add(b);
    }
    const loose = new BillStack(1), lm = (loose.root.children[0] as THREE.Mesh).material;
    for (let i = 0; i < 7; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.2), lm); b.position.set(-0.7 + 0.24 * i, H + 0.055 + 0.11 * (i % 2), 0.4 * (rnd(i, 4) - 0.5)); b.rotation.y = 0.6 * (rnd(i, 5) - 0.5);
      b.castShadow = true; this.root.add(b);
    }
  }
}

/** a breath cloud: soft sickly-green puffs with stink ribbons rising out of it (cw = ch = 384); t = 0..1 drift */
export const fxBreath = (p: Pen, t: number) => {
  const g = p.g;
  for (let i = 0; i < 9; i++) {
    const a = rnd(i, 1) * 6.283, r = 40 + 70 * rnd(i, 2), x = 192 + r * Math.cos(a) * (0.9 + 0.3 * t), y = 210 + 0.6 * r * Math.sin(a) - 30 * t, R = 55 + 40 * rnd(i, 3);
    const gr = g.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, "rgba(170,205,80,0.78)"); gr.addColorStop(0.6, "rgba(150,190,60,0.45)"); gr.addColorStop(1, "rgba(150,190,60,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 384, 384);
  }
  g.lineCap = "round";
  for (let k = 0; k < 3; k++) {
    const x0 = 120 + k * 70, ph = t * 9 + k * 1.9; g.beginPath();
    for (let i = 0; i <= 20; i++) { const v = i / 20, y = 200 - 180 * v, x = x0 + 18 * Math.sin(ph + v * 8) * (0.4 + v); i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.strokeStyle = INK; g.lineWidth = 18; g.stroke(); g.strokeStyle = "#a8c84a"; g.lineWidth = 11; g.stroke(); g.strokeStyle = "#d8ec8a"; g.lineWidth = 4; g.stroke();
  }
};
