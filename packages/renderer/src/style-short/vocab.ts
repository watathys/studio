// Style-short's vocabulary. Poses, faces, lights and camera moves keep the platform's shared ids (the planner already
// knows them), mapped here onto what engine/cast.ts draws; props and crowds are this style's own. Pure data.
import type { MadeObject } from "../made/stage";
import type { Arms, Face, Prop } from "./engine/cast";

/** The shared pose ids, as the arms cast.ts draws. */
export const ARMS_OF: Record<string, Arms> = {
  rest: "down", open: "offer", point: "point", raise: "raise", shrug: "shrug", chin: "cough", chest: "hold",
  hips: "hips", wave: "raise", present: "offer", fists: "belly", cross: "cross",
};

/** The shared face ids, as the faces cast.ts draws. */
export const FACE_OF: Record<string, Face> = {
  neutral: "neutral", deadpan: "sleepy", smug: "smug", happy: "smirk", joy: "laugh", excited: "smirk",
  worried: "worried", sheepish: "smirk", sad: "worried", angry: "angry", surprised: "shock", shocked: "shock",
  skeptical: "smug", thinking: "neutral", sly: "smirk", proud: "smug", amused: "smirk", laugh: "laugh",
};

export type PropKind = "held" | "placed";
export interface PropDef {
  id: string;
  description: string;
  kind: PropKind;
  /** drawn for this video (made/stage.ts) */
  made?: MadeObject;
  /** held props: what cast.ts draws in the hand */
  hand?: Prop;
  /** placed props: width, height, depth in metres (for the hit map) */
  size: [number, number, number];
}

const held = (id: string, hand: Prop, description: string): PropDef => ({ id, description, kind: "held", hand, size: [0.14, 0.22, 0.1] });
const placed = (id: string, size: [number, number, number], description: string): PropDef => ({ id, description, kind: "placed", size });

export const PROPS: PropDef[] = [
  held("coffee_cup", "cup", "A coffee cup held in one hand; use with pose chest (held at the chest) or chin (a sip)."),
  held("bottle", "bottle", "A drink bottle held in one hand."),
  held("bowl", "bowl", "A bowl held out in both hands; use with pose present."),
  held("phone", "phone", "A smartphone held up in one hand, its lit screen facing the viewer."),
  held("card", "card", "A payment card held up in one hand."),
  held("cash", "cash", "A wad of banknotes held up in one hand."),
  held("marker", "chalk", "A marker or chalk held up in one hand, ready to write on a board."),
  placed("parcel", [0.5, 0.36, 0.4], "A taped cardboard parcel on the floor or a counter; deliveries, orders, moving."),
  placed("potted_plant", [0.5, 1.2, 0.5], "A big leafy plant in a pot; warmth in any room."),
  placed("laptop", [0.36, 0.25, 0.28], "An open laptop with a glowing screen; put it on a table, desk or counter."),
  placed("cash_stack", [0.6, 0.5, 0.4], "A neat stack of banknote bundles; profit, savings, a big number."),
  placed("crate", [0.6, 0.5, 0.5], "A wooden crate; stock, a delivery, something to stand on."),
];

export const PROP_BY_ID: Record<string, PropDef> = Object.fromEntries(PROPS.map((p) => [p.id, p]));

export interface CrowdDef {
  id: string;
  description: string;
  /** how many extras, and how they stand */
  n: number;
  layout: "queue" | "scatter";
}

export const CROWDS: CrowdDef[] = [
  { id: "queue", description: "A line of four or five customers waiting their turn behind the cast.", n: 5, layout: "queue" },
  { id: "bystanders", description: "Three or four people standing about in the background; a busy shop, street or office.", n: 4, layout: "scatter" },
  { id: "busy_crowd", description: "Seven or eight people filling the background; a rush, a launch, a packed place.", n: 8, layout: "scatter" },
];

export const CROWD_BY_ID: Record<string, CrowdDef> = Object.fromEntries(CROWDS.map((c) => [c.id, c]));
