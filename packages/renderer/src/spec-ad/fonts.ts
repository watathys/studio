// The letters of a spec ad: one family per kind of company. All of them are in public/fonts, so a render needs no network.
import type { AdLook } from "@lore/shared";

type Face = { family: string; file: string; /** The weights it has. */ weight: string; /** Letter spacing, in ems. */ tracking: number; /** How wide a letter is next to Inter Tight. */ width: number; style?: "italic" };
export const FACES: Record<AdLook["font"] | "mono", Face> = {
  clean: { family: "Ad Clean", file: "InterTight-Variable.ttf", weight: "100 900", tracking: -0.024, width: 1 },
  bold: { family: "Ad Bold", file: "ArchivoBlack-Regular.ttf", weight: "400", tracking: -0.03, width: 1.16 },
  elegant: { family: "Ad Elegant", file: "libre-caslon-text-500.woff2", weight: "500", tracking: -0.02, width: 1.06 },
  code: { family: "Ad Code", file: "JetBrainsMono-Bold.ttf", weight: "700", tracking: -0.04, width: 1.2 },
  mono: { family: "Ad Code", file: "JetBrainsMono-Bold.ttf", weight: "700", tracking: -0.04, width: 1.2 },
};

/** The letters of one text. */
export const faceOf = (el: { mono?: boolean; plain?: boolean }, look: Pick<AdLook, "font">): keyof typeof FACES => (el.mono ? "mono" : el.plain ? "clean" : look.font);

/** Inter Tight: how wide a letter is, in ems. A bit generous, so nothing is ever cut off. */
const EM: Readonly<Record<string, number>> = { i: 0.27, l: 0.27, j: 0.28, t: 0.36, f: 0.35, r: 0.38, m: 0.85, w: 0.77, M: 0.88, W: 0.98, " ": 0.29, ".": 0.27, ",": 0.27, "'": 0.27, "’": 0.27, "!": 0.3, ":": 0.28 };
const MONO_EM = 0.6;

/** About how wide a line of text is drawn. */
export function textWidth(text: string, size: number, face: keyof typeof FACES = "clean"): number {
  const { width, tracking, family } = FACES[face];
  if (family === FACES.mono.family) return text.length * (MONO_EM + tracking) * size;
  return [...text].reduce((w, c) => w + (EM[c] ?? (/[A-Z0-9]/.test(c) ? 0.65 : 0.56)) * width, 0) * size;
}
