// The woodblock StylePack: a Japanese print that moves. Drawing, places, cast and guide are our own.
import { canvasPack } from "../flat/canvas-pack";
import { SERIF } from "../flat/fonts";
import { SUMI, WOODBLOCK_LOOK } from "./look";
import { CATALOG, GUIDE_MD, STYLE } from "./style";

export const woodblock = canvasPack({
  style: STYLE, catalog: CATALOG, guideMd: GUIDE_MD, look: WOODBLOCK_LOOK,
  lettering: {
    title: { fontFamily: `"${SERIF}", serif`, fontWeight: 500, fontSize: 112, color: SUMI, WebkitTextStroke: "18px #f4ead4", paintOrder: "stroke fill" },
    label: { fontFamily: `"${SERIF}", serif`, fontWeight: 500, color: SUMI, background: "#f9f1dd", border: `3px solid ${SUMI}`, borderRadius: 2 },
  },
});
