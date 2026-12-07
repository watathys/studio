// Ported from the Lantern Pro engine: templates/lantern-pro/getup-kit/src/props2.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Pickle short: hero prop (the pickle pin, a real 3D model with glossy green + gold) and the 2D effect drawings
// (souvenir card, newspaper, idea bulb, confetti, dust, sparkle, tumbleweed). Effect drawings take a Pen on their own
// canvas size (cw x ch, scale 1) and use the cast's plum ink.
import * as THREE from "three";
import { Pen, INK } from "./toon";
import { rnd } from "./paintkit";

const ctex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};

/** the pickle pin: a bumpy lathed pickle 5 cm long (x axis), glossy, with the name in cream along its side, on a
 *  small gold bar pin. Origin at its centre, resting on y = 0. */
export function makePin() {
  const G = new THREE.Group();
  const L = 0.05, Rm = 0.0105, pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 40; i++) { const u = i / 40, y = (u - 0.5) * L, r = Rm * Math.pow(Math.sin(Math.PI * u), 0.55) * (1 - 0.12 * (u - 0.5)) ; pts.push(new THREE.Vector2(Math.max(r, 0.0004), y)); }
  const geo = new THREE.LatheGeometry(pts, 48);
  // warts: push vertices out on a seeded pattern
  const P = geo.attributes.position as THREE.BufferAttribute, n = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    n.set(P.getX(i), 0, P.getZ(i)); const r = n.length(); if (r < 1e-5) continue;
    const a = Math.atan2(P.getZ(i), P.getX(i)), y = P.getY(i);
    const w = Math.max(0, Math.sin(a * 7 + 1.3) * Math.sin(y * 640 + a * 2)) ** 6;
    n.normalize().multiplyScalar(r * (1 + 0.09 * w)); P.setX(i, n.x); P.setZ(i, n.z);
  }
  geo.computeVertexNormals();
  const skin = ctex(512, 256, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "#4f9a24"); gr.addColorStop(0.5, "#6cb83a"); gr.addColorStop(1, "#4f9a24"); g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
    g.fillStyle = "#3a7a1a"; for (let k = 0; k < 160; k++) { g.beginPath(); g.arc(512 * rnd(k, 1), 256 * rnd(k, 2), 3 + 3 * rnd(k, 3), 0, 6.283); g.fill(); }
    g.save(); g.translate(128, 128); g.rotate(-Math.PI / 2); g.fillStyle = "#f4ead0"; g.font = "bold 46px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("HEINZ", 0, 0); g.restore();
  });
  const mat = new THREE.MeshPhongMaterial({ map: skin, specular: "#e8ffd0", shininess: 70 });
  const pk = new THREE.Mesh(geo, mat); pk.rotation.z = Math.PI / 2; pk.position.y = Rm; G.add(pk);
  const goldM = new THREE.MeshPhongMaterial({ color: "#d9a640", specular: "#fff6d0", shininess: 120, emissive: "#2a1a00" });
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.04, 8), goldM); bar.rotation.z = Math.PI / 2; bar.position.set(0, 0.0012, -0.004); G.add(bar);
  const clasp = new THREE.Mesh(new THREE.TorusGeometry(0.0025, 0.0008, 6, 12), goldM); clasp.position.set(0.021, 0.0025, -0.004); clasp.rotation.y = Math.PI / 2; G.add(clasp);
  G.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  return G;
}

/** the souvenir card, flat (cw 512 x ch 320): cream card, gold rule, a pickle, the offer in hand-set type */
export const fxCard = (p: Pen, lines = true) => {
  const g = p.g;
  g.fillStyle = "#f6ecd0"; g.fillRect(6, 6, 500, 308); g.strokeStyle = INK; g.lineWidth = 8; g.strokeRect(6, 6, 500, 308);
  g.strokeStyle = "#c99a3a"; g.lineWidth = 5; g.strokeRect(24, 24, 464, 272);
  g.save(); g.translate(120, 160); g.rotate(-0.35);
  g.fillStyle = "#5aa02a"; g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.ellipse(0, 0, 70, 26, 0, 0, 6.283); g.fill(); g.stroke();
  g.fillStyle = "#9ad05a"; g.beginPath(); g.ellipse(-8, -9, 46, 7, 0, 0, 6.283); g.fill(); g.restore();
  g.fillStyle = "#2a3a20"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = "bold 64px Georgia, serif"; g.fillText("HEINZ", 330, 100);
  if (lines) { g.font = "bold 34px Georgia, serif"; g.fillText("FREE", 330, 170); g.fillText("SOUVENIR", 330, 215); g.font = "italic 24px Georgia, serif"; g.fillText("upstairs", 330, 262); }
};

