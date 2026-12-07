// Ported from the Lantern Pro engine: templates/lantern-pro/getup-kit/src/hereprops.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// "How to Respond to 'I'm Here'": props and drawings (all original). A butter-yellow convertible (front = local -x,
// driver seat on +z), a phone with a live chat screen, red sneakers, keys, a wallet, a lawn whiteboard easel, and the
// 2D drawings: chat screens, the lesson board, the checklist, the clock face, hand-held phone / sneaker, buzz lines.
import * as THREE from "three";
import { lam, phong, box, cyl, sh, Pane } from "../../engine/pockyprops";

export const INKC = "#241726";
export const UI = "Helvetica Neue, Helvetica, Arial, sans-serif";
export const MARKER = "Marker Felt, Chalkboard SE, Comic Sans MS, sans-serif";
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const sstep = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };

// ---------------- the car ----------------
/** seats in car-local coords (x toward the back): puppet card positions */
export const SEAT_DRV: [number, number, number] = [0.25, 0, 0.42];
export const SEAT_PAS: [number, number, number] = [0.25, 0, -0.42];
export const MOUNT: [number, number, number] = [-0.45, 1.09, 0.02];   // dashboard phone mount (phone faces +x)
export const makeCar = (col = "#f4c95d") => {
  const g = new THREE.Group();
  const body = phong({ color: col, specular: "#ffffff", shininess: 70 }), cream = lam({ color: "#f8eedc" }), dark = lam({ color: "#2a2a30" }), chrome = phong({ color: "#e8eaf0", specular: "#ffffff", shininess: 120 });
  g.add(box(4.0, 0.52, 1.8, body, 0, 0.56, 0));                                          // body to y 0.82 (hides the sitters below)
  const hood = box(1.4, 0.16, 1.76, body, -1.3, 0.86, 0); g.add(hood);
  g.add(box(0.95, 0.14, 1.76, body, 1.52, 0.86, 0));
  for (const s of [-1, 1]) { g.add(box(1.72, 0.12, 0.09, body, 0.18, 0.87, s * 0.85)); g.add(box(1.72, 0.03, 0.1, cream, 0.18, 0.945, s * 0.85)); }
  g.add(box(0.3, 0.2, 1.72, body, -0.62, 0.95, 0));                                      // dashboard
  for (const z of [-0.42, 0.42]) { g.add(box(0.16, 0.55, 0.62, cream, 0.68, 1.06, z)); g.add(box(0.5, 0.1, 0.62, cream, 0.45, 0.83, z)); }
  g.add(box(0.12, 0.3, 1.6, cream, 1.15, 0.98, 0));                                       // back bench top
  // windshield: frame + glass
  const wf = box(0.04, 0.04, 1.7, chrome, -0.83, 1.21, 0); g.add(wf);
  for (const z of [-0.84, 0.84]) { const p = box(0.04, 0.24, 0.04, chrome, -0.78, 1.09, z); p.rotation.z = -0.35; g.add(p); }
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 0.24), new THREE.MeshBasicMaterial({ color: "#d6eef8", transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
  glass.rotation.set(0, Math.PI / 2, 0); glass.rotateX(-0.35); glass.position.set(-0.78, 1.09, 0); g.add(glass);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 8, 28), dark); wheel.position.set(-0.3, 0.92, 0.42); wheel.rotation.set(0, Math.PI / 2, 0); wheel.rotateX(0.35); sh(wheel); g.add(wheel);
  g.add(cyl(0.02, 0.02, 0.2, dark, -0.42, 0.88, 0.42, 8));
  // phone mount arm
  g.add(cyl(0.012, 0.012, 0.1, dark, MOUNT[0] - 0.02, MOUNT[1] - 0.1, MOUNT[2], 6));
  for (const x of [-1.3, 1.3]) for (const z of [-0.86, 0.86]) {
    const w = cyl(0.34, 0.34, 0.24, dark, x, 0.34, z, 20); w.rotation.x = Math.PI / 2; g.add(w);
    const hc = cyl(0.17, 0.17, 0.25, chrome, x, 0.34, z, 16); hc.rotation.x = Math.PI / 2; g.add(hc);
  }
  for (const z of [-0.6, 0.6]) {
    const hl = cyl(0.11, 0.11, 0.06, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 1.28, 1.15) }), -2.02, 0.66, z, 16); hl.rotation.z = Math.PI / 2; g.add(hl);
    g.add(box(0.04, 0.1, 0.22, new THREE.MeshBasicMaterial({ color: "#e8574a" }), 2.01, 0.68, z));
  }
  g.add(box(0.12, 0.1, 1.86, chrome, -2.06, 0.36, 0), box(0.12, 0.1, 1.86, chrome, 2.06, 0.36, 0), box(0.04, 0.2, 0.8, chrome, -2.02, 0.56, 0));
  return g;
};

