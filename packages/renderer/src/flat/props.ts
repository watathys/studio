// Props and crowds shared by the flat styles. Same ids as style-short, so the planner's habits carry over. Pure data.
// A held prop is drawn round the hand at (0, 0); a placed one stands on its ground point at (0, 0). Units: a person is
// 560 tall.
import { ellipse } from "./geom";
import { bar, blob, box, oval, poly, round, type Shape } from "./shapes";

export interface FlatProp {
  id: string;
  description: string;
  kind: "held" | "placed";
  /** width and height of its box, for the hit map */
  size: readonly [number, number];
  draw: () => Shape[];
}

const held = (id: string, size: [number, number], description: string, draw: () => Shape[]): FlatProp => ({ id, description, kind: "held", size, draw });
const placed = (id: string, size: [number, number], description: string, draw: () => Shape[]): FlatProp => ({ id, description, kind: "placed", size, draw });

const bundle = (x: number, y: number): Shape[] => [round(x - 46, y - 30, 92, 30, 4, "cash"), box(x - 12, y - 30, 24, 30, "paper", { line: 0 })];

export const PROPS: readonly FlatProp[] = [
  held("coffee_cup", [56, 74], "A takeaway coffee cup held in one hand; use with pose chest or present.", () => [
    poly([[-22, -48], [22, -48], [16, 24], [-16, 24]], "white"), poly([[-21, -26], [21, -26], [18, 4], [-18, 4]], "accent", { line: 0 }), round(-26, -60, 52, 14, 5, "dark"),
  ]),
  held("bottle", [40, 110], "A drink bottle held in one hand.", () => [
    round(-18, -46, 36, 76, 10, "accent2"), box(-8, -74, 16, 30, "accent2"), box(-10, -84, 20, 12, "paper"), box(-18, -24, 36, 26, "paper", { line: 0 }),
  ]),
  held("bowl", [110, 60], "A bowl held out; use with pose present.", () => [
    blob([[-54, -20], [54, -20], [34, 22], [-34, 22]], "accent"), oval(0, -20, 54, 13, "paper"), oval(0, -21, 40, 8, "gold", { line: 0 }),
  ]),
  held("phone", [58, 100], "A smartphone held up in one hand with a lit screen.", () => [
    round(-28, -72, 56, 98, 10, "dark"), round(-21, -62, 42, 74, 4, "glow", { line: 0, lit: true }), oval(0, -34, 11, 11, "accent", { line: 0 }), bar([[-12, -8], [12, -8]], 6, "dark"),
  ]),
  held("card", [84, 54], "A payment card held up in one hand.", () => [
    round(-42, -40, 84, 54, 7, "accent2"), box(-42, -30, 84, 11, "dark", { line: 0 }), box(-32, -8, 22, 12, "gold", { line: 0 }),
  ]),
  held("cash", [100, 56], "A fan of banknotes held up in one hand.", () => [
    poly([[-40, -62], [38, -72], [44, -32], [-32, -20]], "cash"), poly([[-46, -44], [32, -46], [34, -6], [-42, -4]], "cash"), oval(-4, -25, 11, 11, "paper", { line: 0 }),
  ]),
  held("marker", [26, 88], "A marker held up in one hand, ready to write on a board.", () => [bar([[0, 24], [0, -44]], 14, "accent"), bar([[0, -46], [0, -62]], 8, "dark")]),
  placed("parcel", [170, 130], "A taped cardboard parcel on the floor; deliveries, orders, moving.", () => [
    box(-85, -120, 170, 120, "wood"), box(-14, -120, 28, 120, "paper", { line: 0 }), box(30, -50, 40, 28, "white", { line: 0.5 }),
  ]),
  placed("potted_plant", [180, 330], "A big leafy plant in a pot; warmth in any room.", () => [
    ...[[-72, -250, -0.5], [72, -262, 0.5], [0, -300, 0], [-46, -190, -0.9], [50, -186, 0.9]].map(([x, y, a], i) =>
      ({ p: ellipse(x!, y!, 28, 74, 24, 0, Math.PI * 2, a!), c: i % 2 ? "leaf" : "leafD" }) as Shape),
    bar([[0, -90], [0, -240]], 8, "leafD"), poly([[-58, -100], [58, -100], [42, 0], [-42, 0]], "pot"), round(-64, -114, 128, 24, 6, "pot"),
  ]),
  placed("laptop", [190, 130], "An open laptop with a glowing screen, on a small stand.", () => [
    box(-60, -200, 120, 200, "woodD"), box(-100, -214, 200, 18, "wood"), round(-72, -316, 144, 98, 8, "dark"), box(-62, -306, 124, 78, "glow", { line: 0, lit: true }), round(-90, -222, 180, 12, 5, "metal"),
  ]),
  placed("cash_stack", [220, 170], "A neat stack of banknote bundles; profit, savings, a big number.", () =>
    [...[-100, 0, 100].map((x) => [x, 0]), ...[-100, 0, 100].map((x) => [x, -32]), [-50, -64], [50, -64], [0, -96]].flatMap(([x, y]) => bundle(x!, y!))),
  placed("crate", [190, 130], "A wooden crate; stock, a delivery, something to stand on.", () => [
    box(-95, -130, 190, 130, "woodD"), ...[0, 1, 2].map((i) => box(-95, -126 + i * 43, 190, 34, "wood")), box(-95, -130, 22, 130, "wood"), box(73, -130, 22, 130, "wood"),
  ]),
];

export const PROP_BY_ID: Readonly<Record<string, FlatProp>> = Object.fromEntries(PROPS.map((p) => [p.id, p]));

export interface FlatCrowd { id: string; description: string; n: number; layout: "queue" | "scatter" }
export const CROWDS: readonly FlatCrowd[] = [
  { id: "queue", description: "A line of four customers waiting their turn behind the cast.", n: 4, layout: "queue" },
  { id: "bystanders", description: "Three people standing about in the background; a busy shop, street or office.", n: 3, layout: "scatter" },
  { id: "busy_crowd", description: "Six people filling the background; a rush, a launch, a packed place.", n: 6, layout: "scatter" },
];
export const CROWD_BY_ID: Readonly<Record<string, FlatCrowd>> = Object.fromEntries(CROWDS.map((c) => [c.id, c]));
