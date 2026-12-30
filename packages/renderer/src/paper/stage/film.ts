// Draws a paper plan: the place we are in (and the one we are leaving) is built once, then posed for every moment the
// shutter is open. Everything is a pure function of the time, so any frame can be drawn on its own.
import * as THREE from "three";
import { actAt, extraAt } from "../../flat/act";
import { CAST_BY_ID, EXTRAS } from "../cast";
import { castSpot, paperShotIndexAt, type PaperCast, type PaperExtra, type PaperPlaced, type PaperPlan, type PaperShot, type Station, STEP } from "../plan";
import { SEASONS } from "../seasons";
import { Air, type Roof } from "./air";
import { Birds } from "./birds";
import { flag } from "./buildings";
import { cardMaterial, groundMaterial, Weather } from "./card";
import { Deer } from "./deer";
import { Lens } from "./lens";
import { Meadow, BACK, reach } from "./meadow";
import { Person } from "./person";
import { folding, grows, meshOf, rising, turns, type Clock, type Piece } from "./rise";
import { buildRoom, fenceAlong, housePiece, roundTree, Shed, towerPiece, wilds, type Room } from "./rooms";
import { placedKit } from "./things";
import { BED, SEATED } from "../../made/stage";
import { dressIn } from "../../made/palette";
import type { Solid } from "../../made/solid";
import { asleepShut } from "../../flat/posture";
import { PAPERS } from "../world";
import { Kit } from "./kit";
import { build } from "./made";

/** Seconds a season takes to spread over the ground. */
const SPREAD = 1.5;
/** Seconds until every plant of a meadow is up (see GROW in plants.ts). */
const GROWN = 1.05;
const FAR = 99; // "long ago", for what stood there before the film began

const cardOf = (solids: readonly Solid[]): Kit => { const k = new Kit(); build(k, solids); return k; };
const inHand = (solids: readonly Solid[]): Kit => { const k = new Kit(); k.at([0, 0.03, 0.05], () => build(k, solids), [-0.15, 0.1, 0]); return k; };

interface Thing { piece: Piece; deer?: { d: Deer; seed: number }[] }
/** The open land to one side of a place. The right one makes room when the next place rises there. */
interface Wild { side: -1 | 1; meadow: Meadow; pieces: Piece[] }
interface Built { station: Station; meadow: Meadow; wild: Wild[]; room: Room; group: THREE.Group; people: Map<string, Person>; things: Map<string, Thing>; used: number }

const clock = (t: number, up: number, down: number | null): Clock => ({ up: t - up, down: down === null ? -1 : t - down });

/** How many places stay built. */
const KEEP = 5;
/** The places to the left of this shot's that the lens can see when it looks at `x`, the nearest first: the last shot
 *  in each, and when the place to the right of it began to rise. */
export function placesLeft(shot: PaperShot, x: number): { shot: PaperShot; next: number }[] {
  const out: { shot: PaperShot; next: number }[] = [];
  for (let [s, right] = [shot.before, shot]; s; s = s.before) {
    if (s.station.index === right.station.index) continue;
    if (s.station.x + STEP / 2 < x - reach(BACK)) break;
    out.push({ shot: s, next: right.built });
    right = s;
  }
  return out;
}
const roofOf = (st: Station): Roof[] => { const f = st.place.floor; return f ? [[st.x - f[0], st.x + f[0], st.z + f[1], st.z + f[2]]] : []; };

export class PaperFilm {
  private scene = new THREE.Scene();
  private weather = new Weather();
  private card = cardMaterial(this.weather);
  private shed = new Shed(this.card, this.weather);
  private ground: THREE.Mesh;
  private air = new Air();
  private birds = new Birds(this.card);
  private lens: Lens;
  private built = new Map<string, Built>();
  private tick = 0;

