// Builders: the imperative half of each SetSpec. Each one calls the kit constructor, applies the kit's own variant
// setters, and relights the result. This module imports the kits (which touch canvas / three at construction), so it
// is only loaded where something is actually drawn (the Scene), never by the planner, validator, timeline or hit map.
import * as THREE from "three";
import { Street } from "../kits/streets/street";
import { Suburb71 } from "../kits/streets/mcdkit";
import { LFront } from "../kits/lawson/lawsonkit";
import { Counter } from "../kits/lawson/counter";
import { Ohio } from "../kits/lawson/ohio";
import { Storefront, T as konbiniText } from "../kits/seven/konbini";
import { FFront } from "../kits/familymart/fmkit";
import { Roadside, PaperDesk, Registry } from "../kits/uniqlo/uniqkit";
import { goldenRoadside, nightDesk, beamRegistry, hkNight, StoreInside } from "../kits/uniqlo/uniqkit2";
import { Alley78 } from "../kits/donki/donkiout";
import { DonkiStore, Shop78 } from "../kits/donki/donkikit";
import { Aisle } from "../kits/daiso/aisle";
import { Office } from "../kits/offices/office";
import { GlicoOffice } from "../kits/offices/glico";
import { WardOffice } from "../kits/offices/ward";
import { Home } from "../kits/offices/home";
import { Living, News } from "../kits/offices/rooms";
import { Office as AgencyOffice } from "../kits/guinness/office";
import { Factory, Ward, HospFront, Corridor, OpRoom, Clinic, Meeting } from "../kits/hospital/pocsets";
import { Washitsu } from "../kits/kfc/washitsu";
import { Lot } from "../kits/kfc/lot";
import { KInside } from "../kits/kfc/inside";
import { Room } from "../kits/howto/room";
import { Suburb } from "../kits/howto/suburb";
import { Kitchen } from "../kits/howto/kitchen";
import { Cafe } from "../kits/howto/cafe";
import { Lab } from "../kits/howto/lab";
import { Apartment } from "../kits/howto/apartment";
import { Bedroom } from "../kits/howto/bedroom";
import { drawOff } from "../engine/pockyprops";
import { relightGeneric } from "./relight";
import type { LightId, SetInstance } from "./types";

type Buildable = { root: THREE.Group; sun?: THREE.DirectionalLight; update?: (t: number) => void };

const wrap = (x: Buildable): SetInstance => ({ root: x.root, ...(x.sun ? { sun: x.sun } : {}), ...(x.update ? { update: (t: number) => x.update!(t) } : {}), raw: x });

/** Kit set -> generic relight when no dedicated one exists. */
const generic = (x: Buildable, from: LightId, to: LightId): SetInstance => {
  relightGeneric(x.root, from, to, x.sun);
  return wrap(x);
};

// ---- helpers ported from Lawson.tsx: put a shop front on a street pavement ----
const hideWhere = (root: THREE.Object3D, test: (v: THREE.Vector3) => boolean) => {
  root.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.getWorldPosition(v); if (test(v)) o.visible = false; } });
};
const SHOP_X = 6.3;
/** side -1 = left pavement, +1 = right; clears the street's own shop front, awning and lamp there. */
const placeFront = (st: Street, root: THREE.Group, side: -1 | 1, z = -8, half = 4.4) => {
  hideWhere(st.root, (v) => side * v.x > 5.2 && side * v.x < 6.8 && v.y < 3.5 && v.z > z - half && v.z < z + half);
  hideWhere(st.root, (v) => side * v.x > 3.3 && side * v.x < 4.7 && v.z > z - 1.5 && v.z < z + 1.5);
  root.rotation.y = (-side * Math.PI) / 2;
  root.position.set(side * SHOP_X, 0, z);
  st.root.add(root);
};
/** a plain sign card for the street's side boards (the kit leaves them blank) */
const signCard = (jp: string, en: string, bg: string) => (g: CanvasRenderingContext2D, W: number, H: number) => {
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  konbiniText(g, jp, W / 2, H * 0.45, H * 0.3, "#ffffff", "Hiragino Sans, sans-serif");
  konbiniText(g, en, W / 2, H * 0.78, H * 0.14, "#ffe6a0");
};
const dressStreet = (st: Street) => {
  st.big?.set("off", (g, W, H) => drawOff(g, W, H));
  st.side.forEach((pn, i) => pn.set(`s${i}`, signCard(["からあげ", "コーヒー"][i % 2]!, ["FRIED CHICKEN", "COFFEE"][i % 2]!, ["#14407e", "#8a2a5a"][i % 2]!)));
};

export interface SetBuilder {
  native: LightId;
  make(light: LightId): SetInstance;
}

const b = (native: LightId, make: (light: LightId) => SetInstance): SetBuilder => ({ native, make });

