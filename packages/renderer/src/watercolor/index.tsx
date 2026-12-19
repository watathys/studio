// The watercolour StylePack: a painted storybook. Drawing, cast and guide are our own.
import { canvasPack } from "../flat/canvas-pack";
import { ITALIC } from "../flat/fonts";
import { PENCIL, WATERCOLOR_LOOK } from "./look";
import { CATALOG, GUIDE_MD, STYLE } from "./style";

export const watercolor = canvasPack({
  style: STYLE, catalog: CATALOG, guideMd: GUIDE_MD, look: WATERCOLOR_LOOK,
  lettering: {
    title: { fontFamily: `"${ITALIC}", serif`, fontWeight: 900, fontStyle: "italic", fontSize: 118, color: "#a8453f", WebkitTextStroke: "16px #fdf9f0", paintOrder: "stroke fill" },
    label: { fontFamily: `"${ITALIC}", serif`, fontWeight: 900, fontStyle: "italic", color: PENCIL, background: "#fdf9f0", border: `3px solid ${PENCIL}`, borderRadius: 6 },
  },
});
