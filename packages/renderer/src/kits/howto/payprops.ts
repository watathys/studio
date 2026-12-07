// Ported from the Lantern Pro engine: templates/lantern-pro/getup-kit/src/payprops.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// "How to Pay Someone Back": props and 2D drawings (all original). A hi-res phone, its screens (lock, home, a generic
// payment app: people list, amount keypad, Pay button, done screen, a received-payment notification), the café
// register screen, the lesson board, a tray with lunch and a bank card held by puppets, a thought bubble and an arrow.
// The payment app is never drawn with the real brand's logo or UI: a plain blue icon with a "$" and the app's name as
// an ordinary home-screen label.
import * as THREE from "three";
import { box, phong, Pane } from "../../engine/pockyprops";

export const INKC = "#241726";
export const UI = "Helvetica Neue, Helvetica, Arial, sans-serif";
export const MARKER = "Marker Felt, Chalkboard SE, Comic Sans MS, sans-serif";
export const BLUE = "#3d8fe0", BLUE_D = "#2a6fc0";
export const YOU_NAME = "Alex", FRIEND_NAME = "Sam";
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const sstep = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
const back = (x: number) => { const u = clamp01(x), s = 1.9; return 1 + (s + 1) * Math.pow(u - 1, 3) + s * Math.pow(u - 1, 2); };   // ease-out-back

// ---------------- the phone ----------------
export type Phone = { root: THREE.Group; pane: Pane };
export const makeHiPhone = (): Phone => {
  const root = new THREE.Group();
  root.add(box(0.08, 0.162, 0.01, phong({ color: "#2a2a34", specular: "#9a9ab0", shininess: 90 }), 0, 0, 0));
  const pane = new Pane(0.072, 0.152, 1000, 1.0, true); pane.mesh.position.z = 0.0056; root.add(pane.mesh);
  return { root, pane };
};

const txt = (g: CanvasRenderingContext2D, s: string, x: number, y: number, px: number, col: string, wt = "600", al: CanvasTextAlign = "center", font = UI) => { g.fillStyle = col; g.font = `${wt} ${px}px ${font}`; g.textAlign = al; g.textBaseline = "middle"; g.fillText(s, x, y); };
const rr = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const status = (g: CanvasRenderingContext2D, W: number, col = "#1a1a22") => {
  const u = W / 100; txt(g, "12:41", u * 13, u * 6, u * 4.6, col, "700");
  g.strokeStyle = col; g.lineWidth = u * 0.6; g.strokeRect(u * 80, u * 4.2, u * 9, u * 4); g.fillStyle = col; g.fillRect(u * 81, u * 5.2, u * 6.4, u * 2);
  for (let k = 0; k < 4; k++) g.fillRect(u * (66 + k * 2.6), u * (8 - k * 1.1), u * 1.6, u * (k * 1.1 + 0.8));
};
const wallpaper = (g: CanvasRenderingContext2D, W: number, H: number) => {
  const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, "#c9b8e8"); gr.addColorStop(0.55, "#f3c2c8"); gr.addColorStop(1, "#f6e9a8"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = "rgba(255,255,255,0.25)"; g.beginPath(); g.arc(W * 0.8, H * 0.25, W * 0.4, 0, 7); g.fill(); g.beginPath(); g.arc(W * 0.1, H * 0.75, W * 0.35, 0, 7); g.fill();
};
/** a cartoon pointing hand (normal-size index finger over a small fist) reaching in from below to tap (x, y);
 *  press 0..1 adds a ripple. Sized like a real fingertip on a phone: ~1.5 cm finger width on a 7 cm screen. */
