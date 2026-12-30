// The clothes of a video's own people, in the colours of a 3D style (the flat styles paint roles as they draw).
import type { WorldPerson } from "@lore/shared";
import { paint, type Palette } from "../flat/color";
import { dressFigure } from "../flat/dress";
import type { FigureSpec } from "../flat/figure";
import type { Color } from "../flat/shapes";

const WORN = ["top", "under", "legs", "apron", "tie", "scarf", "shoes", "hatColor"] as const;
export function dressIn(pal: Palette, spec: FigureSpec, w: WorldPerson): FigureSpec {
  const on = dressFigure(spec, w);
  return { ...on, ...Object.fromEntries(WORN.flatMap((k) => { const c = on[k]; return c ? [[k, paint(pal, c as Color)]] : []; })) };
}