// ---------------- phone ----------------
export type Phone = { root: THREE.Group; pane: Pane };
export const makePhone = (): Phone => {
  const root = new THREE.Group();
  root.add(box(0.08, 0.162, 0.01, phong({ color: "#2a2a34", specular: "#9a9ab0", shininess: 90 }), 0, 0, 0));
  const pane = new Pane(0.072, 0.152, 600, 1.02, true); pane.mesh.position.z = 0.0056; root.add(pane.mesh);
  return { root, pane };
};
export type Msg = { me: boolean; text: string; time?: string; k?: number; hi?: number };
/** a light chat screen: header with the contact, bubbles bottom-aligned, an input bar with `typing` */
export const drawChat = (g: CanvasRenderingContext2D, W: number, H: number, name: string, msgs: Msg[], typing = "", sendK = 0) => {
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, H);
  // status + header
  g.fillStyle = "#f6f6f8"; g.fillRect(0, 0, W, H * 0.13); g.fillStyle = "#d8d8de"; g.fillRect(0, H * 0.13, W, 2);
  g.fillStyle = "#1c1c22"; g.font = `600 ${W * 0.045}px ${UI}`; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText("7:15", W * 0.08, H * 0.025);
  g.fillStyle = "#9ed6c0"; g.beginPath(); g.arc(W / 2, H * 0.065, W * 0.06, 0, 7); g.fill(); g.fillStyle = "#ffffff"; g.font = `800 ${W * 0.06}px ${UI}`; g.textAlign = "center"; g.fillText(name[0], W / 2, H * 0.067);
  g.fillStyle = "#1c1c22"; g.font = `600 ${W * 0.045}px ${UI}`; g.fillText(name, W / 2, H * 0.112);
  g.fillStyle = "#3b82f6"; g.font = `500 ${W * 0.09}px ${UI}`; g.textAlign = "left"; g.fillText("‹", W * 0.04, H * 0.065);
  // input bar
  const ib = H * 0.905; g.fillStyle = "#ffffff"; g.strokeStyle = "#c8c8d0"; g.lineWidth = 3; g.beginPath(); g.roundRect(W * 0.06, ib, W * 0.72, H * 0.06, H * 0.03); g.fill(); g.stroke();
  g.font = `400 ${W * 0.075}px ${UI}`; g.textAlign = "left"; g.fillStyle = typing ? "#1c1c22" : "#a8a8b0"; g.fillText(typing || "Message", W * 0.1, ib + H * 0.031);
  g.fillStyle = typing ? "#3b82f6" : "#c8c8d0"; g.beginPath(); g.arc(W * 0.87, ib + H * 0.03, H * 0.028 * (1 + 0.15 * Math.sin(Math.PI * sendK)), 0, 7); g.fill();
  g.strokeStyle = "#ffffff"; g.lineWidth = W * 0.014; g.lineCap = "round"; g.beginPath(); g.moveTo(W * 0.87, ib + H * 0.045); g.lineTo(W * 0.87, ib + H * 0.017); g.moveTo(W * 0.85, ib + H * 0.027); g.lineTo(W * 0.87, ib + H * 0.015); g.lineTo(W * 0.89, ib + H * 0.027); g.stroke();
  // bubbles, laid out from the bottom up
  const fs = W * 0.105, pad = W * 0.05, bh = fs * 1.6; let y = ib - H * 0.025;
  for (let i = msgs.length - 1; i >= 0; i--) {
    const m = msgs[i], k = m.k ?? 1; if (k <= 0) continue;
    g.font = `400 ${fs}px ${UI}`; const tw = g.measureText(m.text).width, bw = tw + pad * 2;
    const s = 0.6 + 0.4 * sstep(k * 1.4) + 0.06 * Math.sin(Math.PI * clamp01(k * 1.2)), cy = y - bh / 2;
    const x0 = m.me ? W * 0.94 - bw : W * 0.06;
    g.save(); g.globalAlpha = clamp01(k * 2.5); g.translate(m.me ? W * 0.94 : W * 0.06, cy); g.scale(s, s); g.translate(-(m.me ? W * 0.94 : W * 0.06), -cy);
    if (m.hi) { g.strokeStyle = `rgba(232,87,74,${m.hi})`; g.lineWidth = W * 0.016; g.beginPath(); g.roundRect(x0 - W * 0.025, cy - bh / 2 - W * 0.025, bw + W * 0.05, bh + W * 0.05, bh * 0.6); g.stroke(); }
    g.fillStyle = m.me ? "#3b82f6" : "#e6e6ec"; g.beginPath(); g.roundRect(x0, cy - bh / 2, bw, bh, bh * 0.45); g.fill();
    g.fillStyle = m.me ? "#ffffff" : "#1c1c22"; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText(m.text, x0 + pad, cy + fs * 0.04);
    g.restore();
    y -= bh + W * 0.035;
    if (m.time) { g.fillStyle = "#8a8a94"; g.font = `500 ${W * 0.055}px ${UI}`; g.textAlign = "center"; g.fillText(m.time, W / 2, y - W * 0.02); y -= W * 0.1; }
  }
};

