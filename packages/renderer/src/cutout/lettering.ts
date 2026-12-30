// The words that lie over the picture: big typewriter letters, and a handwritten tag on mustard paper.
import type { CSSProperties } from "react";
import { PHONE_SAFE } from "@lore/shared";
import type { Lettering } from "../flat/CanvasFilm";
import { FRAME } from "../flat/camera";
import { MONO, SCRIPT } from "../flat/fonts";

/** Titles start just under what a phone lays over the top of the picture. */
export const TITLE_TOP = (PHONE_SAFE.box.y0 + 10) / FRAME.h;

const title: CSSProperties = {
  top: `${(TITLE_TOP * 100).toFixed(2)}%`, fontFamily: `"${MONO}", monospace`, fontWeight: 700, fontSize: 84, letterSpacing: "-0.03em", color: "#f6f1e7",
  WebkitTextStroke: "14px #26262a", paintOrder: "stroke fill", textShadow: "0 10px 22px rgba(20,14,8,0.5)",
};
const label: CSSProperties = {
  fontFamily: `"${SCRIPT}", cursive`, fontWeight: 400, color: "#211a14", background: "#ffd04a", boxShadow: "0 10px 20px rgba(20,14,8,0.4)", clipPath: "polygon(0 5%, 100% 0, 98.6% 96%, 1% 100%)",
};
export const LETTERING: Lettering = { title, label, cardUnderTitle: { top: "25%" } }; // room for a title of two lines
