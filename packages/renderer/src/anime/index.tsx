// The retro anime StylePack: an 80s TV anime on tape. Drawing, cast and guide are our own.
import { canvasPack } from "../flat/canvas-pack";
import { BLOCK } from "../flat/fonts";
import { ANIME_LOOK } from "./look";
import { CATALOG, GUIDE_MD, STYLE } from "./style";

export const retroAnime = canvasPack({
  style: STYLE, catalog: CATALOG, guideMd: GUIDE_MD, look: ANIME_LOOK,
  lettering: {
    title: { fontFamily: `"${BLOCK}", sans-serif`, fontWeight: 900, fontSize: 92, color: "#ffe14d", WebkitTextStroke: "18px #21163a", paintOrder: "stroke fill", textShadow: "9px 9px 0 #ff3f86, 16px 16px 0 #21163a", transform: "skewX(-9deg)" },
    label: { fontFamily: `"${BLOCK}", sans-serif`, fontWeight: 900, color: "#ffffff", background: "#e6285f", border: "5px solid #ffffff", outline: "5px solid #21163a", transform: "skewX(-9deg)" },
  },
});
