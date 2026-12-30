// The drawing library: every place, object and person drawn for one video can be used again in the next. A world is taken
// apart into drawings that stand on their own (a place brings the objects it is built from), and put together again from
// drawings that never met. Pure data; the database lives in apps/web.
import type { StyleCatalog } from "./schemas/stylepack";
import { MAX_WORLD_OBJECTS, MAX_WORLD_PEOPLE, MAX_WORLD_PLACES, WorldObjectSchema, WorldPersonSchema, WorldPlaceSchema, type World, type WorldObject, type WorldPerson, type WorldPlace, type WorldShape } from "./schemas/world";
import { z } from "zod";

export const DrawingSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("place"), item: WorldPlaceSchema, /** what the place is built from */ objects: z.array(WorldObjectSchema) }),
  z.object({ kind: z.literal("object"), item: WorldObjectSchema }),
  z.object({ kind: z.literal("person"), item: WorldPersonSchema }),
]);
export type Drawing = z.infer<typeof DrawingSchema>;
export type DrawingKind = Drawing["kind"];

/** One line of the library, as whoever picks from it reads it. */
export interface LibraryEntry { id: string; kind: DrawingKind; description: string; /** made for this same company */ own: boolean }
export interface LibraryDrawing { id: string; drawing: Drawing }
export interface NewDrawing { drawing: Drawing; /** shows this company's own look: nobody else may get it */ private: boolean }

const layers = (p: WorldPlace): WorldShape[] => [...p.back, ...p.mid, ...p.front];
const usedBy = (p: WorldPlace): Set<string> => new Set(layers(p).flatMap((s) => (s.k === "use" ? [s.id] : [])));

/** Every drawing of a world, each complete in itself. */
export function splitWorld(world: World): Drawing[] {
  return [
    ...world.places.map((item): Drawing => { const uses = usedBy(item); return { kind: "place", item, objects: world.objects.filter((o) => uses.has(o.id)) }; }),
    ...world.objects.map((item): Drawing => ({ kind: "object", item })),
    ...world.people.map((item): Drawing => ({ kind: "person", item })),
  ];
}

/** The same drawing always gives the same text, whatever order its keys come back in. */
export function drawingKey(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(drawingKey).join(",")}]`;
  if (!value || typeof value !== "object") return JSON.stringify(value) ?? "null";
  return `{${Object.entries(value).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${JSON.stringify(k)}:${drawingKey(v)}`).join(",")}}`;
}

export interface JoinedWorld { world: World; /** what each library drawing is called in this world */ names: Record<string, string> }

/**
 * One world out of drawings from different videos. Names that clash, with each other or with the style, get a number.
 * What no longer fits in one world is left out, and has no name.
 */
export function joinDrawings(list: readonly LibraryDrawing[], catalog: StyleCatalog): JoinedWorld {
  const taken = new Set([...catalog.sets, ...catalog.props, ...catalog.characters].map((e) => e.id));
  const [places, people, objects, names] = [[] as WorldPlace[], [] as WorldPerson[], [] as { key: string; o: WorldObject }[], {} as Record<string, string>];
  const free = (id: string): string => {
    let name = id;
    for (let n = 2; taken.has(name); n++) name = `${id.slice(0, 36)}_${n}`;
    taken.add(name);
    return name;
  };
  const put = (o: WorldObject): string => {
    const key = drawingKey(o);
    const have = objects.find((x) => x.key === key);
    if (have) return have.o.id;
    const id = free(o.id);
    objects.push({ key, o: { ...o, id } });
    return id;
  };
  for (const { id, drawing: d } of list) {
    if (d.kind === "person") {
      if (people.length >= MAX_WORLD_PEOPLE) continue;
      people.push({ ...d.item, id: (names[id] = free(d.item.id)) });
      continue;
    }
    const brings = d.kind === "place" ? d.objects : [d.item];
    const fresh = brings.filter((o) => !objects.some((x) => x.key === drawingKey(o))).length;
    if (objects.length + fresh > MAX_WORLD_OBJECTS || (d.kind === "place" && places.length >= MAX_WORLD_PLACES)) continue;
    if (d.kind === "object") { names[id] = put(d.item); continue; }
    const ids = new Map(d.objects.map((o) => [o.id, put(o)]));
    const renamed = (shapes: readonly WorldShape[]): WorldShape[] => shapes.map((s) => (s.k === "use" ? { ...s, id: ids.get(s.id) ?? s.id } : s));
    places.push({ ...d.item, id: (names[id] = free(d.item.id)), back: renamed(d.item.back), mid: renamed(d.item.mid), front: renamed(d.item.front) });
  }
  return { world: { places, people, objects: objects.map((x) => x.o) }, names };
}

/** Whether a drawing names somebody: then it belongs to them, whatever the designer said. */
export function namesAnyone(drawing: Drawing, names: readonly string[]): boolean {
  const plain = (s: string): string => ` ${s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
  const said = plain([drawing.item, ...(drawing.kind === "place" ? drawing.objects : [])].map((i) => `${i.id} ${i.description}`).join(" "));
  return names.map(plain).some((n) => n.trim().length > 2 && said.includes(n));
}