export const finger = (g: CanvasRenderingContext2D, W: number, H: number, x: number, y: number, press = 0) => {
  const u = W / 100, fw = u * 11 * (1 - 0.05 * press), fl = u * 24;   // finger width, finger length above the knuckles
  void H;
  if (press > 0) { g.strokeStyle = `rgba(255,255,255,${0.9 * (1 - press)})`; g.lineWidth = u * 1.2; g.beginPath(); g.arc(x, y, u * (6 + 12 * press), 0, 7); g.stroke(); }
  g.save(); g.translate(x, y); g.rotate(-0.18);
  g.fillStyle = "#e6a985"; g.strokeStyle = "#241726"; g.lineWidth = u * 0.9; g.lineJoin = "round";
  // fist (below the finger): curled fingers + thumb
  const fx = -fw * 0.5, fy = fl - u * 2, fW = u * 26, fH = u * 22;
  g.beginPath(); g.roundRect(fx - u * 1, fy, fW, fH, u * 7); g.fill(); g.stroke();
  g.strokeStyle = "rgba(36,23,38,0.55)"; g.lineWidth = u * 0.7;
  for (let k = 1; k < 3; k++) { const cx = fx - u * 1 + fW * (0.42 + k * 0.17); g.beginPath(); g.moveTo(cx, fy + u * 2); g.quadraticCurveTo(cx + u * 1, fy + fH * 0.45, cx, fy + fH * 0.75); g.stroke(); }
  g.fillStyle = "#e6a985"; g.strokeStyle = "#241726"; g.lineWidth = u * 0.9;
  g.beginPath(); g.ellipse(fx + u * 3, fy + fH * 0.62, u * 9, u * 5, -0.5, 0, 7); g.fill(); g.stroke();        // thumb across the front
  // index finger
  g.beginPath(); g.moveTo(-fw / 2, 0); g.arc(0, 0, fw / 2, Math.PI, 0); g.lineTo(fw / 2, fl + u * 1); g.lineTo(-fw / 2, fl + u * 1); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#f6d8c8"; g.beginPath(); g.roundRect(-fw * 0.3, -fw * 0.3, fw * 0.6, fw * 0.7, fw * 0.25); g.fill();
  g.strokeStyle = "rgba(36,23,38,0.4)"; g.lineWidth = u * 0.5; g.beginPath(); g.moveTo(-fw * 0.35, fl * 0.55); g.quadraticCurveTo(0, fl * 0.6, fw * 0.35, fl * 0.55); g.stroke();
  g.restore();
};

