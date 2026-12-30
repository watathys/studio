// The styles this renderer can draw. A shot list names the style it was planned in (`shotList.style`), because its
// sets, characters and props exist only in that style; the production composition draws it with that style's code.
import type { ComponentType } from "react";
import type { HookLetter, ShotList } from "@lore/shared";
import type { FootageUrls } from "./footage/FootageLayer";
import { lanternPro } from "./lantern-pro";
import { existential } from "./existential";
import { folkArt } from "./folk-art";
import { impasto } from "./impasto";
import { lightPainting } from "./light-painting";
import { midCentury } from "./midcentury";
import { retroAnime } from "./anime";
import { paperCutout } from "./cutout";
import { paperPopUp } from "./paper";
import { rubberHose } from "./rubberhose";
import { stickFigure } from "./stick";
import { watercolor } from "./watercolor";
import { woodblock } from "./woodblock";
import { specAd } from "./spec-ad";
import { styleShort } from "./style-short";

/** What every style gives the renderer: its slug and the Remotion component that draws a shot list in it. */
export type DrawableStyle = {
  slug: string;
  Composition: ComponentType<{ shotList: ShotList; hook: HookLetter; audioUrl?: string; footageUrls?: FootageUrls }>;
};

/** Lists planned before styles were recorded were all Lantern Pro. */
export const DEFAULT_STYLE = "lantern-pro";

const STYLES: ReadonlyMap<string, DrawableStyle> = new Map(
  ([lanternPro, styleShort, midCentury, impasto, existential, rubberHose, stickFigure, paperPopUp, watercolor, retroAnime, woodblock, folkArt, lightPainting, paperCutout, specAd] as DrawableStyle[]).map((s) => [s.slug, { slug: s.slug, Composition: s.Composition }]),
);

export const FIRST_PARTY_STYLES: readonly string[] = [...STYLES.keys()];

export class UnknownStyleError extends Error {
  constructor(readonly slug: string) {
    super(`This renderer has no drawing code for the style "${slug}". It can draw: ${FIRST_PARTY_STYLES.join(", ")}.`);
    this.name = "UnknownStyleError";
  }
}

export function styleFor(slug: string | undefined): DrawableStyle {
  const style = STYLES.get(slug ?? DEFAULT_STYLE);
  if (!style) throw new UnknownStyleError(slug ?? "");
  return style;
}
