// The four prints of the paper, drawn once as tiles and packed into the channels of one texture: pulp, pencil hatching,
// planks and shingles. 0.5 is the plain colour; darker and lighter than that shade it.
import * as THREE from "three";
import { rng } from "../../flat/geom";

const N = 512;
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function tile(draw: (c: Ctx, r: () => number) => void, seed: number): Uint8ClampedArray {
  const canvas = new OffscreenCanvas(N, N);
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  c.fillStyle = "rgb(128,128,128)";
  c.fillRect(0, 0, N, N);
  draw(c, rng(seed));
  return c.getImageData(0, 0, N, N).data;
}
/** Draw it nine times, so that nothing is cut at the seam. */
const wrapped = (c: Ctx, fn: () => void): void => {
  for (const x of [-N, 0, N]) for (const y of [-N, 0, N]) { c.save(); c.translate(x, y); fn(); c.restore(); }
};
const grey = (v: number, a: number): string => `rgba(${v},${v},${v},${a})`;

function blots(c: Ctx, r: () => number, n: number, size: number, a: number): void {
  for (let i = 0; i < n; i++) {
    const [x, y, s, v] = [r() * N, r() * N, size * (0.4 + r()), r() > 0.5 ? 235 : 25];
    wrapped(c, () => {
      const g = c.createRadialGradient(x, y, 0, x, y, s);
      g.addColorStop(0, grey(v, a)); g.addColorStop(1, grey(v, 0));
      c.fillStyle = g; c.fillRect(x - s, y - s, s * 2, s * 2);
    });
  }
}
function strokes(c: Ctx, r: () => number, n: number, len: number, angle: number, spread: number, a: number, w: number, dark = 0.6): void {
  for (let i = 0; i < n; i++) {
    const [x, y, l, t] = [r() * N, r() * N, len * (0.4 + r()), angle + (r() - 0.5) * spread];
    const [dx, dy, bend] = [Math.cos(t) * l, Math.sin(t) * l, (r() - 0.5) * l * 0.2];
    const style = grey(r() < dark ? 10 : 250, a * (0.5 + r()));
    const width = w * (0.5 + r());
    wrapped(c, () => {
      c.strokeStyle = style; c.lineWidth = width; c.lineCap = "round";
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + dx / 2 - bend, y + dy / 2 + bend, x + dx, y + dy); c.stroke();
    });
  }
}

const pulp = (c: Ctx, r: () => number): void => { blots(c, r, 70, 90, 0.16); strokes(c, r, 900, 18, 0, 6.28, 0.13, 1.4, 0.5); strokes(c, r, 120, 60, 0.2, 1, 0.1, 2.2, 0.5); };
const hatch = (c: Ctx, r: () => number): void => { blots(c, r, 40, 80, 0.16); strokes(c, r, 1500, 38, 0.35, 0.5, 0.34, 2, 0.6); strokes(c, r, 500, 26, 0.9, 0.5, 0.22, 1.8, 0.7); };
function wood(c: Ctx, r: () => number): void {
  const rows = 4;
  for (let i = 0; i < rows; i++) { c.fillStyle = grey(r() > 0.5 ? 200 : 60, 0.2); c.fillRect(0, (i * N) / rows, N, N / rows); }
  strokes(c, r, 900, 90, 0, 0.1, 0.24, 1.8, 0.62);
  blots(c, r, 14, 16, 0.5);
  for (let i = 0; i < rows; i++) {
    const y = (i * N) / rows;
    c.fillStyle = grey(0, 0.62); c.fillRect(0, y - 2.5, N, 5);
    c.fillStyle = grey(255, 0.34); c.fillRect(0, y + 3, N, 3);
    c.fillStyle = grey(0, 0.5); c.fillRect((r() * N) | 0, y, 4, N / rows);
  }
}
function shingle(c: Ctx, r: () => number): void {
  const [rows, cols] = [9, 8];
  const [h, w] = [N / rows, N / cols];
  for (let y = rows - 1; y >= 0; y--) for (let x = -1; x <= cols; x++) {
    const px = x * w + (y % 2 ? w / 2 : 0);
    const k = r();
    c.fillStyle = grey(Math.round(88 + k * 84), 1); c.fillRect(px, y * h, w, h);
    c.fillStyle = grey(0, 0.42); c.fillRect(px, y * h, w, 5); c.fillRect(px, y * h, 3, h);
    c.fillStyle = grey(255, 0.24); c.fillRect(px + 3, y * h + 6, w - 5, 3);
  }
  strokes(c, r, 900, 22, 1.4, 0.7, 0.2, 1.8, 0.55);
  blots(c, r, 30, 70, 0.18);
}

let made: THREE.DataTexture | null = null;
export function prints(): THREE.DataTexture {
  if (made) return made;
  const layers = [tile(pulp, 5), tile(hatch, 9), tile(wood, 14), tile(shingle, 23)];
  const data = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) for (let k = 0; k < 4; k++) data[i * 4 + k] = layers[k][i * 4];
  made = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  made.wrapS = made.wrapT = THREE.RepeatWrapping;
  made.magFilter = THREE.LinearFilter; made.minFilter = THREE.LinearMipmapLinearFilter;
  made.generateMipmaps = true; made.anisotropy = 8; made.needsUpdate = true;
  return made;
}