// ---------------- lock + home ----------------
export const drawLock = (g: CanvasRenderingContext2D, W: number, H: number, on = 1) => {
  wallpaper(g, W, H); const u = W / 100; status(g, W, "#ffffff");
  txt(g, "Saturday, November 21", W / 2, u * 30, u * 5, "#ffffff", "600"); txt(g, "12:41", W / 2, u * 46, u * 24, "#ffffff", "700");
  rr(g, W * 0.34, H - u * 5, W * 0.32, u * 1.4, u * 0.7, "#ffffff");
  if (on < 1) { g.fillStyle = `rgba(8,8,14,${1 - on})`; g.fillRect(0, 0, W, H); }
};
const APPS: [string, string, string][] = [
  ["Messages", "#5ac46a", "bubble"], ["Calendar", "#ffffff", "cal"], ["Photos", "#ffffff", "flower"], ["Camera", "#9aa0aa", "lens"],
  ["Maps", "#9ed6c0", "pin"], ["Weather", "#6ab0f0", "sun"], ["Clock", "#2a2a34", "clock"], ["Notes", "#f6e9a8", "lines"],
  ["Music", "#f06a7a", "note"], ["Venmo", BLUE, "$"], ["Mail", "#5aa0f0", "env"], ["Settings", "#a0a4ae", "gear"],
  ["Calculator", "#3a3a40", "calc"], ["Health", "#ffffff", "heart"], ["Podcasts", "#a070d8", "pod"], ["Games", "#f4c95d", "pad"],
];
export const VENMO_I = 9;
export const iconRect = (W: number, i: number) => { const u = W / 100, c = i % 4, r = Math.floor(i / 4), s = u * 17; return { x: u * (8 + c * 22.5), y: u * (22 + r * 30), s }; };
const glyph = (g: CanvasRenderingContext2D, kind: string, cx: number, cy: number, s: number) => {
  g.fillStyle = "#ffffff"; g.strokeStyle = "#ffffff"; g.lineWidth = s * 0.08; g.lineCap = "round";
  switch (kind) {
    case "$": txt(g, "$", cx, cy + s * 0.03, s * 0.72, "#ffffff", "800"); break;
    case "bubble": g.beginPath(); g.ellipse(cx, cy, s * 0.32, s * 0.25, 0, 0, 7); g.fill(); break;
    case "cal": txt(g, "21", cx, cy + s * 0.08, s * 0.42, "#2a2a34", "700"); txt(g, "SAT", cx, cy - s * 0.24, s * 0.14, "#e8574a", "700"); break;
    case "flower": for (let k = 0; k < 6; k++) { g.fillStyle = ["#f4c95d", "#f06a7a", "#a070d8", "#5aa0f0", "#5ac46a", "#f3a995"][k]; g.beginPath(); g.ellipse(cx + Math.cos(k) * s * 0.15, cy + Math.sin(k) * s * 0.15, s * 0.14, s * 0.08, k, 0, 7); g.fill(); } break;
    case "lens": g.fillStyle = "#3a3a40"; g.beginPath(); g.arc(cx, cy, s * 0.22, 0, 7); g.fill(); g.strokeStyle = "#ffffff"; g.beginPath(); g.arc(cx, cy, s * 0.22, 0, 7); g.stroke(); break;
    case "pin": g.fillStyle = "#e8574a"; g.beginPath(); g.arc(cx, cy - s * 0.06, s * 0.15, 0, 7); g.fill(); g.beginPath(); g.moveTo(cx - s * 0.12, cy); g.lineTo(cx, cy + s * 0.25); g.lineTo(cx + s * 0.12, cy); g.fill(); break;
    case "sun": g.fillStyle = "#f4c95d"; g.beginPath(); g.arc(cx - s * 0.08, cy - s * 0.06, s * 0.16, 0, 7); g.fill(); g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(cx + s * 0.08, cy + s * 0.1, s * 0.22, s * 0.12, 0, 0, 7); g.fill(); break;
    case "clock": g.beginPath(); g.arc(cx, cy, s * 0.3, 0, 7); g.fill(); g.strokeStyle = "#2a2a34"; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy - s * 0.2); g.moveTo(cx, cy); g.lineTo(cx + s * 0.14, cy); g.stroke(); break;
    case "lines": g.strokeStyle = "#c8a870"; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(cx - s * 0.25, cy - s * 0.12 + k * s * 0.14); g.lineTo(cx + s * 0.25, cy - s * 0.12 + k * s * 0.14); g.stroke(); } break;
    case "note": g.beginPath(); g.arc(cx - s * 0.08, cy + s * 0.15, s * 0.09, 0, 7); g.fill(); g.fillRect(cx, cy - s * 0.25, s * 0.05, s * 0.4); g.fillRect(cx, cy - s * 0.25, s * 0.18, s * 0.06); break;
    case "env": g.fillRect(cx - s * 0.28, cy - s * 0.18, s * 0.56, s * 0.36); g.strokeStyle = "#5aa0f0"; g.beginPath(); g.moveTo(cx - s * 0.28, cy - s * 0.18); g.lineTo(cx, cy + s * 0.04); g.lineTo(cx + s * 0.28, cy - s * 0.18); g.stroke(); break;
    case "gear": g.beginPath(); g.arc(cx, cy, s * 0.22, 0, 7); g.fill(); g.fillStyle = "#a0a4ae"; g.beginPath(); g.arc(cx, cy, s * 0.09, 0, 7); g.fill(); break;
    case "calc": for (let k = 0; k < 9; k++) { g.fillStyle = k % 3 === 2 ? "#f4a040" : "#7a7a84"; g.beginPath(); g.arc(cx + ((k % 3) - 1) * s * 0.2, cy + (Math.floor(k / 3) - 1) * s * 0.2, s * 0.07, 0, 7); g.fill(); } break;
    case "heart": g.fillStyle = "#f06a7a"; g.beginPath(); g.arc(cx - s * 0.09, cy - s * 0.04, s * 0.11, 0, 7); g.arc(cx + s * 0.09, cy - s * 0.04, s * 0.11, 0, 7); g.fill(); g.beginPath(); g.moveTo(cx - s * 0.2, cy); g.lineTo(cx, cy + s * 0.22); g.lineTo(cx + s * 0.2, cy); g.fill(); break;
    case "pod": g.beginPath(); g.arc(cx, cy - s * 0.04, s * 0.1, 0, 7); g.fill(); g.beginPath(); g.arc(cx, cy - s * 0.04, s * 0.22, Math.PI * 0.8, Math.PI * 2.2); g.stroke(); break;
    case "pad": g.fillStyle = "#ffffff"; g.beginPath(); g.roundRect(cx - s * 0.3, cy - s * 0.13, s * 0.6, s * 0.26, s * 0.12); g.fill(); break;
  }
};
/** home screen; hi = the payment icon highlighted (bounce + ring); tap = finger pressing it (0 none, >0 press) */
export const drawHome = (g: CanvasRenderingContext2D, W: number, H: number, hi = 0, tapIn = 0, press = 0) => {
  wallpaper(g, W, H); status(g, W, "#ffffff"); const u = W / 100;
  APPS.forEach(([name, col, kind], i) => {
    const { x, y, s } = iconRect(W, i); const isV = i === VENMO_I;
    const sc = isV ? (1 + 0.18 * Math.sin(Math.PI * clamp01(hi * 1.6)) * (hi < 0.62 ? 1 : 0) + 0.06 * sstep(hi)) * (1 - 0.08 * press) : 1;
    g.save(); g.translate(x + s / 2, y + s / 2); g.scale(sc, sc);
    g.shadowColor = "rgba(40,20,60,0.25)"; g.shadowBlur = u * 2; g.shadowOffsetY = u * 0.6; rr(g, -s / 2, -s / 2, s, s, s * 0.24, col); g.shadowColor = "transparent";
    glyph(g, kind, 0, 0, s); g.restore();
    txt(g, name, x + s / 2, y + s + u * 4, u * 3.4, "#ffffff", isV && hi > 0 ? "800" : "600");
  });
  // the dock
  rr(g, u * 4, H - u * 30, u * 92, u * 24, u * 8, "rgba(255,255,255,0.35)");
  ["#5ac46a", "#5aa0f0", "#ffffff", "#f06a7a"].forEach((c, k) => rr(g, u * (9 + k * 22.5), H - u * 26.5, u * 17, u * 17, u * 4, c));
  if (hi > 0) { const { x, y, s } = iconRect(W, VENMO_I); g.strokeStyle = "#e8574a"; g.lineWidth = u * 1.6; g.beginPath(); g.ellipse(x + s / 2, y + s / 2 + u * 2.2, s * 0.85, s * 0.95, 0, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * sstep(hi * 1.4)); g.stroke(); }
  if (tapIn > 0) { const { x, y, s } = iconRect(W, VENMO_I); finger(g, W, H, x + s * 0.55, lerpN(H * 1.05, y + s * 0.55, sstep(tapIn)), press); }
};
const lerpN = (a: number, b: number, t: number) => a + (b - a) * t;

