// What can be held or stood on the ground in paper pop-up: the shared props, and this style's own. A thing that is in
// one shot and gone from the next in the same place folds away in front of us; a new one pops up. Pure data.
import { PROPS as SHARED } from "../flat/props";
import type { MadeObject } from "../made/stage";

export interface PaperProp {
  id: string; description: string; kind: "held" | "placed";
  /** metres: width and height of its box, for the hit map */
  size: readonly [number, number];
  /** how it comes and goes: grows from its base, storey by storey, hinges like a fence, or turns in like a card */
  rise: "grow" | "stack" | "wave" | "turn";
  /** drawn for this video (made/stage.ts) */
  made?: MadeObject;
}
const PX = 1.7 / 560; // the shared props are drawn for a person of 560 pixels
const own = (id: string, size: [number, number], rise: PaperProp["rise"], description: string): PaperProp => ({ id, description, kind: "placed", size, rise });

export const PROPS: readonly PaperProp[] = [
  ...SHARED.map((p): PaperProp => ({ id: p.id, description: p.description, kind: p.kind, size: [p.size[0] * PX, p.size[1] * PX], rise: "grow" })),
  own("deer", [1.5, 1.25], "turn", "A paper deer that stands, grazes and looks up; life, nature, a customer who wanders off."),
  own("herd", [5, 1.6], "turn", "Fourteen deer filling the meadow behind the cast; many, a crowd, demand."),
  own("cottage", [2.2, 1.9], "grow", "A red-roofed cottage; a home, a household, a customer."),
  own("watchtower", [1.5, 4], "stack", "A tall wooden watchtower that builds and collapses storey by storey; control, rules, the old way."),
  own("fence", [6, 1.3], "wave", "A long fence across the picture whose panels rise and fall in a wave; an obstacle. Leave it out of the next shot and it falls."),
  own("flag", [0.9, 2.4], "grow", "A plain coloured flag on a pole; a goal, a claim, done."),
  own("young_tree", [1.2, 2], "grow", "A young round tree that grows out of the ground; growth, savings, time."),
];
export const PROP_BY_ID: Readonly<Record<string, PaperProp>> = Object.fromEntries(PROPS.map((p) => [p.id, p]));
