// Props and crowds shared by the flat styles. Same ids as style-short, so the planner's habits carry over. Pure data.
// A held prop is drawn round the hand at (0, 0); a placed one stands on its ground point at (0, 0). Units: a person is
// 560 tall.
import { ellipse, hash } from "./geom";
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

/** Sheets on sheets, none of them quite straight. `x` is the middle, `y` the ground. */
export function paperStack(x: number, y: number, w: number, h: number, seed: number): Shape[] {
  const step = 9;
  return Array.from({ length: Math.floor(h / step) }, (_, i) => {
    const dx = (hash(i, seed) - 0.5) * 16 + Math.sin(i / 7 + seed) * 5;
    return box(x - w / 2 + dx, y - (i + 1) * step, w, step - 1.6, hash(i, seed, 2) < 0.14 ? "accent3" : i % 3 ? "white" : "paper", { line: 0 });
  });
}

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
  held("marker", [26, 88], "A marker held up in one hand, ready to write on a board.", () => [bar([[0, 26], [0, -34]], 11, "white"), bar([[0, 26], [0, 6]], 12, "accent2", { line: 0 }), poly([[-5, -36], [5, -36], [2, -50], [-2, -50]], "dark")]),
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

const text = (x: number, y: number, w: number, n: number, gap = 11): Shape[] => Array.from({ length: n }, (_, i) => bar([[x, y + i * gap], [x + w * (i % 3 === 2 ? 0.6 : 1), y + i * gap]], 4, "metalD"));

/** Studying, research and sleep: for the styles that have the places to go with them. */
export const STUDY_PROPS: readonly FlatProp[] = [
  held("open_book", [150, 90], "An open book held up to read; use with pose chest or present.", () => [
    poly([[-76, -62], [0, -48], [76, -62], [76, 22], [0, 36], [-76, 22]], "accentD"), poly([[-70, -68], [0, -52], [0, 28], [-70, 14]], "white"), poly([[70, -68], [0, -52], [0, 28], [70, 14]], "paper"),
    ...text(-60, -44, 48, 5), ...text(12, -36, 48, 5),
  ]),
  held("clipboard", [92, 128], "A clipboard with notes; a researcher, a doctor, a check. Use with pose chest or present.", () => [
    round(-46, -92, 92, 122, 7, "wood"), box(-38, -78, 76, 100, "white", { line: 0 }), round(-18, -100, 36, 18, 5, "metal"), ...text(-28, -60, 56, 6, 13),
  ]),
  held("sheet", [84, 110], "One sheet of paper with a list on it, held up; a test, a list, results.", () => [box(-42, -84, 84, 108, "white"), ...text(-30, -64, 60, 7, 12)]),
  held("flash_card", [110, 74], "A flash card with a question mark, held up; testing yourself.", () => [
    round(-55, -62, 110, 76, 8, "white"), bar([[-10, -40], [-4, -49], [8, -48], [11, -37], [1, -26], [1, -19]], 7, "accent"), oval(1, -7, 4.5, 4.5, "accent", { line: 0 }),
  ]),
  held("pencil", [20, 84], "A yellow pencil, for writing notes.", () => [bar([[0, 26], [0, -34]], 9, "gold"), box(-5, 20, 10, 9, "accent", { line: 0 }), poly([[-5, -34], [5, -34], [0, -48]], "paper"), poly([[-2, -43], [2, -43], [0, -49]], "dark")]),
  held("flask", [70, 100], "A glass lab flask with blue liquid; chemistry, an experiment.", () => [
    poly([[-9, -76], [9, -76], [9, -40], [32, 14], [-32, 14], [-9, -40]], "metal"), poly([[-18, -16], [18, -16], [27, 9], [-27, 9]], "accent2", { line: 0, lit: true }), round(-13, -82, 26, 9, 4, "white"),
  ]),
  placed("book_stack", [200, 170], "A stack of thick books; a lot to learn, research.", () => (["accent2", "accent", "leafD", "gold", "accent2D"] as const).flatMap((c, i) => {
    const [w, x] = [184 - (i * 23) % 40, ((i * 37) % 26) - 13];
    return [round(x - w / 2, -34 - i * 33, w, 32, 5, c), box(x + w / 2 - 14, -29 - i * 33, 14, 22, "paper", { line: 0 }), box(x - w / 2 + 18, -34 - i * 33, 8, 32, "paper", { line: 0 })];
  })),
  placed("paper_stack", [160, 200], "A tall, slightly crooked stack of papers; too much to study, paperwork.", () => paperStack(0, 0, 150, 200, 4)),
];
export const PROP_BY_ID: Readonly<Record<string, FlatProp>> = Object.fromEntries([...PROPS, ...STUDY_PROPS].map((p) => [p.id, p]));

export interface FlatCrowd { id: string; description: string; n: number; layout: "queue" | "scatter" }
export const CROWDS: readonly FlatCrowd[] = [
  { id: "queue", description: "A line of four customers waiting their turn behind the cast.", n: 4, layout: "queue" },
  { id: "bystanders", description: "Three people standing about in the background; a busy shop, street or office.", n: 3, layout: "scatter" },
  { id: "busy_crowd", description: "Six people filling the background; a rush, a launch, a packed place.", n: 6, layout: "scatter" },
];
export const CROWD_BY_ID: Readonly<Record<string, FlatCrowd>> = Object.fromEntries(CROWDS.map((c) => [c.id, c]));
