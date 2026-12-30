// The paper cutout StylePack. Its torn paper, scissor edge and landing are ported from reels-edit's
// paper-cutout-explainer (MIT); the people, places, planner and guide are ours.
import { canvasPack } from "../flat/canvas-pack";
import { LETTERING } from "./lettering";
import { CUTOUT_LOOK } from "./look";
import { CATALOG, GUIDE_MD, STYLE } from "./style";

export const paperCutout = canvasPack({ style: STYLE, catalog: CATALOG, guideMd: GUIDE_MD, look: CUTOUT_LOOK, lettering: LETTERING });
