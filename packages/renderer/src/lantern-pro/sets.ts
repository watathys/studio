// The SetSpec table: every place the Lantern Pro engine can draw, with the one line Claude reads and the geometry the
// layout needs (where people can stand, how far the camera may go, which wall boards to keep clear).
// Coordinates are set-local metres: x to the right, z toward the camera (the back wall is at negative z), y up.
// Pure data: no three.js, so the planner, validator, timeline and hit map can use it in Node.
import type { SetSpec, V3 } from "./types";

type Partial3 = Partial<SetSpec> & Pick<SetSpec, "id" | "description" | "native">;

/** Interior defaults: a ~6.6 m wide room, back wall at `back`, front wall about 8 m in front of it. */
const room = (back: number, o: Partial3): SetSpec => ({
  indoor: true,
  relights: [],
  stage: { x: [-2.4, 2.4], z: [back + 0.8, back + 5.4] },
  home: [0, 1.2, back + 2.4],
  camZMax: back + 7.4,
  camXMax: 2.8,
  maxDist: 6.2,
  yawMax: 36,
  signAt: [0, 1.95, back + 0.08],
  ...o,
});

/** Street defaults: kerb-to-kerb roadway between two pavement rows, running away from the camera (-z). */
const street = (o: Partial3): SetSpec => ({
  indoor: false,
  relights: [],
  stage: { x: [-5.0, 5.0], z: [-22, 4] },
  home: [0, 1.5, -8],
  camZMax: 11,
  camXMax: 5.2,
  maxDist: 15,
  yawMax: 48,
  minHeight: 0.9,
  signAt: [0, 3.2, -12],
  ...o,
});

const v = (x: number, y: number, z: number): V3 => [x, y, z];

