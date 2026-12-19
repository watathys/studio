// The paper pop-up StylePack: a craft-paper book in stop motion. Drawing, cast and guide are our own.
import { canvasPack } from "../flat/canvas-pack";
import { ROUND } from "../flat/fonts";
import { INK, PAPER_LOOK } from "./look";
import { CATALOG, GUIDE_MD, STYLE } from "./style";

export const paperPopUp = canvasPack({
  style: STYLE, catalog: CATALOG, guideMd: GUIDE_MD, look: PAPER_LOOK,
  lettering: {
    title: { fontFamily: `"${ROUND}", sans-serif`, fontWeight: 600, fontSize: 124, color: "#f0544f", WebkitTextStroke: "22px #fffaf0", paintOrder: "stroke fill", filter: "drop-shadow(8px 11px 7px rgba(58,32,52,0.4))" },
    label: { fontFamily: `"${ROUND}", sans-serif`, fontWeight: 600, color: INK, background: "#ffc93c", border: "8px solid #fffaf0", borderRadius: 10, boxShadow: "7px 9px 10px rgba(58,32,52,0.35)" },
  },
});