// ---------------- the payment app ----------------
const PEOPLE = ["Sam Rivera", "Jordan P.", "Mom", "Riley K.", "Coach Dan", "Priya S.", "Ethan W.", "Grandma", "Noah T.", "Maya L.", "Ben C.", "Chloe R.", "Dev M.", "Hannah J.", "Leo F.", "Zoe A.", "Marcus B.", "Ava G."];
const AV = ["#5ac46a", "#f3a995", "#c9b8e8", "#f4c95d", "#a9c8ec", "#9ed6c0"];
const avatar = (g: CanvasRenderingContext2D, x: number, y: number, r: number, name: string, i: number) => { g.fillStyle = AV[i % AV.length]; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); txt(g, name[0], x, y + r * 0.05, r * 1.05, "#ffffff", "700"); };
const appHeader = (g: CanvasRenderingContext2D, W: number, title: string) => { const u = W / 100; g.fillStyle = BLUE; g.fillRect(0, 0, W, u * 30); status(g, W, "#ffffff"); txt(g, title, W / 2, u * 19, u * 6.2, "#ffffff", "700"); };
export const ROW0 = 50, ROWH = 17;   // in u: first row centre y and row pitch
/** people list. scroll in u (positive = scrolled down), ring 0..1 around the top row, arrow 0..1, glow on row 0, tap finger on row 0 */
export const drawPeople = (g: CanvasRenderingContext2D, W: number, H: number, p: { scroll?: number; ring?: number; arrow?: number; tapIn?: number; press?: number; fingerY?: number; open?: number }) => {
  const u = W / 100;
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, H);
  g.save(); g.beginPath(); g.rect(0, u * 30, W, H - u * 30); g.clip();
  const sc = (p.scroll ?? 0) * u;
  // search bar + label
  rr(g, u * 5, u * 34 - sc, u * 90, u * 9, u * 4.5, "#eef1f5"); txt(g, "Search people", u * 14, u * 38.5 - sc, u * 4, "#8a90a0", "500", "left");
  g.strokeStyle = "#8a90a0"; g.lineWidth = u * 0.7; g.beginPath(); g.arc(u * 10, u * 38 - sc, u * 1.8, 0, 7); g.stroke();
  PEOPLE.forEach((n, i) => {
    const y = u * (ROW0 + i * ROWH) + u * 4 - sc; if (y < u * 20 || y > H + u * 20) return;
    if (i === 0 && (p.ring ?? 0) > 0) { g.fillStyle = `rgba(61,143,224,${0.14 * sstep((p.ring ?? 0) * 2)})`; g.fillRect(0, y - u * 8, W, u * 16); }
    avatar(g, u * 14, y, u * 6, n, i); txt(g, n, u * 25, y - u * 1.8, u * 4.6, "#1a1a22", "700", "left"); txt(g, "@" + n.toLowerCase().replace(/[^a-z]/g, "-").replace(/-+$/, ""), u * 25, y + u * 3.4, u * 3.4, "#8a90a0", "500", "left");
    g.fillStyle = "#e6e8ee"; g.fillRect(u * 25, y + u * 8.3, W, u * 0.3);
  });
  g.restore();
  appHeader(g, W, "Pay & Request");
  const ring = p.ring ?? 0; if (ring > 0) { const y = u * (ROW0 + 4) - sc; g.strokeStyle = "#e8574a"; g.lineWidth = u * 1.6; g.beginPath(); g.ellipse(W * 0.5, y, u * 46, u * 9.5, 0, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * sstep(ring * 1.3)); g.stroke(); }
  const ar = p.arrow ?? 0; if (ar > 0) { const y = u * (ROW0 + 4) - sc, k = back(ar), x0 = u * 86, bob = Math.sin(ar * 12) * u * 1.2 * (1 - clamp01(ar)); g.save(); g.translate(x0 + bob, y + u * 18); g.scale(k, k); g.fillStyle = "#e8574a"; g.strokeStyle = INKC; g.lineWidth = u * 0.8;
    g.beginPath(); g.moveTo(-u * 3, u * 10); g.lineTo(-u * 3, 0); g.lineTo(-u * 7, 0); g.lineTo(0, -u * 9); g.lineTo(u * 7, 0); g.lineTo(u * 3, 0); g.lineTo(u * 3, u * 10); g.closePath(); g.fill(); g.stroke();
    g.restore(); txt(g, "THE TOP", x0 - u * 1, y + u * 33 * Math.min(1, k), u * 4.2 * Math.min(1, k), "#e8574a", "800"); }
  if ((p.tapIn ?? 0) > 0) finger(g, W, H, W * 0.55, lerpN(H * 1.05, p.fingerY ?? u * 70, sstep(p.tapIn ?? 0)), p.press ?? 0);
};
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "<"];
export const keyPos = (W: number, H: number, k: string) => { const u = W / 100, i = KEYS.indexOf(k), c = i % 3, r = Math.floor(i / 3); return { x: u * (20 + c * 30), y: H - u * (88 - r * 17) }; };
/** key / Pay button positions in u from the left and u from the BOTTOM (for fxy) */
export const KEY_U = (k: string): [number, number] => { const i = KEYS.indexOf(k); return [20 + (i % 3) * 30, 88 - Math.floor(i / 3) * 17]; };
export const PAY_U: [number, number] = [74, 17];
/** amount screen: amt typed so far, pressed key glow, the Pay button (payK = pulse, press = 0..1) */
export const drawAmount = (g: CanvasRenderingContext2D, W: number, H: number, p: { amt: string; key?: string; keyK?: number; note?: number; payHi?: number; press?: number; tapIn?: number; tapTo?: "key" | "pay"; keyTo?: string; fxy?: [number, number] }) => {
  const u = W / 100; g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, H); appHeader(g, W, "");
  avatar(g, W / 2, u * 19, u * 6.5, "Sam", 0); txt(g, "Paying " + FRIEND_NAME + " Rivera", W / 2, u * 37, u * 4.4, "#1a1a22", "700");
  const amt = "$" + (p.amt || "0"); txt(g, amt, W / 2, u * 60, u * 26, p.amt ? "#1a1a22" : "#c4c8d2", "700");
  rr(g, u * 10, u * 79, u * 80, u * 10, u * 5, "#eef1f5"); txt(g, (p.note ?? 0) > 0.5 ? "lunch" : "What's it for?", W / 2, u * 84, u * 4.2, (p.note ?? 0) > 0.5 ? "#1a1a22" : "#8a90a0", "500");
  KEYS.forEach((k) => { const { x, y } = keyPos(W, H, k); if (p.key === k && (p.keyK ?? 0) > 0) { g.fillStyle = `rgba(61,143,224,${0.25 * (1 - (p.keyK ?? 0))})`; g.beginPath(); g.arc(x, y, u * 8, 0, 7); g.fill(); } txt(g, k === "<" ? "⌫" : k, x, y, u * 8, "#1a1a22", "500"); });
  // buttons
  const by = H - u * 24, pk = p.payHi ?? 0, pr = p.press ?? 0;
  rr(g, u * 6, by, u * 42, u * 13, u * 6.5, "#ffffff"); g.strokeStyle = BLUE; g.lineWidth = u * 0.7; g.beginPath(); g.roundRect(u * 6, by, u * 42, u * 13, u * 6.5); g.stroke(); txt(g, "Request", u * 27, by + u * 6.5, u * 5, BLUE, "700");
  g.save(); const s = (1 + 0.05 * Math.sin(pk * Math.PI * 6) * (1 - pr)) * (1 - 0.07 * pr); g.translate(u * 73, by + u * 6.5); g.scale(s, s);
  if (pk > 0) { g.shadowColor = "rgba(61,143,224,0.7)"; g.shadowBlur = u * 5 * pk; }
  rr(g, -u * 21, -u * 6.5, u * 42, u * 13, u * 6.5, pr > 0.3 ? BLUE_D : BLUE); g.shadowColor = "transparent"; txt(g, "Pay", 0, 0, u * 5.4, "#ffffff", "800"); g.restore();
  if ((p.tapIn ?? 0) > 0) { const t = p.fxy ? { x: p.fxy[0] * u, y: H - p.fxy[1] * u } : p.tapTo === "pay" ? { x: u * 74, y: by + u * 7 } : keyPos(W, H, p.keyTo ?? "1"); finger(g, W, H, t.x, lerpN(H * 1.05, t.y, sstep(p.tapIn ?? 0)), pr || (p.keyK ?? 0)); }
};
/** the done screen: k = 0..1 check draw-in */
export const drawDone = (g: CanvasRenderingContext2D, W: number, H: number, k: number) => {
  const u = W / 100; g.fillStyle = BLUE; g.fillRect(0, 0, W, H); status(g, W, "#ffffff");
  const r = u * 20 * back(k * 1.3); g.fillStyle = "#ffffff"; g.beginPath(); g.arc(W / 2, H * 0.38, r, 0, 7); g.fill();
  const c = clamp01(k * 1.5 - 0.3); if (c > 0) { g.strokeStyle = BLUE; g.lineWidth = u * 4; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); const a = clamp01(c * 2), b = clamp01(c * 2 - 1);
    g.moveTo(W / 2 - u * 9, H * 0.38); g.lineTo(W / 2 - u * 9 + u * 6 * a, H * 0.38 + u * 6 * a); if (b > 0) g.lineTo(W / 2 - u * 3 + u * 13 * b, H * 0.38 + u * 6 - u * 15 * b); g.stroke(); }
  const t = clamp01(k * 2 - 0.6); g.globalAlpha = t; txt(g, "Paid " + FRIEND_NAME, W / 2, H * 0.55, u * 7, "#ffffff", "700"); txt(g, "$12.00", W / 2, H * 0.62, u * 12, "#ffffff", "800"); txt(g, "lunch", W / 2, H * 0.68, u * 4.6, "rgba(255,255,255,0.85)", "500"); g.globalAlpha = 1;
};
/** the friend's lock screen with the received-payment banner (k = 0..1 slide in) */
export const drawNotif = (g: CanvasRenderingContext2D, W: number, H: number, k: number) => {
  drawLock(g, W, H); const u = W / 100;
  if (k <= 0) return; const y = lerpN(-u * 30, u * 62, back(k));
  g.save(); g.shadowColor = "rgba(40,20,60,0.3)"; g.shadowBlur = u * 4; rr(g, u * 4, y, u * 92, u * 26, u * 5, "rgba(255,255,255,0.95)"); g.restore();
  rr(g, u * 8, y + u * 4, u * 9, u * 9, u * 2.2, BLUE); txt(g, "$", u * 12.5, y + u * 8.7, u * 6.5, "#ffffff", "800");
  txt(g, "VENMO", u * 20, y + u * 8.5, u * 3.4, "#6a7080", "700", "left"); txt(g, "now", u * 92, y + u * 8.5, u * 3.4, "#6a7080", "500", "right");
  txt(g, YOU_NAME + " paid you $12.00", u * 8, y + u * 16.5, u * 4.8, "#1a1a22", "700", "left"); txt(g, "lunch", u * 8, y + u * 22, u * 4.2, "#4a5060", "500", "left");
};

