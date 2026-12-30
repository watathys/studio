// The places of paper pop-up as the planner and the camera need them: where people stand, where the sign is, how far
// back the lens has to be. Metres; x right, y up, z towards us. The drawing is in stage/rooms.ts. Pure data.

import type { MadePlace } from "../made/stage";

export type V3 = readonly [number, number, number];
export interface BoardSpec { /** the middle of the board */ at: V3; w: number; h: number; /** leans back, radians */ lean: number }
export interface Place {
  id: string;
  description: string;
  /** what a wide shot looks at, and how many metres high the frame is there */
  aim: V3; span: number;
  /** where people may stand: left and right edge, and the line of their feet */
  x: readonly [number, number]; z: number;
  board?: BoardSpec;
  /** half width and the back and front edge of the floor, where no grass grows */
  floor?: readonly [number, number, number];
  /** there is a path through it, in this direction (radians from straight away) */
  path?: { x: number; turn: number; w: number };
  /** where its lamp burns when it is dark */
  lamp?: V3;
  /** drawn for this video (made/stage.ts) */
  made?: MadePlace;
}

const board = (at: V3, w: number, h: number, lean = 0.22): BoardSpec => ({ at, w, h, lean });
const FLOOR = [2.75, -2.1, 1.55] as const;

export const PLACES: readonly Place[] = [
  { id: "office", description: "A little paper office with its front open to the meadow: a whiteboard, a desk with a lit computer, a plant. Sign: the whiteboard.", aim: [0, 0.95, 0], span: 7.4, x: [-1.6, 1.5], z: 0.55, board: board([-1.15, 1.85, -1.92], 2, 1.2), floor: FLOOR, lamp: [1.2, 1.35, -0.75] },
  { id: "shop", description: "A village shop with its front open: shelves of jars, a counter, a striped awning with a board over it. Any local store. Sign: the shop's board.", aim: [0, 1.15, 0], span: 7.8, x: [-1.7, 1.6], z: 0.75, board: board([0, 2.95, -0.75], 3.1, 0.8), floor: FLOOR, lamp: [0, 2.2, -0.3] },
  { id: "cafe", description: "A cafe in the meadow: round tables, a striped parasol, bunting, a menu board. Sign: the menu board.", aim: [0, 0.95, 0], span: 7.2, x: [-1.2, 1.7], z: 0.6, board: board([-1.75, 1.25, -0.85], 1.5, 1.85), floor: FLOOR, lamp: [1.15, 1.9, -0.5] },
  { id: "living_room", description: "A cosy paper living room with its front open: a sofa, a floor lamp, a rug, a framed picture. Home, customers, evenings. Sign: the picture frame.", aim: [0, 0.95, 0], span: 7.2, x: [-1.6, 1.6], z: 0.7, board: board([-0.2, 2, -1.92], 1.9, 1.15), floor: FLOOR, lamp: [1.2, 1.9, 1.15] },
  { id: "street", description: "A village street: red-roofed cottages either side of a corrugated path, a church tower, a street lamp, a hanging sign. Sign: the sign over the street.", aim: [0, 1.1, 0], span: 9, x: [-1.5, 1.5], z: 0.9, board: board([1.15, 2.3, -0.85], 1.95, 0.9), path: { x: 0, turn: 0.1, w: 2.5 }, lamp: [-1.6, 2.15, -0.25] },
  { id: "park", description: "An open meadow with deer, ferns, wild flowers and round trees, a path and a bench. Fresh air, a new start. No sign.", aim: [0, 0.8, 0], span: 8.2, x: [-1.6, 1.6], z: 0.8, path: { x: 0, turn: Math.PI / 2 - 0.08, w: 1.15 } },
  { id: "stage", description: "A wooden stage in the meadow with red paper curtains and a big screen. A launch, an announcement, a lesson. Sign: the screen.", aim: [0, 1.3, 0], span: 8, x: [-1.5, 1.5], z: 0.75, board: board([0, 2.15, -1.35], 3, 1.6), floor: [2.7, -1.9, 1.4], lamp: [0, 2.9, 0.1] },
  { id: "workshop", description: "An open-sided workshop: a workbench with tools, tyres, crates, a slate. Trades and repairs. Sign: the slate.", aim: [0, 0.95, 0], span: 7.2, x: [-1.6, 1.5], z: 0.65, board: board([1.15, 1.85, -1.92], 1.9, 1.15), floor: FLOOR, lamp: [-0.9, 2.2, -0.6] },
  { id: "idea_wall", description: "One very big paper board standing in the grass: numbers, steps, a comparison, a price. Sign: the big board.", aim: [0, 1.35, 0], span: 7.8, x: [-1.7, 1.7], z: 0.85, board: board([0, 2.05, -0.9], 3.5, 1.9) },
  { id: "valley", description: "A wide valley from above: two wooden watchtowers, a long fence beside a corrugated path, deer grazing. Borders, rules, obstacles, history. No sign.", aim: [0, 1, -1.4], span: 12, x: [0.15, 1.5], z: 1, path: { x: 1.3, turn: 0.42, w: 2.3 } },
  { id: "forest", description: "A clearing between tall firs and round trees, tree stumps and ferns. Quiet, searching, being lost, growth. No sign.", aim: [0, 1, 0], span: 9, x: [-1.6, 1.6], z: 0.8 },
  { id: "map_table", description: "A wooden table in the meadow on which a paper map unfolds and little trees and markers pop up. Plans, strategy, numbers, where things are. Sign: a card standing on the map.", aim: [0, 0.95, 0.35], span: 6.7, x: [-1.5, 1.5], z: -1.15, board: board([0, 1.17, -0.3], 1.5, 0.62, 0.34), lamp: [-1.2, 1.9, 0.2] },
];
export const PLACE_BY_ID: Readonly<Record<string, Place>> = Object.fromEntries(PLACES.map((p) => [p.id, p]));