/** a front page (cw 600 x ch 800): masthead in plain type, a headline bar, a crowd drawing, columns of text */
export const fxPaper = (p: Pen) => {
  const g = p.g;
  g.fillStyle = "#f2ead8"; g.fillRect(8, 8, 584, 784); g.strokeStyle = INK; g.lineWidth = 10; g.strokeRect(8, 8, 584, 784);
  g.fillStyle = "#231c24"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = "bold 52px Georgia, serif"; g.fillText("NEW YORK TIMES", 300, 70);
  g.fillRect(30, 108, 540, 5); g.fillRect(30, 118, 540, 2);
  g.font = "bold 64px Georgia, serif"; g.fillText("PICKLE", 300, 180); g.fillText("STAMPEDE", 300, 246);
  g.fillStyle = "#d8cdb4"; g.fillRect(40, 290, 330, 260);
  for (let k = 0; k < 14; k++) { const x = 70 + (k % 7) * 44 + 10 * (Math.floor(k / 7)), y = 470 - Math.floor(k / 7) * 70; g.fillStyle = ["#5a4a6a", "#7a5a4a", "#4a5a7a"][k % 3]; g.beginPath(); g.ellipse(x, y, 16, 20, 0, 0, 6.283); g.fill(); g.fillRect(x - 14, y + 18, 28, 60); }
  g.fillStyle = "#5aa02a"; g.beginPath(); g.ellipse(205, 330, 60, 22, -0.2, 0, 6.283); g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
  g.fillStyle = "#8a8090"; for (let k = 0; k < 14; k++) g.fillRect(390, 300 + k * 18, 170 * (k % 5 === 4 ? 0.6 : 1), 6);
  for (let c = 0; c < 3; c++) for (let k = 0; k < 9; k++) g.fillRect(40 + c * 180, 580 + k * 20, 160 * (k === 8 ? 0.5 : 1), 6);
};

/** idea light bulb with rays (cw = ch = 256) */
export const fxBulb = (p: Pen, k = 1) => {
  const g = p.g, c = 128;
  g.strokeStyle = "#ffe27a"; g.lineWidth = 10; g.lineCap = "round";
  for (let i = 0; i < 9; i++) { const a = -Math.PI + (i / 8) * Math.PI; g.beginPath(); g.moveTo(c + 78 * Math.cos(a), 110 + 78 * Math.sin(a)); g.lineTo(c + (78 + 34 * k) * Math.cos(a), 110 + (78 + 34 * k) * Math.sin(a)); g.stroke(); }
  p.ell(c, 110, 52, 56, "#fff3a8", 8);
  p.poly([[c - 26, 160], [c + 26, 160], [c + 22, 200], [c - 22, 200]], "#b8b0c0", 7);
  p.stroke([[c - 22, 175], [c + 22, 175]], 5); p.stroke([[c - 20, 188], [c + 20, 188]], 5);
  p.stroke([[c - 14, 128], [c - 8, 100], [c, 124], [c + 8, 100], [c + 14, 128]], 5, "#e0902a");
};
/** confetti piece (cw 64 x ch 32) */
export const fxConfetti = (p: Pen, k: number) => { const g = p.g; g.fillStyle = ["#e04a4a", "#f0c040", "#3a8ad0", "#4ab060", "#e070c0"][k % 5]; g.fillRect(4, 4, 56, 24); };
/** dust puff (cw = ch = 256, soft) */
export const fxDust = (p: Pen, t: number) => {
  const g = p.g; for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283, r = 40 + 50 * t; const x = 128 + r * Math.cos(a), y = 128 + 0.6 * r * Math.sin(a);
    const gr = g.createRadialGradient(x, y, 0, x, y, 50); gr.addColorStop(0, `rgba(230,215,190,${0.75 * (1 - t)})`); gr.addColorStop(1, "rgba(230,215,190,0)"); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }
};
/** four-point sparkle (cw = ch = 128) */
export const fxSparkle = (p: Pen) => {
  const g = p.g; g.fillStyle = "#fff8d8"; g.beginPath(); g.moveTo(64, 4); g.quadraticCurveTo(70, 58, 124, 64); g.quadraticCurveTo(70, 70, 64, 124); g.quadraticCurveTo(58, 70, 4, 64); g.quadraticCurveTo(58, 58, 64, 4); g.fill();
};
/** tumbleweed (cw = ch = 256) */
export const fxTumble = (p: Pen) => {
  const g = p.g; g.strokeStyle = "#a8845a"; g.lineWidth = 6;
  for (let i = 0; i < 26; i++) { g.beginPath(); const a = rnd(i, 1) * 6.283, r = 60 + 50 * rnd(i, 2); g.ellipse(128, 128, r, r * (0.4 + 0.5 * rnd(i, 3)), a, 0, 6.283); g.stroke(); }
  g.strokeStyle = INK; g.lineWidth = 7; g.beginPath(); g.arc(128, 128, 112, 0, 6.283); g.stroke();
};
/** creak / strain lines for the sagging floor (cw 256 x ch 128) */
export const fxCreak = (p: Pen) => { for (let i = 0; i < 3; i++) p.stroke([[30 + i * 80, 40], [55 + i * 80, 64], [35 + i * 80, 88], [60 + i * 80, 110]], 9, "#ffffff"); };