// ---------------- café register (customer screen) ----------------
export const drawReg = (g: CanvasRenderingContext2D, W: number, H: number, ok: number) => {
  g.fillStyle = "#1e2a30"; g.fillRect(0, 0, W, H);
  txt(g, "TOTAL", W / 2, H * 0.2, H * 0.14, "#9ed6c0", "700"); txt(g, "$12.00", W / 2, H * 0.52, H * 0.36, "#ffffff", "800");
  if (ok > 0) { g.globalAlpha = clamp01(ok * 2); txt(g, "APPROVED  ✓", W / 2, H * 0.84, H * 0.13, "#7ee08a", "800"); g.globalAlpha = 1; }
};

// ---------------- lesson board (lawn easel) ----------------
const writeOn = (g: CanvasRenderingContext2D, k: number, x: number, y: number, w: number, h: number, draw: () => void) => { if (k <= 0) return; g.save(); g.beginPath(); g.rect(x, y, w * clamp01(k), h); g.clip(); draw(); g.restore(); };
export const drawLesson2 = (g: CanvasRenderingContext2D, W: number, H: number, p: { head: number; l1: number; l2: number; amt: number; circ: number }) => {
  g.fillStyle = "#fdfdfb"; g.fillRect(0, 0, W, H); g.strokeStyle = "#e8e2d8"; g.lineWidth = W * 0.01; g.strokeRect(0, 0, W, H);
  g.textAlign = "center"; g.textBaseline = "middle";
  writeOn(g, p.head, 0, H * 0.04, W, H * 0.12, () => txt(g, "TODAY'S LESSON:", W / 2, H * 0.1, W * 0.09, "#e8574a", "700", "center", MARKER));
  writeOn(g, p.l1, 0, H * 0.17, W, H * 0.14, () => txt(g, "PAYING SOMEONE", W / 2, H * 0.24, W * 0.1, INKC, "700", "center", MARKER));
  writeOn(g, p.l2, 0, H * 0.31, W, H * 0.14, () => txt(g, "BACK", W / 2, H * 0.38, W * 0.14, INKC, "700", "center", MARKER));
  writeOn(g, p.amt, 0, H * 0.48, W, H * 0.3, () => txt(g, "$12", W / 2, H * 0.64, W * 0.3, "#2a7a4a", "700", "center", MARKER));
  if (p.circ > 0) { g.strokeStyle = "#e8574a"; g.lineWidth = W * 0.022; g.lineCap = "round"; g.beginPath(); g.ellipse(W / 2, H * 0.64, W * 0.32, H * 0.13, -0.05, -2.2, -2.2 + 2.15 * Math.PI * sstep(p.circ)); g.stroke(); }
  if (p.circ > 0.9) txt(g, "(for lunch)", W / 2, H * 0.86, W * 0.075, "#6a6470", "700", "center", MARKER);
};

