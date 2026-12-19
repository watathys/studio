// The impasto StylePack. Its palette-knife engine is ported from Lemo-Opuscar (MIT, LemoLab); the people, places,
// planner and guide are ours.
import React from "react";
import { CanvasFilm, type Lettering } from "../flat/CanvasFilm";
import { BLOCK, ITALIC } from "../flat/fonts";
import { flatPack, type FilmProps } from "../flat/pack";
import type { FlatPlan } from "../flat/plan";
import { ImpastoDrawer } from "./drawer";
import { INK, PALETTE } from "./palette";
import { CATALOG, GUIDE_MD, STYLE } from "./style";

const make = (canvas: HTMLCanvasElement, plan: FlatPlan) => new ImpastoDrawer(canvas, plan);
const LETTERING: Lettering = {
  title: { fontFamily: `"${ITALIC}", serif`, fontWeight: 900, fontStyle: "italic", fontSize: 118, color: PALETTE.white, textShadow: `0 5px 0 ${INK}, 0 0 34px rgba(20,12,30,0.75)` },
  label: { fontFamily: `${BLOCK}, sans-serif`, fontWeight: 900, color: INK, background: PALETTE.paper, borderRadius: 4, boxShadow: "0 8px 22px rgba(20,12,30,0.5)" },
};

const Film = (p: FilmProps) => <CanvasFilm {...p} make={make} lettering={LETTERING} />;

export const impasto = flatPack({ style: STYLE, catalog: CATALOG, guideMd: GUIDE_MD, Film });
