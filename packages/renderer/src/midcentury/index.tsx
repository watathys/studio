// The mid-century cartoon StylePack. Its cel-and-ink look is ported from Lemo-Opuscar (MIT, LemoLab); the people,
// places, planner and guide are ours.
import { canvasPack } from "../flat/canvas-pack";
import { BLOCK, ITALIC } from "../flat/fonts";
import { MID_CENTURY_LOOK } from "./look";
import { INK, PALETTE, PAPER } from "./palette";
import { CATALOG, GUIDE_MD, STYLE } from "./style";

export const midCentury = canvasPack({
  style: STYLE, catalog: CATALOG, guideMd: GUIDE_MD, look: MID_CENTURY_LOOK,
  lettering: {
    title: { fontFamily: `"${ITALIC}", serif`, fontWeight: 900, fontStyle: "italic", fontSize: 122, color: PAPER, WebkitTextStroke: `12px ${INK}`, paintOrder: "stroke fill", textShadow: `9px 9px 0 ${PALETTE.accent}` },
    label: { fontFamily: `${BLOCK}, sans-serif`, fontWeight: 900, color: INK, background: PALETTE.accent3, border: `5px solid ${INK}`, boxShadow: `8px 7px 0 ${PALETTE.accent}` },
  },
});