export const SET_BUILDERS: Record<string, SetBuilder> = {
  // ---------- konbini and shops ----------
  konbini_street_night: b("night", (l) => {
    const st = new Street("tokyo");
    placeFront(st, new LFront("now").root, -1);
    placeFront(st, new Storefront("jpnow").root, 1);
    dressStreet(st);
    return generic(st, "night", l);
  }),
  konbini_street_1975: b("day", (l) => {
    const st = new Street("ginza");
    placeFront(st, new LFront("jp75").root, -1);
    dressStreet(st);
    return generic(st, "day", l);
  }),
  familymart_street_night: b("night", (l) => {
    const st = new Street("tokyo");
    placeFront(st, new FFront("now").root, -1);
    placeFront(st, new Storefront("jpnow").root, 1);
    dressStreet(st);
    return generic(st, "night", l);
  }),
  corner_store_inside: b("day", (l) => generic(new Counter(), "day", l)),
  ohio_corner_store: b("day", (l) => generic(new Ohio("corner"), "day", l)),
  dairy_plant_ohio: b("day", (l) => generic(new Ohio("plant"), "day", l)),
  discount_aisle: b("day", (l) => generic(new Aisle(), "day", l)),
  packed_aisle_night: b("night", (l) => generic(new DonkiStore(), "night", l)),
  shop_1978: b("day", (l) => {
    const s = new Shop78();
    s.setNight(l === "night" || l === "dusk");
    return l === "golden" ? generic(s, "day", "golden") : wrap(s);
  }),
  // ---------- showa and other streets ----------
  street_ginza_day: b("day", (l) => generic(new Street("ginza"), "day", l)),
  street_ginza_night: b("night", (l) => generic(new Street("ginzaN"), "night", l)),
  street_tokyo_night: b("night", (l) => { const st = new Street("tokyo"); dressStreet(st); return generic(st, "night", l); }),
  street_hk_night: b("night", (l) => {
    const st = new Street("hk");
    const inst = wrap(st);
    const tram = hkNight(st.root);
    inst.update = (t: number) => { st.update(t); tram.position.set(-2.1, 0, 20 - ((t * 1.4) % 90)); };
    relightGeneric(st.root, "night", l, st.sun);
    return inst;
  }),
  street_seoul_day: b("day", (l) => generic(new Street("seoul"), "day", l)),
  alley_1978: b("day", (l) => {
    const a = new Alley78();
    a.setNight(l === "night" || l === "dusk");
    return l === "golden" ? generic(a, "day", "golden") : wrap(a);
  }),
  suburb_1971: b("golden", (l) => generic(new Suburb71(), "golden", l)),
  suburb_street_day: b("day", (l) => {
    const s = new Suburb();
    s.setMode(l === "golden" ? "golden" : "day");
    return l === "dusk" || l === "night" ? generic(s, "day", l) : wrap(s);
  }),
  roadside_1984: b("day", (l) => {
    const r = new Roadside();
    if (l === "golden") { goldenRoadside(r); return wrap(r); }
    return generic(r, "day", l);
  }),
  fried_chicken_lot_xmas: b("night", (l) => generic(new Lot(), "night", l)),
  // ---------- offices and desks ----------
  office_bright: b("day", (l) => generic(new Office(), "day", l)),
  office_marketing_1999: b("day", (l) => generic(new GlicoOffice(), "day", l)),
  ward_office_counter: b("day", (l) => generic(new WardOffice(), "day", l)),
  agency_office_1954: b("day", (l) => generic(new AgencyOffice(), "day", l)),
  paper_desk: b("day", (l) => {
    const d = new PaperDesk("84");
    if (l === "night") { nightDesk(d); return wrap(d); }
    return generic(d, "day", l);
  }),
  registry_counter: b("day", (l) => {
    const r = new Registry();
    if (l === "golden" || l === "dusk") { beamRegistry(r); return wrap(r); }
    return generic(r, "day", l);
  }),
  flagship_inside: b("day", (l) => generic(new StoreInside(), "day", l)),
  // ---------- hospital ----------
  hospital_ward: b("day", (l) => generic(new Ward(), "day", l)),
  hospital_front: b("day", (l) => generic(new HospFront(), "day", l)),
  hospital_corridor: b("day", (l) => generic(new Corridor(), "day", l)),
  operating_room: b("day", (l) => generic(new OpRoom(), "day", l)),
  clinic: b("day", (l) => generic(new Clinic(), "day", l)),
  meeting_room_1979: b("day", (l) => generic(new Meeting(), "day", l)),
  factory_hall: b("day", (l) => generic(new Factory(), "day", l)),
  // ---------- homes ----------
  living_room_kotatsu_xmas: b("night", (l) => generic(new Washitsu(), "night", l)),
  living_room_kotatsu_1970: b("night", (l) => { const w = new Washitsu(); w.setEra("70"); return generic(w, "night", l); }),
  fried_chicken_shop: b("day", (l) => generic(new KInside(), "day", l)),
  apartment_kitchen_evening: b("dusk", (l) => generic(new Home(), "dusk", l)),
  living_room_modern_night: b("night", (l) => generic(new Living(), "night", l)),
  newsroom: b("day", (l) => generic(new News(), "day", l)),
  bedroom_pastel: b("day", (l) => generic(new Room(), "day", l)),
  bedroom_morning: b("day", (l) => generic(new Bedroom(), "day", l)),
  kitchen_pastel: b("day", (l) => generic(new Kitchen(), "day", l)),
  cafe_pastel: b("day", (l) => generic(new Cafe(), "day", l)),
  lab_classroom: b("day", (l) => generic(new Lab(), "day", l)),
  apartment_game_table: b("day", (l) => generic(new Apartment(), "day", l)),
};