export const SET_SPECS: SetSpec[] = [
  // ---------- konbini and shops ----------
  street({
    id: "konbini_street_night", native: "night", relights: ["dusk"],
    description: "Tokyo street at night: a blue-white convenience store on the left pavement faces a rival store on the right, glowing signs, big screen at the end. People stand on the pavements at x ±4.8, z -11..-4.",
    stage: { x: [-5.0, 5.0], z: [-20, 4] }, home: v(0, 1.6, -8), signAt: v(0, 3.4, -10),
  }),
  street({
    id: "konbini_street_1975", native: "day", relights: [],
    description: "A 1975 Japanese shopping street in daylight with the first convenience store opening on the left pavement. Pavements at x ±4.8, shop front at z -8.",
    stage: { x: [-5.0, 5.0], z: [-20, 4] }, home: v(0, 1.6, -8),
  }),
  street({
    id: "familymart_street_night", native: "night", relights: [],
    description: "Tokyo night street with a green-and-blue convenience store front on the left pavement and a rival store opposite. Stand people on the pavements at x ±4.8.",
    stage: { x: [-5.0, 5.0], z: [-20, 4] }, home: v(0, 1.6, -8), signAt: v(0, 3.4, -10),
  }),
  room(-2.2, {
    id: "corner_store_inside", native: "day",
    description: "Inside an old corner shop: wooden counter with milk, bread, eggs and dip on it (counter top 1.0 m at z 0), shelves behind. The clerk stands behind the counter at z -0.75; customers at z +1..+2.",
    stage: { x: [-2.6, 2.6], z: [-1.6, 3.0] },
    surfaces: [{ x: [-2.2, 2.2], z: [-0.3, 0.4], y: 1.0 }], home: v(0, 1.2, 0.6), camZMax: 4.4,
  }),
  street({
    id: "ohio_corner_store", native: "day", relights: [],
    description: "Midwestern brick corner store in daylight with a LAWSON'S sign, news box and a road in front. Stand people on the pavement at z 1..4; the store front is at z 0.",
    stage: { x: [-7, 7], z: [0.8, 8] }, home: v(0, 1.4, 1.5), camZMax: 18, camXMax: 9, maxDist: 14, yawMax: 45, signAt: v(0, 2.95, 0.2),
  }),
  street({
    id: "dairy_plant_ohio", native: "day", relights: [],
    description: "1939 dairy plant yard in Ohio: milk counter under an awning, loading dock, truck, EST. 1939 board on the plant front. Stand people on the yard at z 0.8..6.",
    stage: { x: [-7, 7], z: [0.8, 8] }, home: v(0, 1.4, 1.5), camZMax: 18, camXMax: 9, maxDist: 14, yawMax: 45, signAt: v(-1.6, 2.1, 0.06),
  }),
  room(-3.4, {
    id: "discount_aisle", native: "day",
    description: "A narrow discount-store aisle with packed shelves, price tags and hanging signs. Stand people in the aisle centre (x ±0.6).",
    stage: { x: [-0.9, 0.9], z: [-2.0, 3.0] }, camXMax: 1.2, camZMax: 4.4, maxDist: 5, yawMax: 20,
  }),
  room(-11, {
    id: "packed_aisle_night", native: "night",
    description: "One long narrow shop aisle at night, goods stacked floor to ceiling, hanging POP banners, fluorescent tubes. Stand people at x ±0.4 along the aisle, z -9..2.",
    stage: { x: [-0.45, 0.45], z: [-9, 2] }, home: v(0, 1.3, -2), camXMax: 0.6, camZMax: 2.6, maxDist: 5, yawMax: 16,
  }),
  room(-4.5, {
    id: "shop_1978", native: "day", relights: ["night"],
    description: "A small 1978 Tokyo discount shop (5 x 6.5 m): crowded shelves, a stepladder, a storage door at the back, a door to the street. Stand people at z -2..3.",
    stage: { x: [-1.9, 1.9], z: [-3.0, 3.0] }, camZMax: 4.0, camXMax: 2.2, maxDist: 5, yawMax: 30,
  }),
  // ---------- showa and other streets ----------
  street({
    id: "street_ginza_day", native: "day", relights: [],
    description: "1970s Ginza department-store street in daylight: stone shop fronts with Japanese signs, awnings, pavements either side. Stand people on the pavements at x ±4.8.",
    stage: { x: [-5.0, 5.0], z: [-22, 4] }, home: v(0, 1.6, -9),
  }),
  street({
    id: "street_ginza_night", native: "night", relights: [],
    description: "1971 Ginza by night: neon shop signs, lit windows, rain-dark road, no screens. Stand people on the pavements at x ±4.8.",
    stage: { x: [-5.0, 5.0], z: [-22, 4] }, home: v(0, 1.6, -9),
  }),
  street({
    id: "street_tokyo_night", native: "night", relights: [],
    description: "Modern Tokyo street at night: lit shop windows, pink sky glow, a big screen at the far end. Stand people on the pavements at x ±4.8.",
    stage: { x: [-5.0, 5.0], z: [-22, 4] }, home: v(0, 1.6, -9),
  }),
  street({
    id: "street_hk_night", native: "night", relights: [],
    description: "Hong Kong street at night: red paifang gate, strings of red lanterns, neon signboards, a lit green tram and a pagoda closing the street. Stand people on the pavements at x ±4.8.",
    stage: { x: [-5.0, 5.0], z: [-12, 4] }, home: v(0, 1.8, -6),
  }),
  street({
    id: "street_seoul_day", native: "day", relights: [],
    description: "Seoul street in daylight: Korean shop signs, a street-food stall on the left pavement, a SEOUL road sign. Stand people on the pavements at x ±4.8.",
    stage: { x: [-5.0, 5.0], z: [-22, 4] }, home: v(0, 1.6, -9),
  }),
  street({
    id: "alley_1978", native: "day", relights: ["night"],
    description: "A 1978 Tokyo back street: two-storey shop houses, utility poles and wires, a small shop with a sign board in the middle. The road is at z > 0.3; stand people in front of the shop at z 1..5.",
    stage: { x: [-5, 5], z: [0.8, 6] }, home: v(0, 1.4, 1.5), camZMax: 14, camXMax: 7, maxDist: 12, yawMax: 42, signAt: v(0, 2.6, 0.1),
  }),
  street({
    id: "suburb_1971", native: "golden", relights: [],
    description: "A 1971 Japanese suburb at golden hour: low houses, a roadside sign board, a car on the road. Stand people on the road edge at z -4..2.",
    stage: { x: [-6, 6], z: [-5, 3] }, home: v(0, 1.4, -2), camZMax: 12, camXMax: 7, maxDist: 12, yawMax: 42, signAt: v(-1, 2.5, -6),
  }),
  street({
    id: "suburb_street_day", native: "day", relights: ["golden"],
    description: "A friendly American suburb street: pastel clapboard houses with porches and doormats, lawns, round trees, mailboxes, a parked car. Stand people on the pavement at z -3..3.",
    stage: { x: [-9, 9], z: [-6, 4] }, home: v(0, 1.4, -2), camZMax: 12, camXMax: 10, maxDist: 12, yawMax: 42,
  }),
  street({
    id: "roadside_1984", native: "day", relights: ["golden"],
    description: "1984 Hiroshima roadside: a big warehouse-style clothing store with a parking lot, two-lane road, road sign, pylon sign, flags and hills. Golden hour has long warm shadows. Stand people in the lot at z 1..5.",
    stage: { x: [-6, 6], z: [1.0, 6] }, home: v(0, 1.6, 1.5), camZMax: 18, camXMax: 9, maxDist: 14, yawMax: 42, signAt: v(0, 5.0, 5.3),
  }),
  street({
    id: "fried_chicken_lot_xmas", native: "night", relights: [],
    description: "Snowy Christmas-night car park of a fried-chicken shop: lit shop front, a tree built of party barrels, falling snow, a danchi block behind. Stand people on the lot at z 0..6.",
    stage: { x: [-6, 6], z: [0, 7] }, home: v(0, 1.4, 2), camZMax: 16, camXMax: 9, maxDist: 12, yawMax: 42, signAt: v(0, 2.8, 0.3),
  }),
  // ---------- offices and desks ----------
  room(-2.4, {
    id: "office_bright", native: "day",
    description: "A bright little modern office on a sunny morning: standing desk with a laptop in the middle (desk top 0.88 m at z -0.45), window onto rooftops, bookshelf, plants. Stand people at z -1.2..2.",
    stage: { x: [-2.2, 2.2], z: [-1.6, 2.4] },
    surfaces: [{ x: [-0.8, 0.8], z: [-0.8, -0.1], y: 0.88 }], boards: [{ x: [-1.9, -0.9], z: -2.35 }], signAt: v(-1.4, 1.75, -2.34),
  }),
  room(-2.6, {
    id: "office_marketing_1999", native: "day",
    description: "A 1999 Osaka marketing office: grey carpet, island desks with beige CRT monitors, filing cabinets, a big wall calendar on the back wall. Stand people between the desks at z -1.5..2.",
    stage: { x: [-2.2, 2.2], z: [-1.6, 2.4] }, boards: [{ x: [-1.6, 1.6], z: -2.55 }],
  }),
  room(-2.6, {
    id: "ward_office_counter", native: "day",
    description: "A Japanese city ward-office service counter: long counter (top 1.0 m at z 0), the clerk side behind with desks, a big date board on the back wall, hanging signs. Clerks stand at z -1.5; visitors at z 0.8..2.5.",
    stage: { x: [-2.4, 2.4], z: [-1.8, 2.8] }, surfaces: [{ x: [-2.8, 2.8], z: [-0.35, 0.35], y: 1.0 }], boards: [{ x: [-1.2, 1.2], z: -2.55 }], signAt: v(0, 2.45, -2.5),
  }),
  room(-3.0, {
    id: "agency_office_1954", native: "day",
    description: "A London 1954 fact-finding agency office: filing cabinets, shelves of reference books, a big window over rooftops, a desk (top 0.8 m) with people standing behind it at z -0.42.",
    stage: { x: [-2.4, 2.4], z: [-1.5, 2.6] },
  }),
  room(-2.4, {
    id: "paper_desk", native: "day", relights: ["night"],
    description: "A close desk with a sheet of paper to write on (desk top 0.75 m), a pen, a cup; night version adds a green banker's lamp pooling warm light. Best for inserts and over-the-shoulder shots.",
    stage: { x: [-1.4, 1.4], z: [-1.2, 1.8] }, surfaces: [{ x: [-1.0, 1.0], z: [-0.6, 0.6], y: 0.75 }], camZMax: 3.4, camXMax: 1.8, maxDist: 3.8, yawMax: 30,
  }),
  room(-2.3, {
    id: "registry_counter", native: "day", relights: ["golden", "dusk"],
    description: "A registry office counter (top 1.05 m); the golden relight throws hard sunbeams through blind slats across the wall and counter. The clerk stands behind at z -0.78.",
    stage: { x: [-2.0, 2.0], z: [-1.5, 2.4] }, surfaces: [{ x: [-1.8, 1.8], z: [-0.3, 0.45], y: 1.05 }],
  }),
  room(-20, {
    id: "flagship_inside", native: "day",
    description: "Inside a big clothing flagship: towering cubby walls of folded clothes in a colour gradient, tables of stacks, light strips, polished floor. Stand people in the middle at z -8..2.",
    stage: { x: [-3, 3], z: [-10, 2] }, home: v(0, 1.4, -4), camXMax: 4.5, camZMax: 5, maxDist: 9, yawMax: 40,
  }),
  // ---------- hospital ----------
  room(-3.4, {
    id: "hospital_ward", native: "day",
    description: "A Japanese hospital ward: four made beds along the back wall (x -3.3, -1.1, 1.1, 3.3) each with an IV stand and bag. Doctors and visitors stand between the beds and the camera at z -2..1.",
    stage: { x: [-3.6, 3.6], z: [-2.3, 2.4] }, camXMax: 3.6, maxDist: 7,
  }),
  street({
    id: "hospital_front", native: "day", relights: [],
    description: "A 1970s Japanese hospital: a four-storey white block, entrance canopy, a HOSPITAL monument sign, pine trees. Stand people on the forecourt at z -6..2.",
    stage: { x: [-6, 6], z: [-6, 3] }, home: v(0, 1.6, -3), camZMax: 10, camXMax: 7, maxDist: 14, yawMax: 42, signAt: v(-4.2, 1.0, -2.2),
  }),
  room(-8, {
    id: "hospital_corridor", native: "day",
    description: "A hospital corridor running away from the camera: benches along the walls, double doors at the end with a lit SURGERY lamp. Stand people in the middle at x ±0.8, z -5..2.",
    stage: { x: [-1.0, 1.0], z: [-6, 2.5] }, home: v(0, 1.4, -2), camXMax: 1.3, camZMax: 4.5, maxDist: 7, yawMax: 18, signAt: v(0, 2.42, -7.95),
  }),
  room(-3.0, {
    id: "operating_room", native: "day",
    description: "An operating room: green tiles, a big surgical lamp, the table with a draped patient at z -1.4, an ECG monitor. The surgeon stands at z -2.1; others around at z -0.5..1.5.",
    stage: { x: [-2.0, 2.0], z: [-2.4, 1.6] }, camZMax: 3.6, camXMax: 2.2, maxDist: 5, yawMax: 34,
  }),
  room(-2.4, {
    id: "clinic", native: "day",
    description: "A small rural clinic room: examination bed, instrument shelf, a window, a desk. Stand people at z -1.5..2.",
    stage: { x: [-2.0, 2.0], z: [-1.6, 2.2] }, camZMax: 4.2, camXMax: 2.6, maxDist: 5.4,
  }),
  room(-2.6, {
    id: "meeting_room_1979", native: "day",
    description: "A 1979 meeting room: a long table (top 0.74 m), a presentation board on the back wall, chairs. Stand people at the table ends and behind it at z -1.8..2.",
    stage: { x: [-2.2, 2.2], z: [-1.8, 2.4] }, boards: [{ x: [-0.55, 0.95], z: -2.56 }], surfaces: [{ x: [-1.4, 1.4], z: [-0.6, 0.6], y: 0.74 }],
  }),
  room(-7.9, {
    id: "factory_hall", native: "day",
    description: "A 1970s IV-bag factory hall: three conveyor belts (x -3.2, 0, 3.2) running toward the camera with bags on them, crates, high windows, a company sign on the back wall. Stand people between belts at z -3..2.",
    stage: { x: [-4.5, 4.5], z: [-4, 2.5] }, home: v(0, 1.4, -2), camXMax: 4.5, camZMax: 5, maxDist: 8, yawMax: 40,
  }),
  // ---------- homes ----------
  room(-2.7, {
    id: "living_room_kotatsu_xmas", native: "night",
    description: "A Japanese living room on Christmas Eve: tatami, a kotatsu table (top 0.42 m) in the middle, a twinkling Christmas tree, flat TV, party barrel on the table, night town in the window. People stand at the table: back z -1.0.",
    stage: { x: [-2.4, 2.4], z: [-1.6, 2.8] },
    surfaces: [{ x: [-0.6, 0.6], z: [-0.43, 0.43], y: 0.42 }], boards: [{ x: [0.5, 1.0], z: -2.68 }, { x: [1.2, 2.3], z: -2.25 }], signAt: v(0.75, 1.62, -2.66), camZMax: 4.7,
  }),
  room(-2.7, {
    id: "living_room_kotatsu_1970", native: "night",
    description: "The same living room in 1970: a CRT TV on legs, a 1970 calendar, rice and miso on the kotatsu, a small cake, no tree. Stand people at the table: back side z -1.0, ends x ±0.95.",
    stage: { x: [-2.4, 2.4], z: [-1.6, 2.8] },
    surfaces: [{ x: [-0.6, 0.6], z: [-0.43, 0.43], y: 0.42 }], boards: [{ x: [0.5, 1.0], z: -2.68 }, { x: [1.2, 2.3], z: -2.25 }], signAt: v(0.75, 1.62, -2.66), camZMax: 4.7,
  }),
  room(-2.4, {
    id: "fried_chicken_shop", native: "day",
    description: "Inside a fried-chicken shop: counter (top 1.0 m), a menu board over the back wall, a stack of party barrels on the counter, a notice board on the right. The manager stands at z -0.75; customers at z 1..2.5.",
    stage: { x: [-2.2, 2.2], z: [-1.6, 2.6] }, surfaces: [{ x: [-1.6, 1.6], z: [-0.3, 0.4], y: 1.0 }], boards: [{ x: [-1.2, 0.0], z: -2.35 }, { x: [1.8, 2.9], z: -2.35 }], signAt: v(-0.6, 2.5, -2.34),
  }),
  room(-2.3, {
    id: "apartment_kitchen_evening", native: "dusk",
    description: "A Tokyo apartment kitchen in the evening: breakfast counter (top 0.92 m), pale cabinets, a fridge, a window onto dusk city lights, a tear-off calendar on the back wall, pendant lamps. The cook stands behind the counter at z -0.62.",
    stage: { x: [-2.0, 2.0], z: [-1.5, 2.2] }, surfaces: [{ x: [-1.2, 1.2], z: [-0.3, 0.4], y: 0.92 }], boards: [{ x: [0.15, 0.95], z: -2.27 }], signAt: v(0.55, 1.55, -2.27),
  }),
  room(-5.9, {
    id: "living_room_modern_night", native: "night",
    description: "A modern living room at night: TV on a low console, a sofa facing it (seat front z 0.9), a coffee table with a laptop, floor lamp, bookshelf, a dark window with city lights.",
    stage: { x: [-2.2, 2.2], z: [-2.0, 3.2] }, home: v(0, 1.2, 0.3), camZMax: 5.4, camXMax: 2.8, maxDist: 6,
  }),
  room(-6.0, {
    id: "newsroom", native: "day",
    description: "A TV newsroom: an anchor desk (top 1.05 m), a big backdrop screen, a wall of smaller screens, studio lights on a rig, two cameras, glossy floor. The anchor stands behind the desk at z -1.4.",
    stage: { x: [-3.0, 3.0], z: [-2.2, 3.0] }, home: v(0, 1.4, -1), camZMax: 6, camXMax: 3.6, maxDist: 8, yawMax: 40,
  }),
  room(-2.4, {
    id: "bedroom_pastel", native: "day",
    description: "A pastel bedroom on a bright afternoon: unmade bed back-left, wall clock, sunny window, dresser back-right with keys and phone, front door on the right wall, red sneakers, laundry pile, chair buried in clothes.",
    stage: { x: [-2.0, 2.4], z: [-1.4, 2.8] }, boards: [{ x: [-2.4, -0.8], z: -2.36 }], signAt: v(1.4, 1.9, -2.34),
  }),
  room(-2.4, {
    id: "bedroom_morning", native: "day",
    description: "A pastel bedroom at sunrise with a made double bed against the back wall, phone on the sheet beside the pillow, nightstand with lamp and water, lavender rug. Stand people on the right of the bed, x 1..2.4.",
    stage: { x: [0.9, 2.5], z: [-1.0, 2.6] },
  }),
  room(-2.5, {
    id: "kitchen_pastel", native: "day",
    description: "A bright pastel kitchen on a weekday afternoon: a kitchen island (top 0.9 m) in the middle with a phone, mug and cereal bowl, window over the sink, fridge on the left, a weekly planner on the wall.",
    stage: { x: [-2.2, 2.2], z: [-1.4, 2.6] }, surfaces: [{ x: [-0.9, 0.9], z: [-0.6, 0.1], y: 0.9 }], boards: [{ x: [0.3, 1.1], z: -2.46 }],
  }),
  room(-2.5, {
    id: "cafe_pastel", native: "day",
    description: "A bright little sandwich cafe: checker floor, counter (top 1.0 m) with register, pastry case and tip jar, chalk menu board on the back wall, two small tables front-left, window on the left.",
    stage: { x: [-2.4, 2.4], z: [-1.4, 2.6] }, surfaces: [{ x: [-1.8, 1.8], z: [-1.2, -0.5], y: 1.0 }], boards: [{ x: [-1.4, 0.2], z: -2.46 }],
  }),
  room(-2.4, {
    id: "lab_classroom", native: "day",
    description: "A bright lab classroom for the lesson beat: a big wall whiteboard (portrait, centre-right of the back wall), lab bench with beakers on the left, shelves of jars on the right, an atom poster.",
    stage: { x: [-2.2, 2.2], z: [-1.4, 2.6] }, boards: [{ x: [-0.15, 0.95], z: -2.37 }], signAt: v(0.4, 1.5, -2.37),
  }),
  room(-2.6, {
    id: "apartment_game_table", native: "day",
    description: "A friend's apartment on a sunny afternoon: dining table (top 0.75 m) in a gingham cloth in the middle with a trivia board game, popcorn and soda, window onto rooftops, fridge back-left.",
    stage: { x: [-2.4, 2.4], z: [-2.0, 2.6] }, surfaces: [{ x: [-0.9, 0.9], z: [-0.6, 0.6], y: 0.75 }],
  }),
];

export const SET_SPEC_BY_ID: Record<string, SetSpec> = Object.fromEntries(SET_SPECS.map((s) => [s.id, s]));
