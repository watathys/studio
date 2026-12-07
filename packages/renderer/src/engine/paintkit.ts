// Ported from the Lantern Pro engine: templates/lantern-pro/getup-kit/src/paintkit.ts
// (c) Thys; engine lineage MIT, see packages/renderer/LICENSE and THIRD_PARTY_NOTICES.md. Do not import from the reference folder at runtime.
// Painted texture kit (lookdev 2026-11): procedural Canvas2D "hand-painted" surfaces for sets, so rooms and streets
// carry the pattern detail of a painted background without image assets. Every painter is deterministic (seeded),
// draws in display colours, and returns a repeating sRGB CanvasTexture. Style rules: no pure black (darkest = deep
// warm brown/plum), dark gaps + light top edges on every element (reads as relief), gentle per-element colour jitter.
import * as THREE from "three";

export const rnd = (i: number, k = 0) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
const hex = (h: string) => { const c = new THREE.Color(h); return [c.r, c.g, c.b].map((v) => Math.round(v * 255)); };
/** jitter a hex colour in value (dv) and warmth (dw) */
export const jit = (h: string, dv: number, dw = 0) => { const [r, g, b] = hex(h); const k = 1 + dv; return `rgb(${Math.min(255, r * k + dw * 12)|0},${Math.min(255, g * k)|0},${Math.min(255, b * k - dw * 12)|0})`; };
const tex = (c: HTMLCanvasElement, rep: [number, number] = [1, 1]) => {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); return t;
};
const canvas = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")!] as const; };
const rrect = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
};

/** rough stone wall: staggered rounded stones, dark mortar, lit top edges, a few cracks */
export function stoneWall(seed = 1, base = "#8a7f86", mortar = "#3a2c30", rep: [number, number] = [1, 1]) {
  const [c, g] = canvas(1024, 1024);
  g.fillStyle = mortar; g.fillRect(0, 0, 1024, 1024);
  let y = 0, row = 0;
  while (y < 1024) {
    const h = 70 + 40 * rnd(seed * 31 + row, 1); let x = -60 * rnd(seed + row, 2);
    while (x < 1024) {
      const w = 100 + 90 * rnd(seed * 17 + row * 13 + x, 3), i = row * 50 + Math.floor(x);
      const col = jit(base, (rnd(i, 4) - 0.5) * 0.35, rnd(i, 5) - 0.5);
      rrect(g, x + 5, y + 5, w - 10, h - 10, 18 + 10 * rnd(i, 6)); g.fillStyle = col; g.fill();
      g.save(); g.clip();
      g.fillStyle = "rgba(255,240,220,0.18)"; g.fillRect(x, y, w, 10 + 6 * rnd(i, 7));                 // lit top
      g.fillStyle = "rgba(40,20,30,0.22)"; g.fillRect(x, y + h - 22, w, 22);                          // shaded bottom
      for (let k = 0; k < 6; k++) { g.fillStyle = `rgba(${rnd(i, 8 + k) > 0.5 ? "255,255,255" : "40,20,30"},0.06)`; g.beginPath(); g.arc(x + w * rnd(i, 20 + k), y + h * rnd(i, 30 + k), 6 + 14 * rnd(i, 40 + k), 0, 6.3); g.fill(); }
      g.restore();
      if (rnd(i, 9) > 0.85) { g.strokeStyle = "rgba(40,20,30,0.5)"; g.lineWidth = 2; g.beginPath(); g.moveTo(x + w * 0.3, y + 12); g.lineTo(x + w * 0.42, y + h * 0.5); g.lineTo(x + w * 0.36, y + h - 14); g.stroke(); }
      x += w;
    }
    y += h; row++;
  }
  return tex(c, rep);
}

