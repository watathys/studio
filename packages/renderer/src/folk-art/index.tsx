// The folk-art StylePack. Its brush, flowers and gouache finish are ported from code-animation-skill (MIT, krisuuu2);
// the people, embroidery, planner and guide are ours.
import { canvasPack } from "../flat/canvas-pack";
import { ITALIC } from "../flat/fonts";
import { FOLK_ART_LOOK, INK } from "./look";
import { CATALOG, GUIDE_MD, STYLE } from "./style";

export const folkArt = canvasPack({
  style: STYLE, catalog: CATALOG, guideMd: GUIDE_MD, look: FOLK_ART_LOOK,
  lettering: {
    title: { fontFamily: `"${ITALIC}", serif`, fontWeight: 900, fontStyle: "italic", fontSize: 116, color: "#fcecca", WebkitTextStroke: `20px ${INK}`, paintOrder: "stroke fill" },
    label: { fontFamily: `"${ITALIC}", serif`, fontWeight: 900, fontStyle: "italic", color: "#fcecca", background: "#a81c28", border: "4px solid #dba440", borderRadius: 14 },
  },
});
