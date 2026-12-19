// The stick-figure StylePack: pen on paper, one colour. Drawing, cast and guide are our own.
import { canvasPack } from "../flat/canvas-pack";
import { ROUND } from "../flat/fonts";
import { RED } from "./cast";
import { STICK_LOOK } from "./look";
import { CATALOG, GUIDE_MD, STYLE } from "./style";

export const stickFigure = canvasPack({
  style: STYLE, catalog: CATALOG, guideMd: GUIDE_MD, look: STICK_LOOK,
  lettering: {
    title: { fontFamily: `"${ROUND}", sans-serif`, fontWeight: 600, fontSize: 124, color: RED, WebkitTextStroke: "16px #fffdf7", paintOrder: "stroke fill" },
    label: { fontFamily: `"${ROUND}", sans-serif`, fontWeight: 600, color: "#211d1b", background: "#fffdf7", border: "5px solid #211d1b", borderRadius: 14 },
  },
});