// ---------------- hand-held props (card units, drawn at the hand) ----------------
export const drawTray2D = (g: CanvasRenderingContext2D, x: number, y: number) => {
  g.save(); g.translate(x, y - 10); g.lineWidth = 6; g.strokeStyle = INKC;
  g.fillStyle = "#9ed6c0"; g.beginPath(); g.roundRect(-110, -8, 220, 22, 8); g.fill(); g.stroke();
  // sandwich
  g.fillStyle = "#e8b060"; g.beginPath(); g.moveTo(-90, -10); g.lineTo(-20, -10); g.lineTo(-55, -70); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#6aac56"; g.fillRect(-80, -30, 50, 8); g.fillStyle = "#f3a995"; g.fillRect(-76, -22, 44, 6);
  // cup
  g.fillStyle = "#fbf6ea"; g.beginPath(); g.moveTo(20, -10); g.lineTo(26, -80); g.lineTo(70, -80); g.lineTo(76, -10); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#f3a995"; g.fillRect(24, -56, 48, 18); g.strokeStyle = INKC; g.beginPath(); g.moveTo(52, -80); g.lineTo(62, -112); g.stroke();
  g.restore();
};
export const drawCard2D = (g: CanvasRenderingContext2D, x: number, y: number) => {
  g.save(); g.translate(x, y - 16); g.rotate(-0.3); g.lineWidth = 5; g.strokeStyle = INKC;
  g.fillStyle = "#f4c95d"; g.beginPath(); g.roundRect(-34, -22, 68, 44, 7); g.fill(); g.stroke(); g.fillStyle = "#c8962a"; g.fillRect(-26, -8, 16, 12); g.fillStyle = INKC; g.fillRect(-30, 10, 50, 4);
  g.restore();
};
/** a phone held up in a puppet hand (card units), screen glowing */
export const drawPhone2D = (g: CanvasRenderingContext2D, x: number, y: number) => {
  g.save(); g.translate(x, y - 70); g.rotate(-0.12);
  g.fillStyle = "#2a2a34"; g.strokeStyle = INKC; g.lineWidth = 6; g.beginPath(); g.roundRect(-36, -66, 72, 132, 14); g.fill(); g.stroke();
  const gr = g.createLinearGradient(-29, -58, 29, 58); gr.addColorStop(0, "#c9b8e8"); gr.addColorStop(1, "#f6e9a8"); g.fillStyle = gr; g.beginPath(); g.roundRect(-29, -58, 58, 116, 8); g.fill();
  g.restore();
};

