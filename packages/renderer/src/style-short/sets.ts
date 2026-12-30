// The places style-short can draw: the one line the planner reads, and the geometry the plan needs (where people can
// stand, where the camera may go, where the sign board is). Pure data: no three.js, so the catalog, planner and hit map
// can use it in Node. Coordinates are set-local metres: x to the right, z towards the camera (the back wall is at
// negative z), y up. places/podium.ts builds the matching geometry at ORIGIN[place].
import type { MadePlace } from "../made/stage";

export type PlaceId = "tire" | "street" | "attic" | "apt" | "office" | "vc" | "stage" | "hq";
/** A place drawn for one video. */
export type MadeId = `made:${string}`;
export type V3 = [number, number, number];
type Range = [number, number];

/** Where each place sits in the one world (x, metres): far enough apart that fog hides each from the others. */
export const PLACE_X: Record<PlaceId, number> = { tire: 4000, street: 4400, attic: 4800, apt: 5200, office: 5600, vc: 6000, stage: 6400, hq: 6800 };

export interface SetDef {
  id: string;
  description: string;
  place: PlaceId | MadeId;
  /** the middle of its floor, along x in the world */
  at: number;
  /** drawn for this video (made/stage.ts) */
  made?: MadePlace;
  indoor: boolean;
  /** where cast may stand */
  stage: { x: Range; z: Range };
  /** the floor height there (a raised stage) */
  floorY: number;
  /** floor rectangles nobody may stand in (counters, desks, tables); a placed prop over one rests on its top */
  blocks: { x: Range; z: Range; top: number }[];
  /** what an empty shot looks at */
  home: V3;
  /** the camera's box */
  cam: { x: Range; y: Range; z: Range };
  /** a pitched roof the camera must stay under: its ridge height (at x 0) and how fast it drops per metre of x */
  roof?: { ridge: number; slope: number };
  /** the board a shot's `sign` text is written on: its centre and the way it faces (a unit vector on the floor) */
  board: { at: V3; facing: [number, number]; size: [number, number] } | null;
}

const set = (o: Omit<SetDef, "at"> & { place: PlaceId }): SetDef => ({ ...o, at: PLACE_X[o.place] });

