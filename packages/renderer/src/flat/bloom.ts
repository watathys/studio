// Wet paint reaching across paper: a mask that grows from a few drops, with soft fingers along its edge.
import { FRAME } from "./camera";
import { clamp, hash } from "./geom";
import { noise } from "./ink";

const [W, H] = [270, 480]; // the mask is worked out small and stretched: its edges are soft anyway
const fields = new Map<number, Float32Array>();

/** For every point, when the paint gets there: 0 first, 1 last. */
function field(seed: number): Float32Array {
  const have = fields.get(seed);
  if (have) return have;
  const n = noise(seed + 11);
  const drops = Array.from({ length: 6 }, (_, i) => [hash(seed, i, 1) * W, hash(seed, i, 2) * H, hash(seed, i, 3) * 52] as const);
  const out = new Float32Array(W * H);
  let most = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const near = Math.min(...drops.map(([dx, dy, late]) => Math.hypot(x - dx, y - dy) + late));
    const v = near + (n(x / 26, y / 26) - 0.5) * 92 + (n(x / 8, y / 8) - 0.5) * 26 + (n(x / 2.6, y / 2.6) - 0.5) * 7;
    out[y * W + x] = v;
    most = Math.max(most, v);
  }
  fields.clear();
  fields.set(seed, out.map((v) => clamp(v / most)));
  return fields.get(seed)!;
}

/** The mask once the paint has got as far as `u`; opaque where it is wet. `soft` = how wide its edge is. */
export function bloomMask(seed: number, u: number, soft = 0.06): OffscreenCanvas {
  const f = field(seed);
  const c = new OffscreenCanvas(W, H);
  const g = c.getContext("2d")!;
  const img = g.createImageData(W, H);
  const at = u * (1 + soft * 2) - soft;
  for (let i = 0; i < f.length; i++) img.data[i * 4 + 3] = 255 * clamp((at - f[i]!) / soft + 0.5);
  g.putImageData(img, 0, 0);
  return c;
}

/** `pic`, only where the mask is. */
export function through(pic: CanvasImageSource, mask: OffscreenCanvas): OffscreenCanvas {
  const c = new OffscreenCanvas(FRAME.w, FRAME.h);
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(mask, 0, 0, FRAME.w, FRAME.h);
  g.globalCompositeOperation = "source-in";
  g.drawImage(pic, 0, 0);
  return c;
}
