// The light-painting StylePack. The way of drawing follows a recipe from code-animation-skill (MIT, krisuuu2); the code,
// people, planner and guide are ours.
import { canvasPack } from "../flat/canvas-pack";
import { ROUND } from "../flat/fonts";
import { GLOW, LIGHT_PAINTING_LOOK, NIGHT } from "./look";
import { CATALOG, GUIDE_MD, STYLE } from "./style";

export const lightPainting = canvasPack({
  style: STYLE, catalog: CATALOG, guideMd: GUIDE_MD, look: LIGHT_PAINTING_LOOK,
  lettering: {
    title: { fontFamily: `"${ROUND}", sans-serif`, fontWeight: 600, fontSize: 108, color: "#fff4d8", textShadow: `0 0 14px ${GLOW}, 0 0 46px rgba(255,170,70,0.8), 0 0 90px ${NIGHT}` },
    label: { fontFamily: `"${ROUND}", sans-serif`, fontWeight: 600, color: GLOW, background: "rgba(3,7,11,0.72)", border: `3px solid ${GLOW}`, borderRadius: 40, boxShadow: "0 0 26px rgba(255,180,80,0.55)" },
  },
});