  constructor(canvas: HTMLCanvasElement, private plan: PaperPlan, size: { w: number; h: number }) {
    this.lens = new Lens(canvas, size.w, size.h, this.scene);
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), groundMaterial(this.weather));
    this.ground.receiveShadow = true;
    this.scene.add(this.ground, this.air.group, this.birds.group);
  }

  /** How many pictures make a frame. */
  samples(final: boolean): number { return !final ? 6 : this.lens.soft ? 12 : 28; }

  frame(f: number, n: number): void {
    const { plan } = this;
    const shot = plan.shots[paperShotIndexAt(plan, f)];
    if (!shot) return;
    this.tick++;
    this.lens.expose(n, (df) => this.pose(shot, (f + df) / plan.fps));
  }

  private get(st: Station, part: string): Built {
    const key = `${part}/${st.index}`;
    let b = this.built.get(key);
    if (!b) {
      const group = new THREE.Group();
      const [meadow, room] = [new Meadow(st, this.weather, this.card), buildRoom(this.shed, st)];
      const stands = new THREE.Group();
      stands.position.set(st.x, 0, st.z);
      for (const p of room.pieces) stands.add(p.group);
      if (room.board) stands.add(room.board.piece.group);
      for (const x of room.beasts) stands.add(x.group);
      // to the left of every place but the first there is the place before it
      const wild = (st.index ? [1] as const : [-1, 1] as const).map((side): Wild => ({ side, meadow: new Meadow(st, this.weather, this.card, side), pieces: wilds(this.shed, st, side) }));
      for (const w of wild) { group.add(w.meadow.group); for (const p of w.pieces) stands.add(p.group); }
      group.add(meadow.group, stands);
      group.userData.stands = stands;
      this.scene.add(group);
      b = { station: st, meadow, wild, room, group, people: new Map(), things: new Map(), used: this.tick };
      this.built.set(key, b);
    }
    b.used = this.tick;
    return b;
  }

  private pose(shot: PaperShot, t: number): ReturnType<Parameters<Lens["expose"]>[1]> {
    const view = shot.cam(t);
    const spread = Math.min(1, Math.max(0, (t - shot.a) / SPREAD));
    this.weather.set(shot.was, shot.light, spread, [view.look[0], view.look[2]], t);
    const here = this.get(shot.station, shot.placed.shot.part);
    // the places before this one stay for as long as the lens can see them: they are the land to the left
    const left = placesLeft(shot, view.look[0]).map((x) => ({ ...x, b: this.get(x.shot.station, shot.placed.shot.part) }));
    for (const b of this.built.values()) b.group.visible = b === here || left.some((x) => x.b === b);
    for (const x of left) this.dress(x.b, x.shot, t, shot, x.next);
    this.dress(here, shot, t, shot, null);
    const st = shot.station;
    const lamp = st.place.lamp;
    this.lens.lamp(lamp ? [st.x + lamp[0], lamp[1], st.z + lamp[2]] : [st.x, 2, st.z], lamp ? this.weather.u.uLamp.value * Math.min(1, rising(t - shot.built - 0.5)) : 0);
    this.ground.position.set(view.look[0], 0, view.look[2]);
    const [a, b] = [SEASONS[shot.was], SEASONS[shot.light]];
    const k = spread * spread * (3 - 2 * spread);
    this.air.pose(t, view, a.snow > 0.5 || b.snow > 0.5 ? a.snow + (b.snow - a.snow) * k : 0, a.litter + (b.litter - a.litter) * k, [shot.station, ...left.map((x) => x.shot.station)].flatMap(roofOf));
    this.birds.pose(shot, t);
    if (this.built.size > KEEP + 1) this.tidy();
    return { view, grade: { a, b, k } };
  }

  /** Put everything of a place where it is at `t`. `on` is the shot on screen, which may already be the next one;
   *  `next` is when the place to the right of this one began to rise. */
  private dress(b: Built, s: PaperShot, t: number, on: PaperShot, next: number | null): void {
    const { weather } = this;
    const amounts = [weather.u.uAmtA.value, weather.u.uAmtB.value];
    b.meadow.show(amounts);
    b.meadow.age(Math.min(FAR, t - s.built));
    const [was, is] = [SEASONS[on.was].leaves, SEASONS[on.light].leaves];
    for (const w of b.wild) {
      const gone = w.side > 0 ? next : null;
      w.meadow.show(amounts);
      w.meadow.age(gone === null ? Math.min(FAR, t - s.built) : Math.min(t - s.built, GROWN - (t - gone)));
    }
    const pieces = [...b.room.pieces.map((p) => ({ p, down: null as number | null })), ...b.wild.flatMap((w) => w.pieces.map((p) => ({ p, down: w.side > 0 && next !== null ? next + p.delay * 0.5 : null })))];
    for (const { p, down } of pieces) {
      p.pose(clock(t, s.built + p.delay * 0.8, down));
      if (p.crown) {
        const k = weather.at(b.station.x + p.group.position.x, b.station.z + p.group.position.z);
        const g = was + (is - was) * k;
        p.crown.mesh.visible = g > 0.02;
        p.crown.mesh.scale.setScalar(Math.max(0.001, g)); p.crown.mesh.position.y = p.crown.y * (1 - g);
      }
    }
    if (b.room.board) {
      b.room.board.piece.pose(clock(t, s.built + b.room.board.piece.delay * 0.8, null));
      const old = s.before && !s.arrives ? s.before.sign : s.sign;
      b.room.board.board.show(old, s.sign, t - s.a);
    }
    for (const x of b.room.beasts) {
      // where a house or a tower goes up, the deer is gone
      const taken = Math.max(0, ...s.props.map((p) => (p.def.size[0] > 1.6 && p.id !== "herd" && p.id !== "fence" && Math.hypot(p.x - x.x, p.z - x.z) < p.def.size[0] / 2 + 0.8 ? rising(t - p.up) * (1 - folding(p.down === null ? -1 : t - p.down)) : 0)));
      const u = rising(t - s.built - 0.5) * (1 - Math.min(1, taken));
      x.group.visible = u > 0.004;
      x.group.rotation.y = (x.turn > 0 ? 0 : Math.PI) + 0.12 * Math.sin(x.seed) + (1 - u) * 4;
      x.group.scale.set(1.05, Math.max(0.001, 1.05 * Math.min(1.05, u)), 1.05);
      x.deer.act(t, x.seed);
    }
    this.people(b, s, t);
    this.things(b, s, t);
  }

  private people(b: Built, s: PaperShot, t: number): void {
    const stands = b.group.userData.stands as THREE.Group;
    const shown = new Set<string>();
    const get = (key: string, make: () => Person): Person => { let p = b.people.get(key); if (!p) { b.people.set(key, (p = make())); stands.add(p.group); } shown.add(key); return p; };
    const put = (p: Person, x: number, z: number, c: Clock): void => {
      const g = rising(c.up) * (1 - folding(c.down));
      p.group.visible = g > 0.004;
      p.group.position.set(x, 0.03 * g, z);
      p.group.scale.y *= Math.max(0.001, g);
      p.group.rotation.y += (1 - Math.min(1, g)) * 2.6;
    };
    s.cast.forEach((c: PaperCast) => {
      const own = CAST_BY_ID[c.wears?.like ?? c.char].spec;
      const p = get(`${c.char}/${c.slot}/${c.part.holds ?? ""}`, () => new Person(c.lies ? { ...own, hat: undefined } : c.wears ? dressIn(PAPERS, own, c.wears) : own, this.card, this.weather, c.held?.made ? inHand(c.held.made.solids) : c.part.holds, c.part.seed));
      const began = c.down !== null && s.before ? s.before.a : s.a;
      const spot = castSpot(c, t - began);
      const act = actAt(c.part, t - began);
      p.pose(c.lies ? asleepShut(act, c.part.face) : act, { h: c.h, walk: spot.walking, t });
      put(p, spot.x, spot.z, clock(t, c.up, c.down));
      if (c.sits) p.group.position.y -= SEATED;
      if (c.lies) { p.tuck(); // on the side, face to us, the head on the pillow
        p.group.rotation.set(-1, 0, Math.PI / 2 - 0.08);
        p.group.position.set(BED.x + BED.long / 2 - 0.22, BED.high + 0.2, BED.z - 0.04);
      }
    });
    s.extras.forEach((e: PaperExtra, i) => {
      const p = get(`extra/${i}/${e.who}`, () => new Person(EXTRAS[e.who], this.card, this.weather, undefined, e.seed));
      p.pose(extraAt({ who: e.who, h: 560, facing: e.facing, seed: e.seed }, t * 0.5), { h: e.h, walk: 0, t });
      put(p, e.x, e.z, clock(t, e.up, e.down));
    });
    for (const [key, p] of b.people) if (!shown.has(key)) p.group.visible = false;
  }

  private things(b: Built, s: PaperShot, t: number): void {
    const stands = b.group.userData.stands as THREE.Group;
    const shown = new Set<string>();
    for (const q of s.props) {
      let thing = b.things.get(q.id);
      if (!thing) { b.things.set(q.id, (thing = this.make(q))); stands.add(thing.piece.group); }
      shown.add(q.id);
      thing.piece.group.visible = true;
      thing.piece.pose(clock(t, q.up, q.down));
      thing.deer?.forEach(({ d, seed }) => d.act(t, seed));
      if (thing.piece.crown) {
        const g = THREE.MathUtils.lerp(SEASONS[s.was].leaves, SEASONS[s.light].leaves, this.weather.at(b.station.x + q.x, b.station.z + q.z));
        thing.piece.crown.mesh.visible = g > 0.02; thing.piece.crown.mesh.scale.setScalar(Math.max(0.001, g)); thing.piece.crown.mesh.position.y = thing.piece.crown.y * (1 - g);
      }
    }
    for (const [id, x] of b.things) if (!shown.has(id)) x.piece.group.visible = false;
  }

  private make(q: PaperPlaced): Thing {
    const spot = { x: q.x, z: q.z };
    switch (q.id) {
      case "cottage": return { piece: housePiece(this.shed, q.x, q.z, q.turn * 0.35, q.seed % 3) };
      case "watchtower": return { piece: towerPiece(this.shed, q.x, q.z, q.turn * 0.2) };
      case "fence": return { piece: fenceAlong(this.shed, Array.from({ length: 9 }, (_, i): [number, number] => [-4 + i, q.z + 0.06 * Math.sin(i * 1.3)])) };
      case "flag": return { piece: grows([meshOf(flag("#c03a26"), this.card)], spot) };
      case "young_tree": return { piece: roundTree(this.shed, q.x, q.z, 2, q.seed) };
      case "deer": { const d = new Deer(this.card); return { piece: turns(d.group, { ...spot, turn: q.turn > 0 ? 0.15 : Math.PI - 0.15 }), deer: [{ d, seed: q.seed }] }; }
      case "herd": return this.herd(q);
      default: return { piece: grows([meshOf(q.def.made ? cardOf(q.def.made.solids) : placedKit(q.id) ?? placedKit("crate")!, this.card)], { ...spot, turn: q.turn * 0.22 }) };
    }
  }
  private herd(q: PaperPlaced): Thing {
    const group = new THREE.Group();
    const all = Array.from({ length: 14 }, (_, i) => {
      const d = new Deer(this.card, { antlers: i % 4 === 1, fawn: i % 5 === 2 });
      const [row, col] = [i % 3, Math.floor(i / 3)];
      const p = turns(d.group, { x: -2.7 + col * 1.25 + row * 0.42, z: q.z - row * 1.15 + 0.3 * Math.sin(i * 2.4), turn: i % 3 === 1 ? Math.PI + 0.2 : -0.15, delay: i * 0.07, scale: i % 5 === 2 ? 0.72 : 1 });
      group.add(p.group);
      return { p, d, seed: q.seed + i * 3 };
    });
    return { piece: { group, delay: 0, pose: (c) => all.forEach(({ p }) => p.pose({ up: c.up - p.delay, down: c.down - p.delay })) }, deer: all };
  }

  /** Forget the places we left longest ago. */
  private tidy(): void {
    const old = [...this.built.entries()].filter(([, b]) => b.used < this.tick).sort((a, b) => a[1].used - b[1].used);
    for (const [key, b] of old.slice(0, this.built.size - KEEP)) { this.drop(b); this.built.delete(key); }
  }
  private drop(b: Built): void {
    this.scene.remove(b.group);
    b.meadow.dispose(); b.wild.forEach((w) => w.meadow.dispose()); b.room.board?.board.dispose();
    b.people.forEach((p) => p.dispose()); b.things.forEach((x) => x.deer?.forEach(({ d }) => d.dispose())); b.room.beasts.forEach((x) => x.deer.dispose());
  }
  dispose(): void { this.built.forEach((b) => this.drop(b)); this.air.dispose(); this.birds.dispose(); this.shed.dispose(); this.ground.geometry.dispose(); this.lens.dispose(); }
}