export const SET_DEFS: SetDef[] = [
  set({
    id: "auto_shop",
    description: "A small lamp-lit tire and auto shop: a counter with a card reader, tire racks, shelves of oil, a slate board on the back wall for sign text.",
    place: "tire", indoor: true,
    stage: { x: [-3.2, 3.2], z: [-2.2, 4.6] }, floorY: 0,
    blocks: [{ x: [-1.95, 1.95], z: [-1.45, -0.55], top: 1.03 }],
    home: [0, 1.25, -0.9],
    cam: { x: [-4.1, 4.1], y: [0.5, 3.5], z: [-2.6, 7.6] },
    board: { at: [-1.45, 2.4, -3.33], facing: [0, 1], size: [1.5, 1.0] },
  }),
  set({
    id: "main_street",
    description: "A small-town main street: brick shop fronts with awnings, string lights, lamp posts, a bike shop whose long sign carries sign text, mountains behind.",
    place: "street", indoor: false,
    stage: { x: [-5.4, 5.4], z: [-18, 9] }, floorY: 0,
    blocks: [],
    home: [0, 1.5, -2],
    cam: { x: [-5.6, 5.6], y: [0.6, 40], z: [-20, 16] },
    board: { at: [6.44, 2.95, 2.5], facing: [-1, 0], size: [4.6, 0.75] },
  }),
  set({
    id: "attic_office",
    description: "A cosy attic startup office under bare rafters: a folding table with two laptops, a round window, a whiteboard for sign text, bike wheels on the beams.",
    place: "attic", indoor: true,
    stage: { x: [-2.2, 2.2], z: [-2.9, 3.6] }, floorY: 0,
    blocks: [{ x: [-1.8, 0.8], z: [-2.25, -1.25], top: 0.98 }],
    home: [0, 1.2, -1.6],
    cam: { x: [-2.4, 2.4], y: [0.5, 2.6], z: [-3.4, 4.6] },
    roof: { ridge: 3.3, slope: 0.74 },
    board: { at: [1.15, 1.4, -3.1], facing: [-0.12, 0.99], size: [1.3, 0.85] },
  }),
  set({
    id: "bedroom_desk",
    description: "A small bedroom: a desk with a laptop and lamp, a bed with a striped blanket, sticky notes, a poster on the wall for sign text.",
    place: "apt", indoor: true,
    stage: { x: [-0.9, 1.9], z: [-1.35, 1.9] }, floorY: 0,
    blocks: [{ x: [-0.45, 1.15], z: [-2.3, -1.55], top: 0.975 }, { x: [-2.25, -1.05], z: [-0.6, 1.7], top: 0.61 }],
    home: [0.3, 1.15, -1.2],
    cam: { x: [-2.0, 2.0], y: [0.5, 2.5], z: [-1.6, 5.0] },
    board: { at: [2.22, 2.0, -1.2], facing: [-1, 0], size: [0.7, 1.0] },
  }),
  set({
    id: "wood_office",
    description: "A wood-panelled office: a big desk with a banker's lamp, bookshelves, plaques, a wall clock, a window onto the city. No board: sign text shows as a caption card.",
    place: "office", indoor: true,
    stage: { x: [-2.6, 2.6], z: [-3.0, 3.2] }, floorY: 0,
    blocks: [{ x: [-1.25, 1.25], z: [-2.15, -1.05], top: 0.84 }, { x: [-1.2, 1.2], z: [0.05, 0.75], top: 0.52 }],
    home: [0, 1.2, -1.6],
    cam: { x: [-3.0, 3.0], y: [0.5, 2.9], z: [-3.2, 6.5] },
    board: null,
  }),
  set({
    id: "boardroom",
    description: "A glass boardroom high over a night city: a long dark table with chairs, a big wall screen for sign text, a stone wall.",
    place: "vc", indoor: true,
    stage: { x: [-3.2, 3.2], z: [-3.4, 3.4] }, floorY: 0,
    blocks: [{ x: [-2.6, 2.6], z: [-2.1, 0.5], top: 0.82 }],
    home: [0, 1.2, -0.8],
    cam: { x: [-3.5, 3.5], y: [0.5, 3.0], z: [-3.6, 6.5] },
    board: { at: [-3.84, 2.1, -0.3], facing: [1, 0], size: [2.2, 1.25] },
  }),
  set({
    id: "stage",
    description: "A theatre stage with red curtains and a huge screen for sign text, rows of seats with an audience seen from behind. Cast stand on the raised stage.",
    place: "stage", indoor: true,
    stage: { x: [-3.6, 3.6], z: [-5.6, -2.4] }, floorY: 0.6,
    blocks: [],
    home: [0, 1.8, -3.8],
    cam: { x: [-6.5, 6.5], y: [1.0, 6.0], z: [-5.8, 8.5] },
    board: { at: [0, 3.2, -6.78], facing: [0, 1], size: [5.0, 2.8] },
  }),
  set({
    id: "lobby",
    description: "A tall company lobby: big self-lit letters on a wood wall carry sign text, a tower of cash bundles in the middle, plants, benches, iron lanterns.",
    place: "hq", indoor: true,
    stage: { x: [-5.2, 5.2], z: [-5.2, 5.2] }, floorY: 0,
    blocks: [{ x: [-1.9, 1.9], z: [-3.3, -1.2], top: 0.14 }],
    home: [0, 1.4, -1],
    cam: { x: [-6.4, 6.4], y: [0.5, 10], z: [-5.6, 10] },
    board: { at: [0, 8.4, -6.02], facing: [0, 1], size: [7.5, 1.6] },
  }),
];

export const SET_BY_ID: Record<string, SetDef> = Object.fromEntries(SET_DEFS.map((s) => [s.id, s]));
