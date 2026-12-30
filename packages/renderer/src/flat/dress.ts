// The clothes a video asks for, put on a style's own people. Each kind of figure has its own wardrobe; the ids are shared.
import type { WorldPerson } from "@lore/shared";
import type { FigureSpec } from "./figure";
import type { FlatCast } from "./plan";
import { wearOf } from "./wear";

type Worn = Pick<WorldPerson, "outfit" | "color" | "hat" | "hatColor" | "wear">;

const CUT: Readonly<Record<WorldPerson["outfit"], FigureSpec["outfit"]>> = { tshirt: "tee", shirt: "shirt", suit: "suit", lab_coat: "coat", jacket: "coat", dress: "dress", vest: "vest", apron: "shirt" };

/** For everyone built from a FigureSpec. */
export function dressFigure(spec: FigureSpec, w: Worn): FigureSpec {
  const { hat: _hat, hatColor: _hatColor, apron: _apron, tie, scarf: _scarf, ...own } = spec;
  const skirt = w.outfit === "dress";
  const legs = skirt ? spec.skin : spec.outfit === "dress" || spec.outfit === "kimono" ? "accent2D" : spec.legs;
  return {
    ...own, legs, outfit: CUT[w.outfit], top: w.outfit === "lab_coat" ? "white" : w.outfit === "apron" ? "paper" : w.color,
    ...(w.outfit === "lab_coat" ? { under: w.color } : {}), ...(w.outfit === "apron" ? { apron: w.color } : {}), ...(w.outfit === "suit" ? { tie: tie ?? "accent" } : {}),
    ...(w.hat ? { hat: w.hat, hatColor: w.hatColor ?? (w.hat === "chef" ? "white" : w.color) } : {}),
    ...wearOf(w),
  };
}

/** Who somebody in a shot looks like. */
export const looksLike = (c: Pick<FlatCast, "char" | "wears">): string => c.wears?.like ?? c.char;

/** What somebody has on in a shot: their own clothes or the video's, and never a hat in bed. */
export function clothed<S extends object>(spec: S, c: Pick<FlatCast, "wears" | "lies">, dress: (spec: S, w: WorldPerson) => S): S {
  const on = c.wears ? dress(spec, c.wears) : spec;
  return c.lies ? { ...on, hat: undefined } : on;
}
