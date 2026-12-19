// A style drawn by the shared film drawer, as a pack.
import React from "react";
import type { StyleCatalog } from "@lore/shared";
import type { RenderablePack } from "../types";
import { CanvasFilm, type Lettering } from "./CanvasFilm";
import { FilmDrawer } from "./film";
import type { Look } from "./look";
import { flatPack, type FilmProps } from "./pack";
import type { FlatPlan, FlatStyle } from "./plan";

export function canvasPack<S>(o: { style: FlatStyle; catalog: StyleCatalog; guideMd: string; look: Look<S>; lettering: Lettering }): RenderablePack {
  const make = (canvas: HTMLCanvasElement, plan: FlatPlan) => new FilmDrawer(canvas, plan, o.look);
  const Film = (p: FilmProps) => <CanvasFilm {...p} make={make} lettering={o.lettering} />;
  return flatPack({ style: o.style, catalog: o.catalog, guideMd: o.guideMd, Film });
}
