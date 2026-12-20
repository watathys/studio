// The face that is drawn on a paper head: pencil-shaded skin, dot eyes with a glint, thin brows and a small mouth.
import * as THREE from "three";
import type { FigureSpec } from "../../flat/figure";
import { hash, rng } from "../../flat/geom";
import { mix } from "../../flat/color";
import type { FaceSpec } from "../../flat/rig";

const N = 384;
const INK = "#2a1710";

export class Face {
  readonly texture: THREE.CanvasTexture;
  private canvas = new OffscreenCanvas(N, N);
  private ctx = this.canvas.getContext("2d")!;
  private skin: OffscreenCanvas;
  private last = "";

  constructor(private spec: FigureSpec, seed: number) {
    this.skin = this.base(seed);
    this.texture = new THREE.CanvasTexture(this.canvas as unknown as HTMLCanvasElement);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
  }

  private base(seed: number): OffscreenCanvas {
    const o = new OffscreenCanvas(N, N);
    const c = o.getContext("2d")!;
    const r = rng(seed + 1);
    const skin = this.spec.skin;
    c.fillStyle = skin; c.fillRect(0, 0, N, N);
    c.lineCap = "round";
    for (let i = 0; i < 620; i++) {
      const [x, y, l] = [r() * N, r() * N, 10 + r() * 26];
      c.strokeStyle = mix(skin, r() > 0.45 ? "#7a4526" : "#fff3dc", 0.45); c.globalAlpha = 0.16; c.lineWidth = 1 + r() * 2;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y + l * 0.35); c.stroke();
    }
    c.globalAlpha = 1;
    const g = c.createRadialGradient(N * 0.46, N * 0.42, N * 0.2, N / 2, N / 2, N * 0.52);
    g.addColorStop(0, "rgba(90,40,20,0)"); g.addColorStop(1, "rgba(90,40,20,0.34)");
    c.fillStyle = g; c.fillRect(0, 0, N, N);
    return o;
  }

  draw(f: FaceSpec, blink: boolean, look: number): void {
    const key = JSON.stringify([f, blink, look]);
    if (key === this.last) return;
    this.last = key;
    const c = this.ctx;
    const { spec } = this;
    c.drawImage(this.skin, 0, 0);
    c.lineCap = c.lineJoin = "round";
    const [cx, ey, ex] = [N / 2 + look * 14, N * 0.5, N * 0.145];
    c.globalAlpha = f.blush ? 0.5 : 0.24;
    c.fillStyle = "#d8573c";
    for (const s of [-1, 1]) { c.beginPath(); c.ellipse(cx + s * N * 0.215, N * 0.6, 24, 15, 0, 0, 7); c.fill(); }
    c.globalAlpha = 1;
    c.strokeStyle = c.fillStyle = INK;
    const [lx, ly] = [(f.look?.[0] ?? 0) * 1.4, (f.look?.[1] ?? 0) * 1.4];
    for (const s of [-1, 1] as const) {
      const x = cx + s * ex + lx;
      const y = ey + ly;
      const eye = blink ? "shut" : f.eyes;
      if (eye === "shut" || eye === "arc") { c.lineWidth = 8; c.beginPath(); c.arc(x, eye === "arc" ? y + 9 : y - 7, 16, eye === "arc" ? Math.PI * 1.1 : 0.15 * Math.PI, eye === "arc" ? Math.PI * 1.9 : 0.85 * Math.PI); c.stroke(); }
      else {
        const [rx, ry] = eye === "wide" ? [14, 22] : eye === "pin" ? [8, 9] : eye === "half" ? [13, 11] : eye === "squint" ? [15, 8] : [12.5, 18];
        if (eye === "wide" || eye === "pin") { c.fillStyle = "#fbf4e4"; c.beginPath(); c.ellipse(x, y, 23, 29, 0, 0, 7); c.fill(); c.lineWidth = 3; c.stroke(); c.fillStyle = INK; }
        c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill();
        c.fillStyle = "#fffaf0"; c.beginPath(); c.arc(x + 4, y - ry * 0.4, 4.2, 0, 7); c.fill(); c.fillStyle = INK;
      }
      const lift = f.brow[s < 0 ? 0 : 1] * 1.7;
      const inner = f.tilt * 2.2;
      c.lineWidth = 8; c.strokeStyle = mix(spec.hair, INK, 0.35);
      c.beginPath(); c.moveTo(x - s * 19, ey - 42 - lift + inner); c.quadraticCurveTo(x, ey - 50 - lift, x + s * 21, ey - 41 - lift - inner * 0.4); c.stroke();
      c.strokeStyle = INK;
    }
    c.lineWidth = 5; c.globalAlpha = 0.5; c.beginPath(); c.moveTo(cx + 2, N * 0.555); c.quadraticCurveTo(cx + 10, N * 0.59, cx - 3, N * 0.595); c.stroke(); c.globalAlpha = 1;
    this.mouth(f, cx, N * 0.675);
    if (spec.beard) this.beard(cx);
    if (spec.moustache) { c.fillStyle = mix(spec.hair, INK, 0.12); c.beginPath(); c.moveTo(cx, N * 0.615); c.quadraticCurveTo(cx + 46, N * 0.6, cx + 60, N * 0.66); c.quadraticCurveTo(cx + 26, N * 0.665, cx, N * 0.645); c.quadraticCurveTo(cx - 26, N * 0.665, cx - 60, N * 0.66); c.quadraticCurveTo(cx - 46, N * 0.6, cx, N * 0.615); c.fill(); }
    if (spec.glasses) { c.strokeStyle = "#3a2418"; c.lineWidth = 6; for (const s of [-1, 1]) { c.beginPath(); c.arc(cx + s * ex, ey, 34, 0, 7); c.stroke(); } c.beginPath(); c.moveTo(cx - ex + 34, ey - 3); c.lineTo(cx + ex - 34, ey - 3); c.stroke(); }
    this.texture.needsUpdate = true;
  }

  private mouth(f: FaceSpec, x: number, y: number): void {
    const c = this.ctx;
    c.lineWidth = 6.5; c.strokeStyle = "#5d2014";
    const open = (rx: number, ry: number) => { c.fillStyle = "#64140f"; c.beginPath(); c.ellipse(x, y + 4, rx, ry, 0, 0, 7); c.fill(); c.fillStyle = "#d0604e"; c.beginPath(); c.ellipse(x, y + 4 + ry * 0.5, rx * 0.6, ry * 0.42, 0, 0, 7); c.fill(); };
    const curve = (w: number, d: number, dx = 0) => { c.beginPath(); c.moveTo(x - w + dx, y); c.quadraticCurveTo(x + dx, y + d, x + w + dx, y - (dx ? 9 : 0)); c.stroke(); };
    switch (f.mouth) {
      case "smile": curve(27, 25); break;
      case "grin": c.fillStyle = "#64140f"; c.beginPath(); c.moveTo(x - 33, y - 5); c.quadraticCurveTo(x, y + 4, x + 33, y - 5); c.quadraticCurveTo(x + 22, y + 32, x, y + 32); c.quadraticCurveTo(x - 22, y + 32, x - 33, y - 5); c.fill(); c.fillStyle = "#fff6e6"; c.fillRect(x - 23, y - 1, 46, 8); break;
      case "flat": curve(17, 2); break;
      case "frown": curve(21, -19); break;
      case "small_o": open(10, 13); break;
      case "big_o": open(19, 24); break;
      case "smirk": curve(19, 12, 7); break;
      case "purse": curve(10, -3); break;
    }
  }

  private beard(x: number): void {
    const c = this.ctx;
    c.save(); c.strokeStyle = mix(this.spec.hair, "#000000", 0.1); c.lineWidth = 6;
    for (let i = 0; i < 130; i++) {
      const a = 0.12 * Math.PI + (i / 130) * 0.76 * Math.PI;
      const R = N * (0.33 + 0.14 * hash(i, 3));
      const [px, py] = [x + Math.cos(a) * R, N * 0.47 + Math.sin(a) * R];
      c.beginPath(); c.moveTo(px, py); c.lineTo(px + (hash(i) - 0.5) * 10, py + 26); c.stroke();
    }
    c.restore();
  }
  dispose(): void { this.texture.dispose(); }
}
