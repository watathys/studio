// The rubber-hose StylePack: a full-colour 1930s cartoon. Drawing, cast and guide are our own.
import { canvasPack } from "../flat/canvas-pack";
import { ITALIC } from "../flat/fonts";
import { RUBBER_HOSE_LOOK } from "./look";
import { CATALOG, GUIDE_MD, STYLE } from "./style";

export const rubberHose = canvasPack({
  style: STYLE, catalog: CATALOG, guideMd: GUIDE_MD, look: RUBBER_HOSE_LOOK,
  lettering: {
    title: { fontFamily: `"${ITALIC}", serif`, fontWeight: 900, fontStyle: "italic", fontSize: 112, color: "#ffd84d", WebkitTextStroke: "18px #2a1d20", paintOrder: "stroke fill", textShadow: "0 12px 0 #c23a30, 0 0 46px rgba(255,236,170,0.6)", filter: "blur(0.9px) saturate(0.88)" },
    label: { fontFamily: `"${ITALIC}", serif`, fontWeight: 900, fontStyle: "italic", color: "#fffaf0", background: "#e2503f", border: "5px solid #fffaf0", outline: "6px solid #2a1d20", filter: "blur(0.7px) saturate(0.88)" },
  },
});
