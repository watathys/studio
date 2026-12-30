// The fonts of the flat styles, all SIL OFL (licences in public/fonts), loaded from disk so renders need no network.
import { staticFile } from "remotion";

export const ROUND = "Fredoka";
export const ITALIC = "Playfair Display";
export const BLOCK = "CapSans";
export const SERIF = "Libre Caslon Text";
export const MONO = "JetBrains Mono";
export const SCRIPT = "Kaushan Script";

let ready: Promise<void> | null = null;
export function loadFlatFonts(): Promise<void> {
  ready ??= Promise.all([
    new FontFace(ROUND, `url(${staticFile("fonts/fredoka-latin-600-normal.woff2")}) format("woff2")`, { weight: "600" }).load(),
    new FontFace(ITALIC, `url(${staticFile("fonts/playfair-display-latin-900-italic.woff2")}) format("woff2")`, { weight: "900", style: "italic" }).load(),
    new FontFace(BLOCK, `url(${staticFile("fonts/ArchivoBlack-Regular.ttf")}) format("truetype")`, { weight: "900" }).load(),
    new FontFace(SERIF, `url(${staticFile("fonts/libre-caslon-text-500.woff2")}) format("woff2")`, { weight: "500" }).load(),
    new FontFace(MONO, `url(${staticFile("fonts/JetBrainsMono-Bold.ttf")}) format("truetype")`, { weight: "700" }).load(),
    new FontFace(SCRIPT, `url(${staticFile("fonts/KaushanScript-Regular.ttf")}) format("truetype")`, { weight: "400" }).load(),
  ]).then((faces) => faces.forEach((f) => document.fonts.add(f)));
  return ready;
}