/** wooden planks (floor or wall): long boards, grain lines, dark gaps, nail pairs at board ends */
export function planks(seed = 1, base = "#9a6a42", vertical = false, rep: [number, number] = [1, 1]) {
  const [c, g] = canvas(1024, 1024);
  const n = 8, bw = 1024 / n;
  for (let b = 0; b < n; b++) {
    let y = -400 * rnd(seed + b, 1);
    while (y < 1024) {
      const L = 300 + 400 * rnd(seed * 7 + b * 11 + y, 2), i = b * 100 + Math.floor(y);
      g.fillStyle = jit(base, (rnd(i, 3) - 0.5) * 0.3, (rnd(i, 4) - 0.5) * 0.6); g.fillRect(b * bw, y, bw, L);
      g.strokeStyle = "rgba(60,30,20,0.18)"; g.lineWidth = 2;
      for (let k = 0; k < 7; k++) { const x0 = b * bw + 8 + (bw - 16) * rnd(i, 10 + k); g.beginPath(); g.moveTo(x0, y); g.bezierCurveTo(x0 + 6, y + L * 0.3, x0 - 6, y + L * 0.6, x0 + 3 * (rnd(i, 20 + k) - 0.5), y + L); g.stroke(); }
      if (rnd(i, 5) > 0.6) { g.fillStyle = "rgba(60,30,20,0.35)"; g.beginPath(); g.ellipse(b * bw + bw * (0.3 + 0.4 * rnd(i, 6)), y + L * rnd(i, 7), 7, 12, 0, 0, 6.3); g.fill(); } // knot
      g.fillStyle = "rgba(255,230,190,0.16)"; g.fillRect(b * bw, y, 5, L);                              // lit edge
      g.fillStyle = "#3a2018"; g.fillRect(b * bw, y + L - 4, bw, 4);                                       // end gap
      g.fillStyle = "#2a1a16"; for (const s of [0.3, 0.7]) { g.beginPath(); g.arc(b * bw + bw * s, y + 14, 3.5, 0, 6.3); g.fill(); }
      y += L;
    }
    g.fillStyle = "#3a2018"; g.fillRect((b + 1) * bw - 5, 0, 5, 1024);                                     // side gap
  }
  const t = tex(c, rep); if (vertical) { t.rotation = 0; } return t;
}

/** lime plaster: warm cream with soft stains, hairline cracks and a darker skirting band near the floor */
export function plaster(seed = 1, base = "#e9d6b4", rep: [number, number] = [1, 1]) {
  const [c, g] = canvas(1024, 1024);
  g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
  for (let k = 0; k < 40; k++) {
    const x = 1024 * rnd(seed * 3 + k, 1), y = 1024 * rnd(seed * 5 + k, 2), r = 60 + 200 * rnd(k, 3);
    const gr = g.createRadialGradient(x, y, 0, x, y, r); const dark = rnd(k, 4) > 0.45;
    gr.addColorStop(0, dark ? "rgba(140,100,70,0.12)" : "rgba(255,250,235,0.14)"); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  g.strokeStyle = "rgba(110,80,60,0.35)"; g.lineWidth = 1.5;
  for (let k = 0; k < 5; k++) { let x = 1024 * rnd(seed + k, 9), y = 1024 * rnd(seed + k, 10); g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 6; s++) { x += 30 * (rnd(k * 9 + s, 11) - 0.5); y += 25 + 20 * rnd(k * 9 + s, 12); g.lineTo(x, y); } g.stroke(); }
  return tex(c, rep);
}

/** patterned rug: border bands, a field of diamonds and tassels, deep red / navy / gold */
export function rug(seed = 1, field = "#9a2d2a", band = "#22305a", gold = "#e0a640") {
  const [c, g] = canvas(1024, 640);
  g.fillStyle = field; g.fillRect(0, 0, 1024, 640);
  const bands: [number, string][] = [[0, band], [26, gold], [36, band], [70, gold], [78, field]];
  for (const [o, col] of bands) { g.strokeStyle = col; g.lineWidth = o === 0 ? 52 : 10; g.strokeRect(o + 26, o + 26, 1024 - 2 * (o + 26), 640 - 2 * (o + 26)); }
  for (let x = 0; x < 1024; x += 40) { g.fillStyle = gold; g.beginPath(); g.moveTo(x + 20, 4); g.lineTo(x + 34, 20); g.lineTo(x + 20, 36); g.lineTo(x + 6, 20); g.closePath(); g.fill(); g.beginPath(); g.moveTo(x + 20, 604); g.lineTo(x + 34, 620); g.lineTo(x + 20, 636); g.lineTo(x + 6, 620); g.closePath(); g.fill(); }
  for (let iy = 0; iy < 4; iy++) for (let ix = 0; ix < 7; ix++) {
    const cx = 170 + ix * 115, cy = 190 + iy * 85, s = 36;
    g.fillStyle = (ix + iy) % 2 ? band : gold; g.beginPath(); g.moveTo(cx, cy - s); g.lineTo(cx + s, cy); g.lineTo(cx, cy + s); g.lineTo(cx - s, cy); g.closePath(); g.fill();
    g.fillStyle = field; g.beginPath(); g.moveTo(cx, cy - s * 0.45); g.lineTo(cx + s * 0.45, cy); g.lineTo(cx, cy + s * 0.45); g.lineTo(cx - s * 0.45, cy); g.closePath(); g.fill();
  }
  g.fillStyle = "rgba(0,0,0,0.08)"; for (let k = 0; k < 2000; k++) g.fillRect(1024 * rnd(k, 1), 640 * rnd(k, 2), 2, 1); // weave
  return tex(c);
}