// ---------------- shoes, keys, wallet ----------------
export const makeShoe = (col = "#e8574a") => {
  const g = new THREE.Group(), up = lam({ color: col }), white = lam({ color: "#fbfaf6" });
  const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 20), white); sole.scale.set(1, 1, 2.7); sole.position.set(0, 0.015, 0); sh(sole); g.add(sole);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), up); body.scale.set(0.9, 1.25, 2.3); body.position.set(0, 0.03, 0.0); sh(body); g.add(body);
  const toe = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), white); toe.scale.set(1.0, 0.7, 0.9); toe.position.set(0, 0.03, 0.105); sh(toe); g.add(toe);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 8, 20), white); collar.rotation.x = Math.PI / 2 - 0.25; collar.scale.set(1, 1.4, 1); collar.position.set(0, 0.1, -0.06); g.add(collar);
  for (let k = 0; k < 3; k++) g.add(box(0.06, 0.008, 0.012, white, 0, 0.095 - k * 0.006, 0.0 + k * 0.03));
  return g;
};
export const makeKeys = () => {
  const g = new THREE.Group(), gold = phong({ color: "#e8c050", specular: "#ffffff", shininess: 100 }), silver = phong({ color: "#c8ccd8", specular: "#ffffff", shininess: 100 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.005, 6, 20), silver); ring.rotation.x = Math.PI / 2; ring.position.y = 0.006; g.add(ring);
  const k1 = box(0.015, 0.006, 0.08, gold, 0.03, 0.006, 0.05, 0.4); const k2 = box(0.015, 0.006, 0.075, silver, -0.02, 0.008, 0.06, -0.3);
  g.add(k1, k2, box(0.04, 0.008, 0.03, lam({ color: "#9ed6c0" }), 0.0, 0.01, -0.035));
  return g;
};
export const makeWallet = () => { const g = new THREE.Group(); g.add(box(0.12, 0.025, 0.09, lam({ color: "#8a5a3a" }), 0, 0.0125, 0), box(0.11, 0.004, 0.003, lam({ color: "#c89a6a" }), 0, 0.022, 0.035)); return g; };

