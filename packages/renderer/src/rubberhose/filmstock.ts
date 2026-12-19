// What an old lens and worn colour film do to a picture: whites bleed light, blacks turn milky, colours part a little at
// the edges, and grain crawls over everything. Plain canvas blending only, no `filter`, so it looks the same everywhere.
import { FRAME } from "../flat/camera";
import { clamp, ellipse, hash, limb, TAU, type Pt } from "../flat/geom";
import { trace } from "../flat/ink";

type Sheet = OffscreenCanvasRenderingContext2D;
type Pic = HTMLCanvasElement | OffscreenCanvas;

const { w: W, h: H } = FRAME;
const GRAIN = 640;
const COARSE = 1.6; // how much the grain is enlarged
const SHEETS = 4; // different sheets of grain, so that it boils and does not slide
/** how much of each there is */
const AMOUNT = { soft: 0.72, glow: 1, halo: 0.95, mist: 0.15, grain: 0.4, vignette: 0.78 } as const;
/** only what is brighter than this bleeds light, 0 to 1 */
const BRIGHT = 0.66;
const MILK = "#2a2730"; // what black looks like through the haze

const sheet = (w: number, h: number, read = false): Sheet => {
  const g = new OffscreenCanvas(Math.round(w), Math.round(h)).getContext("2d", { willReadFrequently: read })!;
  g.imageSmoothingQuality = "high";
  return g;
};
const redraw = (g: Sheet, pic: Pic): void => {
  g.globalCompositeOperation = "copy";
  g.drawImage(pic, 0, 0, g.canvas.width, g.canvas.height);
  g.globalCompositeOperation = "source-over";
};
const cover = (g: Sheet, mode: GlobalCompositeOperation, c: string): void => {
  g.globalCompositeOperation = mode;
  g.fillStyle = c;
  g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  g.globalCompositeOperation = "source-over";
};

/** Film grain: soft clumps of two or three pixels. Single specks are left out: a phone cannot show them, and they make
 *  the video file several times bigger. */
function grainSheet(seed: number): OffscreenCanvas {
  const g = sheet(GRAIN, GRAIN);
  const img = g.createImageData(GRAIN, GRAIN);
  const speck = Float32Array.from({ length: GRAIN * GRAIN }, (_, i) => hash(i % GRAIN, Math.floor(i / GRAIN), seed) - 0.5);
  const at = (x: number, y: number): number => speck[((y + GRAIN) % GRAIN) * GRAIN + ((x + GRAIN) % GRAIN)]!;
  for (let y = 0; y < GRAIN; y++) for (let x = 0; x < GRAIN; x++) {
    const clump = (at(x, y) + at(x + 1, y) + at(x, y + 1) + at(x + 1, y + 1) + at(x - 1, y) + at(x, y - 1)) / 6;
    const v = 128 + clump * 230;
    img.data.set([v, v, v, 255], (y * GRAIN + x) * 4);
  }
  g.putImageData(img, 0, 0);
  return g.canvas;
}

export class FilmStock {
  private readonly shot = sheet(W, H);
  private readonly one = sheet(W, H);
  private readonly half = sheet(W / 2, H / 2);
  private readonly small = sheet(W / 4, H / 4, true);
  /** smaller and smaller copies: drawn large again, they are a blur */
  private readonly steps = [4, 8, 16, 32, 64].map((k) => sheet(W / k, H / k));
  private readonly grain = Array.from({ length: SHEETS }, (_, i) => grainSheet(i + 3));

  /** Shrinks `pic` `n` times over and comes back up, so nothing looks blocky. */
  private blurred(pic: Pic, n: number): OffscreenCanvas {
    let from = pic;
    for (const g of this.steps.slice(0, n)) { redraw(g, from); from = g.canvas; }
    for (const g of this.steps.slice(0, n - 1).reverse()) { redraw(g, from); from = g.canvas; }
    return this.steps[0]!.canvas;
  }

  expose(ctx: CanvasRenderingContext2D, f: number): void {
    const two = Math.floor(f / 2); // shot two frames to a drawing, like the cartoons were; it also halves the file
    const r = (n: number): number => hash(two, n, 5);
    redraw(this.shot, ctx.canvas);
    ctx.save();
    ctx.imageSmoothingQuality = "high";
    this.lens(ctx, two);
    this.light(ctx);
    ctx.globalCompositeOperation = "screen"; // haze: nothing is really black
    ctx.globalAlpha = 1;
    ctx.fillStyle = MILK;
    ctx.fillRect(0, 0, W, H);
    this.edges(ctx, r(1));
    ctx.globalCompositeOperation = "overlay";
    ctx.globalAlpha = AMOUNT.grain;
    ctx.scale(COARSE, COARSE);
    ctx.translate(-Math.floor(r(2) * GRAIN), -Math.floor(r(3) * GRAIN));
    ctx.fillStyle = ctx.createPattern(this.grain[two % SHEETS]!, "repeat")!;
    ctx.fillRect(0, 0, W / COARSE + GRAIN, H / COARSE + GRAIN);
    ctx.restore();
    this.dirt(ctx, f);
  }