/** woven fabric / banner: vertical stripes or a solid colour with a gold edge and an emblem circle */
export function banner(seed = 1, col = "#7a2a3a", trim = "#e0a640") {
  const [c, g] = canvas(256, 768);
  g.fillStyle = col; g.fillRect(0, 0, 256, 768);
  g.fillStyle = trim; g.fillRect(0, 0, 256, 18); g.fillRect(0, 0, 14, 768); g.fillRect(242, 0, 14, 768);
  g.strokeStyle = trim; g.lineWidth = 10; g.beginPath(); g.arc(128, 300, 70, 0, 6.3); g.stroke();
  g.fillStyle = trim; for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283 + rnd(seed, 1); g.beginPath(); g.arc(128 + 40 * Math.cos(a), 300 + 40 * Math.sin(a), 12, 0, 6.3); g.fill(); }
  g.beginPath(); g.moveTo(0, 700); g.lineTo(128, 768); g.lineTo(256, 700); g.lineTo(256, 768); g.lineTo(0, 768); g.closePath(); g.globalCompositeOperation = "destination-out"; g.fill(); g.globalCompositeOperation = "source-over";
  return tex(c);
}

/** cobbled street: rounded setts in staggered rows, warm grey with lit tops, dark joints, a few greener weeds */
export function cobbles(seed = 1, base = "#b8a890", rep: [number, number] = [1, 1]) {
  const [c, g] = canvas(1024, 1024);
  g.fillStyle = "#5a4a44"; g.fillRect(0, 0, 1024, 1024);
  let y = 0, r = 0;
  while (y < 1024) { const h = 44 + 10 * rnd(seed + r, 1); let x = -40 * rnd(seed + r, 2) - (r % 2) * 30;
    while (x < 1024) { const w = 54 + 26 * rnd(seed * 3 + r * 17 + x, 3), i = r * 60 + Math.floor(x);
      rrect(g, x + 3, y + 3, w - 6, h - 6, 12); g.fillStyle = jit(base, (rnd(i, 4) - 0.5) * 0.3, (rnd(i, 5) - 0.5) * 0.8); g.fill();
      g.save(); g.clip(); g.fillStyle = "rgba(255,248,230,0.22)"; g.fillRect(x, y, w, 8); g.fillStyle = "rgba(50,30,30,0.2)"; g.fillRect(x, y + h - 12, w, 12); g.restore();
      if (rnd(i, 6) > 0.93) { g.fillStyle = "#6a8a3a"; for (let k = 0; k < 4; k++) g.fillRect(x + w * rnd(i, 7 + k), y + h - 6, 3, -8 - 6 * rnd(i, 11 + k)); }
      x += w; }
    y += h; r++; }
  return tex(c, rep);
}

/** clay roof tiles: overlapping rows of rounded tile ends, terracotta with per-tile variation and dark gaps */
export function roofTiles(seed = 1, base = "#b85a3a", rep: [number, number] = [1, 1]) {
  const [c, g] = canvas(512, 512);
  g.fillStyle = "#4a2420"; g.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 12; r++) for (let k = -1; k < 12; k++) {
    const x = k * 46 + (r % 2) * 23, y = r * 44, i = r * 20 + k;
    g.fillStyle = jit(base, (rnd(seed + i, 1) - 0.5) * 0.3, (rnd(seed + i, 2) - 0.5));
    g.beginPath(); g.moveTo(x + 2, y); g.lineTo(x + 44, y); g.lineTo(x + 44, y + 34); g.arc(x + 23, y + 34, 21, 0, Math.PI); g.closePath(); g.fill();
    g.fillStyle = "rgba(255,230,200,0.2)"; g.fillRect(x + 4, y + 2, 8, 34);
  }
  return tex(c, rep);
}

