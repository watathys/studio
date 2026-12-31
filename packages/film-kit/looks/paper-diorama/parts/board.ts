// Boards: whatever has words on it. The words are pencil and paint on a sheet that is pinned in a frame; when they
// change, the sheet turns over.
import * as THREE from "three";
import { rng } from "./geom";
import { fitText, measurer } from "./text";
import { printedMaterial, type Weather } from "./card";
import { Kit } from "./kit";

const ROUND = "Fredoka";
export interface BoardSpec { at: readonly [number, number, number]; w: number; h: number; lean: number }
const PX = 420; // pixels a metre

/** Nothing written yet: a little landscape in pencil and paint, or in chalk. */
function picture(c: OffscreenCanvasRenderingContext2D, W: number, H: number, chalk: boolean): void {
  const ink = (fill: string) => { if (chalk) { c.strokeStyle = "rgba(246,236,208,0.75)"; c.lineWidth = 7; c.stroke(); } else { c.fillStyle = fill; c.fill(); c.strokeStyle = "rgba(70,40,25,0.45)"; c.lineWidth = 4; c.stroke(); } };
  c.save();
  c.beginPath(); c.rect(24, 24, W - 48, H - 48); c.clip();
  c.beginPath(); c.arc(W * 0.74, H * 0.3, Math.min(W, H) * 0.1, 0, 7); ink("#e6ab3f");
  const hill = (y: number, a: number, p: number, fill: string) => { c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 12) c.lineTo(x, y + a * Math.sin(x / W * 5 + p)); c.lineTo(W, H); c.closePath(); ink(fill); };
  hill(H * 0.6, H * 0.07, 0.5, "#b9bd6e"); hill(H * 0.74, H * 0.05, 2.6, "#8ba04a");
  [[0.2, 0.3], [0.31, 0.24], [0.86, 0.26]].forEach(([x, s]) => { for (let i = 0; i < 3; i++) { const [y, w] = [H * (0.82 - i * s * 0.24), H * s * (0.36 - i * 0.08)]; c.beginPath(); c.moveTo(W * x - w, y); c.lineTo(W * x + w, y); c.lineTo(W * x, y - H * s * 0.45); c.closePath(); ink("#4f7a48"); } });
  c.restore();
}

function sheet(words: string | null, w: number, h: number, tone: { paper: string; ink: string }): THREE.CanvasTexture {
  const [W, H] = [Math.round(w * PX), Math.round(h * PX)];
  const canvas = new OffscreenCanvas(W, H);
  const c = canvas.getContext("2d")!;
  const r = rng(W + (words?.length ?? 0));
  c.fillStyle = tone.paper; c.fillRect(0, 0, W, H);
  c.lineCap = "round";
  for (let i = 0; i < 900; i++) { const [x, y, l] = [r() * W, r() * H, 12 + r() * 40]; c.strokeStyle = r() > 0.5 ? "rgba(120,80,40,0.07)" : "rgba(255,255,255,0.12)"; c.lineWidth = 1 + r() * 2.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y + l * 0.2); c.stroke(); }
  c.strokeStyle = "rgba(70,40,25,0.5)"; c.lineWidth = 4; c.strokeRect(16, 16, W - 32, H - 32);
  if (words) {
    const font = (px: number) => `600 ${px}px "${ROUND}"`;
    const fit = fitText(words, W * 0.84, H * 0.78, measurer(c as unknown as CanvasRenderingContext2D, font), 1.08, H * 0.62);
    c.font = font(fit.size); c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = tone.ink;
    fit.lines.forEach((line, i) => c.fillText(line, W / 2, H / 2 + (i - (fit.lines.length - 1) / 2) * fit.size * 1.08 + fit.size * 0.04));
    // pencil strokes over the paint
    c.globalCompositeOperation = "source-atop"; c.strokeStyle = "rgba(255,240,215,0.14)"; c.lineWidth = 2.5;
    for (let i = 0; i < 260; i++) { const [x, y] = [r() * W, r() * H]; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 34, y + 11); c.stroke(); }
  } else picture(c, W, H, tone.ink === "#f6ecd0");
  const t = new THREE.CanvasTexture(canvas as unknown as HTMLCanvasElement);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export type BoardLook = "pinned" | "legs" | "hung" | "slate" | "card";
export class Board {
  readonly group = new THREE.Group();
  private leaf = new THREE.Group();
  private mat: THREE.MeshLambertMaterial;
  private sheets = new Map<string, THREE.Texture>();
  private tone: { paper: string; ink: string };

  constructor(private spec: BoardSpec, look: BoardLook, card: THREE.Material, weather: Weather) {
    const { w, h, at } = spec;
    this.tone = look === "slate" ? { paper: "#34423c", ink: "#f6ecd0" } : { paper: "#f7edd6", ink: "#a3281b" };
    this.mat = printedMaterial(weather, this.text(null), { glow: look === "hung" || look === "slate" ? 0.5 : 0.3 });
    const k = new Kit();
    const wood = { c: look === "slate" ? "#9a6a40" : "#8a5733", print: "wood" as const };
    const t = look === "card" ? 0.03 : 0.07;
    k.at([0, -h / 2 - t, -0.04], () => k.box(w + t * 2, h + t * 2, 0.05, wood));
    for (const s of [-1, 1]) { k.at([s * (w / 2 + t / 2), -h / 2 - t, 0.005], () => k.box(t, h + t * 2, 0.05, wood)); k.at([0, s * (h / 2 + t / 2) - t / 2, 0.005], () => k.box(w, t, 0.05, wood)); }
    const frame = new THREE.Mesh(k.geometry(), card);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.mat);
    face.position.z = 0.016;
    for (const m of [frame, face]) { m.castShadow = m.receiveShadow = true; this.leaf.add(m); }
    this.leaf.rotation.x = -spec.lean;
    this.leaf.position.set(0, at[1], 0);
    this.group.add(this.leaf);
    if (look === "legs") {
      const p = new Kit();
      for (const s of [-1, 1]) p.bar([s * w * 0.38, 0, 0.08], [s * w * 0.36, at[1] + h * 0.4, -0.14 - spec.lean * h * 0.35], 0.1, { c: "#59331f", print: "hatch" }, 0.085);
      const m = new THREE.Mesh(p.geometry(), card); m.castShadow = m.receiveShadow = true;
      this.group.add(m);
    }
    this.group.position.set(at[0], 0, at[2]);
  }
  private text(words: string | null): THREE.Texture {
    const key = words ?? "";
    let t = this.sheets.get(key);
    if (!t) this.sheets.set(key, (t = sheet(words, this.spec.w, this.spec.h, this.tone)));
    return t;
  }
  /** `s`: seconds since the words changed from `was` to `is`. */
  show(was: string | null, is: string | null, s: number): void {
    const u = was === is ? 1 : Math.min(1, Math.max(0, s / 0.7));
    const k = u * u * (3 - 2 * u);
    this.mat.map = this.text(k < 0.5 ? was : is);
    this.leaf.rotation.x = -this.spec.lean + (k < 0.5 ? k : k - 1) * Math.PI;
  }
  dispose(): void { this.sheets.forEach((t) => t.dispose()); this.mat.dispose(); this.group.traverse((x) => { if (x instanceof THREE.Mesh) x.geometry.dispose(); }); }
}