  /** The picture through old glass: a touch soft, and red and blue land a few pixels apart, more so near the edges. */
  private lens(ctx: CanvasRenderingContext2D, two: number): void {
    redraw(this.half, this.shot.canvas);
    this.shot.globalAlpha = AMOUNT.soft;
    this.shot.drawImage(this.half.canvas, 0, 0, W, H);
    this.shot.globalAlpha = 1;
    const weave: Pt = [Math.sin(two * 1.22) * 1.3 + (hash(two, 8) - 0.5) * 0.8, Math.sin(two * 0.74) * 1.7 + (hash(two, 9) - 0.5) * 1.2]; // the film is never quite still in the gate
    ctx.globalCompositeOperation = "copy";
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    for (const [c, push, dx] of [["#ff0000", 1.0105, 1.7], ["#00ff00", 1.0075, 0], ["#0000ff", 1.0045, -1.7]] as const) {
      redraw(this.one, this.shot.canvas);
      cover(this.one, "multiply", c);
      ctx.drawImage(this.one.canvas, (W - W * push) / 2 + dx + weave[0], (H - H * push) / 2 + weave[1], W * push, H * push);
    }
  }

  /** Light spilling out of the whites, near and far, and a mist over the lot. */
  private light(ctx: CanvasRenderingContext2D): void {
    const add = (pic: Pic, alpha: number): void => { ctx.globalCompositeOperation = "screen"; ctx.globalAlpha = alpha; ctx.drawImage(pic, 0, 0, W, H); };
    const whites = this.whites();
    add(this.blurred(whites, 2), AMOUNT.glow);
    add(this.blurred(whites, 4), AMOUNT.halo);
    add(this.blurred(this.shot.canvas, 5), AMOUNT.mist);
  }

  /** What bleeds light: paper, gloves, eyes, lamps. A yellow wall is bright as well, but it has little blue in it. */
  private whites(): OffscreenCanvas {
    const g = this.small;
    redraw(g, this.shot.canvas);
    const img = g.getImageData(0, 0, g.canvas.width, g.canvas.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const white = Math.min(d[i]!, d[i + 1]!) * 0.4 + d[i + 2]! * 0.6;
      const k = clamp((white / 255 - BRIGHT) / (1 - BRIGHT)) ** 0.7;
      for (const c of [0, 1, 2]) d[i + c] = d[i + c]! * k;
    }
    g.putImageData(img, 0, 0);
    return g.canvas;
  }

  /** Dark corners, and a lamp that flickers. */
  private edges(ctx: CanvasRenderingContext2D, flicker: number): void {
    ctx.globalCompositeOperation = "multiply";
    const g = ctx.createRadialGradient(W / 2, H * 0.47, H * 0.26, W / 2, H / 2, H * 0.64);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.55, "#d9cdbf");
    g.addColorStop(1, "#5d4a48");
    ctx.globalAlpha = AMOUNT.vignette;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = flicker * 0.05;
    ctx.fillStyle = "#3a2c26";
    ctx.fillRect(0, 0, W, H);
  }

  /** Specks, a hair now and then, and a scratch that runs for a while. */
  private dirt(ctx: CanvasRenderingContext2D, f: number): void {
    const two = Math.floor(f / 2);
    const r = (n: number): number => hash(two, n, 17);
    ctx.save();
    for (let i = 0; i < 5; i++) {
      if (r(i) > 0.34) continue;
      const q = 1.5 + r(i + 10) ** 3 * 8;
      trace(ctx, ellipse(r(i + 20) * W, r(i + 30) * H, q, q * (0.4 + r(i + 40) * 0.5), 9, 0, TAU, r(i + 50) * 3));
      ctx.fillStyle = i % 2 ? "rgba(34,24,24,0.6)" : "rgba(255,250,238,0.75)";
      ctx.fill();
    }
    if (r(60) < 0.07) {
      const [x, y, a] = [r(61) * W, r(62) * H, r(63) * TAU];
      trace(ctx, limb([[x, y], [x + Math.cos(a) * 40, y + Math.sin(a) * 40], [x + Math.cos(a + 1.1) * 78, y + Math.sin(a + 1.1) * 78]], 2.2));
      ctx.fillStyle = "rgba(34,24,24,0.5)";
      ctx.fill();
    }
    const run = Math.floor(f / 22);
    if (hash(run, 71) < 0.4) {
      ctx.fillStyle = "rgba(255,250,238,0.2)";
      ctx.fillRect(hash(run, 72) * W + Math.sin(f * 0.9) * 2, 0, 1.6, H);
    }
    ctx.restore();
  }
}