/** half-timbered facade: plaster panels, dark timber frame with braces, windows with shutters + flower boxes, a door */
export function facade(seed = 1, plasterCol = "#efe0c0", timber = "#5a3a2a", shutter = "#3a6a8a", floors = 2, bays = 3, door = true) {
  const W = 256 * bays, H = 300 * floors, [c, g] = canvas(W, H);
  g.fillStyle = plasterCol; g.fillRect(0, 0, W, H);
  for (let k = 0; k < 30; k++) { const x = W * rnd(seed + k, 1), y = H * rnd(seed + k, 2), rr = 30 + 80 * rnd(k, 3); const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, rnd(k, 4) > 0.5 ? "rgba(150,110,80,0.12)" : "rgba(255,255,245,0.14)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(x - rr, y - rr, 2 * rr, 2 * rr); }
  g.fillStyle = timber; g.strokeStyle = timber;
  for (let f = 0; f <= floors; f++) g.fillRect(0, f * 300 - (f === floors ? 18 : 9), W, 18);
  for (let b = 0; b <= bays; b++) g.fillRect(b * 256 - 9, 0, 18, H);
  g.lineWidth = 14;
  for (let f = 0; f < floors; f++) for (let b = 0; b < bays; b++) if ((b + f + seed) % 2 === 0) { g.beginPath(); g.moveTo(b * 256, f * 300 + 300); g.lineTo(b * 256 + 80, f * 300); g.stroke(); g.beginPath(); g.moveTo(b * 256 + 256, f * 300 + 300); g.lineTo(b * 256 + 176, f * 300); g.stroke(); }
  for (let f = 0; f < floors; f++) for (let b = 0; b < bays; b++) {
    const isDoor = door && f === floors - 1 && b === Math.floor(bays / 2);
    const cx = b * 256 + 128, y0 = f * 300 + (isDoor ? 90 : 70), ww = isDoor ? 90 : 80, hh = isDoor ? 210 : 120;
    g.fillStyle = "#2a1e24"; g.fillRect(cx - ww / 2 - 6, y0 - 6, ww + 12, hh + 12);
    if (isDoor) { g.fillStyle = "#7a4a2a"; g.fillRect(cx - ww / 2, y0, ww, hh); g.fillStyle = "rgba(0,0,0,0.25)"; for (let k = 1; k < 4; k++) g.fillRect(cx - ww / 2 + k * ww / 4, y0, 3, hh); g.fillStyle = "#e0b84a"; g.beginPath(); g.arc(cx + 30, y0 + 110, 6, 0, 6.3); g.fill(); continue; }
    const gl = g.createLinearGradient(0, y0, 0, y0 + hh); gl.addColorStop(0, "#9ad0f0"); gl.addColorStop(1, "#3a6a9a"); g.fillStyle = gl; g.fillRect(cx - ww / 2, y0, ww, hh);
    g.fillStyle = "rgba(255,255,255,0.35)"; g.beginPath(); g.moveTo(cx - ww / 2 + 10, y0 + hh - 10); g.lineTo(cx - ww / 2 + 40, y0 + 10); g.lineTo(cx - ww / 2 + 55, y0 + 10); g.lineTo(cx - ww / 2 + 25, y0 + hh - 10); g.fill();
    g.fillStyle = "#3a2a24"; g.fillRect(cx - 3, y0, 6, hh); g.fillRect(cx - ww / 2, y0 + hh / 2 - 3, ww, 6);
    g.fillStyle = shutter; for (const s of [-1, 1]) { const sx = cx + s * (ww / 2 + 6) - (s < 0 ? 40 : 0); g.fillRect(sx, y0 - 4, 40, hh + 8); g.fillStyle = "rgba(0,0,0,0.2)"; for (let k = 1; k < 6; k++) g.fillRect(sx, y0 + k * hh / 6, 40, 3); g.fillStyle = shutter; }
    g.fillStyle = "#6a4a2a"; g.fillRect(cx - ww / 2 - 10, y0 + hh + 6, ww + 20, 18);
    for (let k = 0; k < 9; k++) { g.fillStyle = ["#e04a5a", "#f0c040", "#ffffff", "#c060c0"][Math.floor(rnd(seed * 9 + f * 3 + b + k, 5) * 4)]; g.beginPath(); g.arc(cx - ww / 2 + 4 + k * (ww + 12) / 9, y0 + hh + 2 - 6 * rnd(k, 6), 7, 0, 6.3); g.fill(); g.fillStyle = "#4a7a2a"; g.fillRect(cx - ww / 2 + k * (ww + 12) / 9, y0 + hh + 4, 8, 4); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