// ---------------- lawn whiteboard easel ----------------
export const makeEasel = (board: Pane) => {
  const g = new THREE.Group(), m = lam({ color: "#c8a878" });
  for (const dx of [-0.46, 0.46]) { const l = box(0.05, 2.0, 0.05, m, dx, 1.0, 0.02); l.rotation.x = -0.08; g.add(l); }
  const b = box(0.05, 1.8, 0.05, m, 0, 0.9, -0.5); b.rotation.x = 0.32; g.add(b);
  g.add(box(1.12, 1.42, 0.04, lam({ color: "#fbf7f0" }), 0, 1.28, -0.03), box(1.1, 0.05, 0.12, m, 0, 0.55, 0.03));
  board.mesh.position.set(0, 1.28, 0.0); g.add(board.mesh);
  return g;
};

// ---------------- 2D drawings ----------------
const writeOn = (g: CanvasRenderingContext2D, k: number, x: number, y: number, w: number, h: number, draw: () => void) => { if (k <= 0) return; g.save(); g.beginPath(); g.rect(x, y, w * clamp01(k), h); g.clip(); draw(); g.restore(); };
const check = (g: CanvasRenderingContext2D, x: number, y: number, s: number, k: number, col = "#4a9a5a") => {
  if (k <= 0) return; g.strokeStyle = col; g.lineWidth = s * 0.22; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath();
  const a = clamp01(k * 2), b = clamp01(k * 2 - 1); g.moveTo(x, y); g.lineTo(x + s * 0.35 * a, y + s * 0.35 * a); if (b > 0) g.lineTo(x + s * 0.35 + s * 0.65 * b, y + s * 0.35 - s * 0.85 * b); g.stroke();
};
const strike = (g: CanvasRenderingContext2D, x0: number, x1: number, y: number, k: number, w: number) => { if (k <= 0) return; g.strokeStyle = "#e8574a"; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); g.moveTo(x0, y + w * 0.6); g.lineTo(x0 + (x1 - x0) * clamp01(k), y - w * 0.4); g.stroke(); };
/** the lawn lesson board: head (TODAY'S LESSON), quote ("I'M HERE."), here (HERE = OUTSIDE), n1 / n2 (crossed-out excuses) */
export const drawLesson = (g: CanvasRenderingContext2D, W: number, H: number, p: { head: number; quote: number; here: number; n1: number; s1: number; n2: number; s2: number }) => {
  g.fillStyle = "#fdfdfb"; g.fillRect(0, 0, W, H); g.strokeStyle = "#e8e2d8"; g.lineWidth = W * 0.01; g.strokeRect(0, 0, W, H);
  g.textAlign = "center"; g.textBaseline = "middle";
  writeOn(g, p.head, 0, H * 0.04, W, H * 0.12, () => { g.fillStyle = "#e8574a"; g.font = `700 ${W * 0.09}px ${MARKER}`; g.fillText("TODAY'S LESSON:", W / 2, H * 0.1); });
  writeOn(g, p.quote, 0, H * 0.15, W, H * 0.16, () => { g.fillStyle = INKC; g.font = `700 ${W * 0.15}px ${MARKER}`; g.fillText("\"I'M HERE.\"", W / 2, H * 0.235); });
  if (p.quote > 0.95) { g.strokeStyle = "#c8c0b4"; g.lineWidth = W * 0.008; g.beginPath(); g.moveTo(W * 0.1, H * 0.34); g.lineTo(W * 0.9, H * 0.34); g.stroke(); }
  writeOn(g, p.here, 0, H * 0.38, W * 0.84, H * 0.14, () => { g.fillStyle = "#2a7a4a"; g.font = `700 ${W * 0.11}px ${MARKER}`; g.fillText("HERE = OUTSIDE", W * 0.45, H * 0.45); });
  check(g, W * 0.82, H * 0.45, W * 0.1, (p.here - 0.85) / 0.15);
  writeOn(g, p.n1, 0, H * 0.55, W, H * 0.14, () => { g.fillStyle = "#6a6470"; g.font = `700 ${W * 0.1}px ${MARKER}`; g.fillText("\"on the way\"", W / 2, H * 0.62); });
  strike(g, W * 0.15, W * 0.85, H * 0.62, p.s1, W * 0.025);
  writeOn(g, p.n2, 0, H * 0.72, W, H * 0.14, () => { g.fillStyle = "#6a6470"; g.font = `700 ${W * 0.1}px ${MARKER}`; g.fillText("\"10 min out\"", W / 2, H * 0.79); });
  strike(g, W * 0.15, W * 0.85, H * 0.79, p.s2, W * 0.025);
};
/** the pinned checklist; shoes is already ticked, ticks = progress per item */
export const drawList = (g: CanvasRenderingContext2D, W: number, H: number, ticks: [number, number, number]) => {
  g.fillStyle = "#fffdf4"; g.fillRect(0, 0, W, H); g.fillStyle = "#f3a995"; g.fillRect(0, 0, W, H * 0.16);
  g.fillStyle = "#ffffff"; g.font = `800 ${W * 0.1}px ${UI}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("BEFORE YOU LEAVE", W / 2, H * 0.085);
  const items = ["SHOES", "KEYS", "WALLET", "PHONE"];
  items.forEach((s, i) => {
    const y = H * (0.3 + i * 0.18), k = i === 0 ? 1 : ticks[i - 1];
    g.strokeStyle = INKC; g.lineWidth = W * 0.012; g.strokeRect(W * 0.1, y - W * 0.06, W * 0.12, W * 0.12);
    g.fillStyle = k >= 1 ? "#8a8490" : INKC; g.font = `700 ${W * 0.11}px ${MARKER}`; g.textAlign = "left"; g.fillText(s, W * 0.3, y);
    check(g, W * 0.1, y - W * 0.01, W * 0.15, k);
  });
};
/** clock face on a square canvas (circle geometry); minutes = minute-hand position; wedge = the promised 20 minutes */
export const drawClock = (g: CanvasRenderingContext2D, W: number, H: number, minutes: number, wedge: number, w0 = 0) => {
  const c = W / 2, R = W * 0.49; g.fillStyle = "#fffdf6"; g.fillRect(0, 0, W, H);
  if (wedge > 0) { g.fillStyle = `rgba(232,87,74,${0.3 * wedge})`; g.beginPath(); g.moveTo(c, c); g.arc(c, c, R * 0.92, -Math.PI / 2 + (w0 / 60) * 2 * Math.PI, -Math.PI / 2 + ((w0 + 20) / 60) * 2 * Math.PI); g.closePath(); g.fill();
    g.fillStyle = `rgba(200,60,50,${wedge})`; g.font = `800 ${W * 0.075}px ${UI}`; g.textAlign = "center"; g.textBaseline = "middle"; const a = -Math.PI / 2 + ((w0 + 10) / 60) * 2 * Math.PI; g.fillText("20 MIN", c + Math.cos(a) * R * 0.58, c + Math.sin(a) * R * 0.58); }
  for (let i = 0; i < 60; i++) { const a = (i / 60) * 2 * Math.PI, r0 = i % 5 ? R * 0.9 : R * 0.82; g.strokeStyle = INKC; g.lineWidth = i % 5 ? W * 0.006 : W * 0.016; g.beginPath(); g.moveTo(c + Math.sin(a) * r0, c - Math.cos(a) * r0); g.lineTo(c + Math.sin(a) * R * 0.95, c - Math.cos(a) * R * 0.95); g.stroke(); }
  const hand = (a: number, L: number, w: number, col: string) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.sin(a) * L, c - Math.cos(a) * L); g.stroke(); };
  hand(((7 + minutes / 60) / 12) * 2 * Math.PI, R * 0.5, W * 0.035, INKC); hand((minutes / 60) * 2 * Math.PI, R * 0.78, W * 0.022, INKC);
  g.fillStyle = "#e8574a"; g.beginPath(); g.arc(c, c, W * 0.03, 0, 7); g.fill();
};
/** a phone held in a puppet hand (card units) */
export const drawPhone2D = (g: CanvasRenderingContext2D, x: number, y: number, glow = 1) => {
  g.save(); g.translate(x, y - 70); g.rotate(-0.12);
  g.fillStyle = "#2a2a34"; g.strokeStyle = INKC; g.lineWidth = 6; g.beginPath(); g.roundRect(-36, -66, 72, 132, 14); g.fill(); g.stroke();
  g.fillStyle = glow > 0.5 ? "#eaf3ff" : "#cfd8e8"; g.beginPath(); g.roundRect(-29, -58, 58, 116, 8); g.fill();
  g.fillStyle = "#3b82f6"; g.beginPath(); g.roundRect(-4, 10, 28, 14, 7); g.fill(); g.fillStyle = "#c8c8d0"; g.beginPath(); g.roundRect(-24, -10, 30, 14, 7); g.fill();
  g.restore();
};
export const drawShoe2D = (g: CanvasRenderingContext2D, x: number, y: number) => {
  g.save(); g.translate(x, y - 30); g.rotate(-0.25); g.scale(0.8, 0.8);
  g.fillStyle = "#fbfaf6"; g.strokeStyle = INKC; g.lineWidth = 6; g.beginPath(); g.roundRect(-80, 18, 170, 26, 12); g.fill(); g.stroke();
  g.fillStyle = "#e8574a"; g.beginPath(); g.moveTo(-74, 20); g.lineTo(-70, -34); g.quadraticCurveTo(-40, -44, -20, -30); g.lineTo(30, -8); g.quadraticCurveTo(84, 0, 86, 20); g.closePath(); g.fill(); g.stroke();
  g.strokeStyle = "#fbfaf6"; g.lineWidth = 6; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(-30 + k * 16, -22 + k * 6); g.lineTo(-12 + k * 16, -14 + k * 6); g.stroke(); }
  g.restore();
};
/** vibration lines either side of a phone (fx card) */
export const fxBuzz = (g: CanvasRenderingContext2D, W: number, H: number) => {
  g.strokeStyle = "#e8574a"; g.lineWidth = W * 0.05; g.lineCap = "round";
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { g.beginPath(); g.arc(W / 2, H / 2, W * (0.22 + k * 0.14), s > 0 ? -0.6 : Math.PI - 0.6, s > 0 ? 0.6 : Math.PI + 0.6); g.stroke(); }
};
export const fxRing = (g: CanvasRenderingContext2D, W: number, H: number) => { g.strokeStyle = "#e8574a"; g.lineWidth = W * 0.06; g.beginPath(); g.ellipse(W / 2, H / 2, W * 0.42, H * 0.42, 0, 0, 7); g.stroke(); };
export const fxSpark = (g: CanvasRenderingContext2D, W: number, H: number) => { g.strokeStyle = "#f4c95d"; g.lineWidth = W * 0.06; g.lineCap = "round"; for (let k = 0; k < 8; k++) { const a = (k / 8) * 2 * Math.PI; g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * W * 0.18, H / 2 + Math.sin(a) * H * 0.18); g.lineTo(W / 2 + Math.cos(a) * W * 0.42, H / 2 + Math.sin(a) * H * 0.42); g.stroke(); } };
export const CONFETTI = ["#e8574a", "#f4c95d", "#9ed6c0", "#a9c8ec", "#c9b8e8", "#f3a995"];