// ---------------- fx cards ----------------
export const fxThought = (g: CanvasRenderingContext2D, W: number, H: number) => {
  g.fillStyle = "#ffffff"; g.strokeStyle = INKC; g.lineWidth = W * 0.02;
  for (const [x, y, r] of [[0.16, 0.92, 0.04], [0.26, 0.82, 0.06]] as [number, number, number][]) { g.beginPath(); g.arc(W * x, H * y, W * r, 0, 7); g.fill(); g.stroke(); }
  g.beginPath(); g.ellipse(W * 0.58, H * 0.42, W * 0.4, H * 0.32, 0, 0, 7); g.fill(); g.stroke();
  g.lineWidth = W * 0.014; g.fillStyle = "#e8b060"; g.beginPath(); g.moveTo(W * 0.3, H * 0.56); g.lineTo(W * 0.52, H * 0.56); g.lineTo(W * 0.41, H * 0.28); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = "#6aac56"; g.fillRect(W * 0.34, H * 0.46, W * 0.14, H * 0.03);
  txt(g, "$12", W * 0.72, H * 0.43, W * 0.17, "#2a7a4a", "800");
};
export const fxRing = (g: CanvasRenderingContext2D, W: number, H: number) => { g.strokeStyle = "#e8574a"; g.lineWidth = W * 0.06; g.beginPath(); g.ellipse(W / 2, H / 2, W * 0.42, H * 0.42, 0, 0, 7); g.stroke(); };
export const fxBuzz = (g: CanvasRenderingContext2D, W: number, H: number) => {
  g.strokeStyle = "#e8574a"; g.lineWidth = W * 0.05; g.lineCap = "round";
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { g.beginPath(); g.arc(W / 2, H / 2, W * (0.22 + k * 0.14), s > 0 ? -0.6 : Math.PI - 0.6, s > 0 ? 0.6 : Math.PI + 0.6); g.stroke(); }
};
export const fxSweat = (g: CanvasRenderingContext2D, W: number, H: number) => { g.fillStyle = "#a9d8f4"; g.strokeStyle = INKC; g.lineWidth = W * 0.04; g.beginPath(); g.moveTo(W / 2, H * 0.1); g.quadraticCurveTo(W * 0.85, H * 0.6, W / 2, H * 0.9); g.quadraticCurveTo(W * 0.15, H * 0.6, W / 2, H * 0.1); g.fill(); g.stroke(); };
export const fxSpark = (g: CanvasRenderingContext2D, W: number, H: number) => { g.strokeStyle = "#f4c95d"; g.lineWidth = W * 0.06; g.lineCap = "round"; for (let k = 0; k < 8; k++) { const a = (k / 8) * 2 * Math.PI; g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * W * 0.18, H / 2 + Math.sin(a) * H * 0.18); g.lineTo(W / 2 + Math.cos(a) * W * 0.42, H / 2 + Math.sin(a) * H * 0.42); g.stroke(); } };
export const CONFETTI = ["#e8574a", "#f4c95d", "#9ed6c0", "#a9c8ec", "#c9b8e8", "#f3a995"];
