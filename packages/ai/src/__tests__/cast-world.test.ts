import type { LibraryDrawing, LibraryEntry, NewDrawing, World } from "@lore/shared";
import { splitWorld } from "@lore/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DrawingLibrary } from "../planner/cast-world";
import { assembleShotList } from "../planner/assemble";
import { planShotList } from "../planner/plan-shot-list";
import { runPlanJob, type PlanStore } from "../planner/run-plan-job";
import { fakeClient } from "./fake-client";
import { planProject } from "./planner-fixtures";

const { project, list } = planProject({ styleSlug: "mid-century" });
const LIKE = project.pack.catalog.characters[0]!.id;
const shelf = { k: "box" as const, x: 0, y: 600, w: 100, h: 60, c: "wood" as const, n: 20, dx: 50 };
const place = (id: string): World["places"][number] => ({ id, description: `The ${id}.`, outdoor: false, people: "stand", wall: "wall", floor: "floor", back: [shelf, shelf, shelf], mid: [], front: [] });
const person = (id: string, like = LIKE): World["people"][number] => ({ id, description: `A ${id}.`, like, outfit: "lab_coat", color: "accent" });
const OLD = splitWorld({ places: [place("dentist_room")], people: [person("dentist", "somebody_from_another_style")], objects: [] });

function library(drawings = OLD) {
  const stored: LibraryDrawing[] = drawings.map((drawing, i) => ({ id: `row-${i}`, drawing }));
  const kept: { used: string[]; fresh: NewDrawing[] }[] = [];
  const lib: DrawingLibrary = {
    find: async () => stored.map(({ id, drawing }): LibraryEntry => ({ id, kind: drawing.kind, description: drawing.item.description, own: false })),
    load: async (ids) => stored.filter((d) => ids.includes(d.id)),
    keep: async (used, fresh) => void kept.push({ used, fresh }),
  };
  return { lib, kept };
}
const casting = (over: object = {}) => ({ pace: "calm", pace_reason: "It is about sleep.", camera: "Slow push-ins on faces.", reuse: [{ id: "d1" }, { id: "d2", like: LIKE }], missing: ["person: a caveman"], ...over });
/** The first body shots play in these places, with this person in the first. */
const playedIn = (sets: string[], char?: string) => {
  const body = list.shots.filter((s) => s.part === "body").slice(1, 1 + sets.length).map((s) => s.id);
  return list.shots.map((s) => { const i = body.indexOf(s.id); return i < 0 ? s : { ...s, set: sets[i]!, ...(char && i === 0 ? { cast: s.cast.map((c, k) => (k ? c : { ...c, char })) } : {}) }; });
};
const NO_PACE = { pace: "lively" };
afterEach(() => vi.restoreAllMocks());

describe("casting a video", () => {
  it("reuses the dentist of another client and only draws the caveman", async () => {
    const { lib, kept } = library();
    const { client, calls, castings } = fakeClient([{ input: { places: [], objects: [], people: [person("caveman")] } }, { input: { shots: playedIn(["dentist_room"], "caveman") } }], casting(NO_PACE));
    const plan = await planShotList(project, { client, library: lib });

    expect(JSON.stringify(castings[0]!.messages)).toContain("d2: A dentist.");
    const asked = JSON.stringify(calls[0]!.messages);
    expect(asked).toContain("person: a caveman");
    expect(asked).toMatch(/Already drawn.*dentist_room/);
    expect(plan.list.world!.places.map((p) => p.id)).toEqual(["dentist_room"]);
    expect(plan.list.world!.people.map((p) => [p.id, p.like])).toEqual([["dentist", LIKE], ["caveman", LIKE]]);
    expect(plan.note).toMatch(/Reused 1 place, 1 person from the library: dentist room, dentist\. New people: caveman\./);
    expect(kept).toEqual([{ used: ["row-0"], fresh: [{ drawing: { kind: "person", item: person("caveman") }, private: false }] }]); // the dentist was not in any shot
  });

  it("draws nothing when the library has it all", async () => {
    const { client, calls } = fakeClient([{ input: { shots: playedIn(["dentist_room"]) } }], casting({ ...NO_PACE, missing: [] }));
    const plan = await planShotList(project, { client, library: library().lib });
    expect(calls).toHaveLength(1);
    expect(plan.list.world!.places[0]!.id).toBe("dentist_room");
  });

  it("keeps a client's own look to that client", async () => {
    const { lib, kept } = library([]);
    const { client } = fakeClient([{ input: { places: [place("our_shop"), place("bus_stop")], objects: [], people: [], private_ids: ["our_shop"] } }, { input: { shots: playedIn(["our_shop", "bus_stop"]) } }], casting({ ...NO_PACE, reuse: [] }));
    await planShotList(project, { client, library: lib });
    expect(kept[0]!.fresh.map((f) => [f.drawing.item.id, f.private])).toEqual([["our_shop", true], ["bus_stop", false]]);
  });

  it("draws a reused thing new when it can no longer be loaded", async () => {
    const { lib } = library();
    const { client, calls } = fakeClient([{ input: { places: [place("dentist_room")], objects: [], people: [] } }, { input: { shots: playedIn(["dentist_room"]) } }], casting(NO_PACE));
    await planShotList(project, { client, library: { ...lib, load: async () => [] } });
    expect(JSON.stringify(calls[0]!.messages)).toContain("place: The dentist_room.");
  });

  it("gives the topic's pace to the planner, and to the shot list in every style", async () => {
    const slow = { ...project, styleSlug: "lantern-pro" };
    const { client, calls, castings } = fakeClient(Array(3).fill({ input: { shots: list.shots } }), casting({ reuse: [], missing: [], pace: "steady" }));
    await planShotList(slow, { client }).catch(() => undefined); // the fixture may be too quick for it; what was asked is what counts here
    expect(castings).toHaveLength(1);
    const system = JSON.stringify(calls[0]!.system);
    expect(system).toContain("The pace of this video");
    expect(system).toContain("Slow push-ins on faces.");
    expect(assembleShotList(list.shots, { ...slow, pace: "steady" }).pace).toBe("steady");
    expect(assembleShotList(list.shots, slow).pace).toBeUndefined();
  });

  it("goes on without a library that does not answer, and with one that cannot save", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const down = async (): Promise<never> => { throw new Error("no table"); };
    const { client } = fakeClient([{ input: { places: [place("bus_stop")], objects: [], people: [] } }, { input: { shots: playedIn(["bus_stop"]) } }], casting({ ...NO_PACE, reuse: [] }));
    const plan = await planShotList(project, { client, library: { find: down, load: down, keep: down } });
    expect(plan.list.world!.places[0]!.id).toBe("bus_stop");
  });

  it("plans even when the store cannot open the library", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const done: unknown[] = [];
    const store: PlanStore = {
      claimJob: async () => ({ projectId: "p", voiceRunId: "v" }), hasNewerPlanJob: async () => false, loadProject: async () => project, saveVersion: async () => 1, annotate: async () => undefined, renderStills: async () => null,
      library: async () => { throw new Error("no table"); }, finishJob: async (_, o) => void done.push(o.status),
    };
    const { client } = fakeClient([{ input: { places: [place("bus_stop")], objects: [], people: [] } }, { input: { shots: playedIn(["bus_stop"]) } }]);
    expect((await runPlanJob("j", { store, client })).status).toBe("done");
    expect(done).toEqual(["succeeded"]);
  });
});
