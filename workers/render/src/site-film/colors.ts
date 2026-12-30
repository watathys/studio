import { FFMPEG, run } from "../render/media";

/** What a product looks like from a distance: light or dark pages, its strongest colour and a second one. */
export type SiteColors = { theme: "light" | "dark"; /** The background of the pages. */ page: string; colors: [string, string] };

type Rgb = readonly [number, number, number];

const SAMPLE = { width: 160, height: 100 };
/** Colours closer than this are one colour with a shadow or a soft edge on it. */
const STEP = 24;
const HUES = 24;
const VIVID = { saturation: 0.35, value: 0.3 };
/** Part of one picture a colour must cover: a button that is only on one of the pages is the brand's too. Less is a photo or an icon, not the brand. */
const MIN_SHARE = 0.002;
/** How far apart two hues must be to count as two colours, of 24. */
const APART = 3;
const DARK_PAGE = 90;
/** For a site without a single colour. */
const PLAIN: SiteColors["colors"] = ["#374151", "#9ca3af"];

const hex = ([r, g, b]: Rgb) => `#${[r, g, b].map((n) => Math.round(n).toString(16).padStart(2, "0")).join("")}`;
const pixelsOf = (rgb: Uint8Array): Rgb[] => Array.from({ length: Math.floor(rgb.length / 3) }, (_, i) => [rgb[i * 3]!, rgb[i * 3 + 1]!, rgb[i * 3 + 2]!]);

function groupBy<K>(pixels: readonly Rgb[], keyOf: (p: Rgb) => K): Map<K, Rgb[]> {
  const groups = new Map<K, Rgb[]>();
  for (const p of pixels) {
    const key = keyOf(p);
    const group = groups.get(key);
    if (group) group.push(p);
    else groups.set(key, [p]);
  }
  return groups;
}

function hueOf([r, g, b]: Rgb): { hue: number; saturation: number; value: number } {
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const turn = d === 0 ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { hue: (turn / 6) * HUES, saturation: max === 0 ? 0 : d / max, value: max / 255 };
}

/** The colour most pixels have, give or take a shade. */
export function commonest(pixels: readonly Rgb[]): Rgb | null {
  const groups = groupBy(pixels, (p) => p.map((n) => Math.round(n / STEP)).join());
  const biggest = [...groups.values()].sort((a, b) => b.length - a.length)[0];
  if (!biggest) return null;
  const mean = (i: 0 | 1 | 2) => biggest.reduce((sum, p) => sum + p[i], 0) / biggest.length;
  return [mean(0), mean(1), mean(2)];
}

/** The colours of a product from pictures of it. */
export function lookFrom(pictures: readonly Uint8Array[]): SiteColors {
  const pixels = pictures.flatMap(pixelsOf);
  const light = pixels.reduce((sum, [r, g, b]) => sum + 0.299 * r + 0.587 * g + 0.114 * b, 0) / Math.max(1, pixels.length);
  const vivid = pixels.filter((p) => {
    const { saturation, value } = hueOf(p);
    return saturation > VIVID.saturation && value > VIVID.value;
  });
  const byHue = [...groupBy(vivid, (p) => Math.floor(hueOf(p).hue) % HUES)].filter(([, ps]) => ps.length >= (pixels.length / Math.max(1, pictures.length)) * MIN_SHARE).sort((a, b) => b[1].length - a[1].length);
  const [first] = byHue;
  const apart = (a: number, b: number) => Math.min(Math.abs(a - b), HUES - Math.abs(a - b));
  const second = first && byHue.find(([hue]) => apart(hue, first[0]) >= APART);
  const one = first ? hex(commonest(first[1])!) : null;
  const theme = light < DARK_PAGE ? "dark" : "light";
  const page = commonest(pixels);
  return { theme, page: page ? hex(page) : theme === "dark" ? "#000000" : "#ffffff", colors: one ? [one, second ? hex(commonest(second[1])!) : one] : PLAIN };
}

const picture = async (clip: string, at: number, filter: string): Promise<Uint8Array> =>
  (await run(FFMPEG, ["-v", "error", "-ss", Math.max(0, at).toFixed(2), "-i", clip, "-frames:v", "1", "-vf", `${filter},format=rgb24`, "-f", "rawvideo", "pipe:1"])).stdout;

/** The colours of a product, from clips of it. */
export async function lookOfClips(clips: readonly { file: string; seconds: number }[]): Promise<SiteColors> {
  return lookFrom(await Promise.all(clips.map((c) => picture(c.file, c.seconds * 0.6, `scale=${SAMPLE.width}:${SAMPLE.height}:flags=neighbor`))));
}

/** A still of a clip, as a JPEG of the size it was filmed in. */
export const stillOf = async (clip: string, at: number): Promise<Uint8Array> =>
  (await run(FFMPEG, ["-v", "error", "-ss", Math.max(0, at).toFixed(2), "-i", clip, "-frames:v", "1", "-q:v", "3", "-f", "image2", "-c:v", "mjpeg", "pipe:1"])).stdout;
