import { PACK } from "@lore/shared/fixtures";
import type { World } from "@lore/shared";
import { describe, expect, it, vi } from "vitest";
import { applyCritique } from "../planner/critique";
import { planShotList } from "../planner/plan-shot-list";
import { applyRevision } from "../revise/revise-shot-list";
import { fakeClient } from "./fake-client";
import { planProject } from "./planner-fixtures";

const shelf = { k: "box" as const, x: 0, y: 600, w: 100, h: 60, c: "wood" as const, n: 20, dx: 50 };
const WORLD: World = {
  objects: [], people: [],
  places: [{ id: "tire_works", description: "A tire factory.", outdoor: false, people: "stand", wall: "wall", floor: "floor", back: [shelf, shelf, shelf], mid: [], front: [] }],
};
const setup = () => planProject({ styleSlug: "mid-century" });
/** The second body shot, moved into the drawn place. */
const movedIn = <T extends { id: string; part: string; set: string }>(shots: T[], set: string): T[] => shots.map((s) => (s.id === bodyShot(shots).id ? { ...s, set } : s));
const bodyShot = <T extends { part: string }>(shots: readonly T[]): T => shots.filter((s) => s.part === "body")[1]!;

describe("designing the world of a video", () => {
  it("draws the script's own places before planning, and the plan uses and keeps them", async () => {
    const { project, list } = setup();
    const { client, calls } = fakeClient([{ input: WORLD }, { input: { shots: movedIn(list.shots, "tire_works") } }]);
    const plan = await planShotList(project, { client });
    expect(JSON.stringify(calls[0]!.messages)).toContain("Back word1 word2.");
    expect(JSON.stringify(calls[1]!.system)).toContain("tire_works");
    expect(plan.list.world?.places[0]!.id).toBe("tire_works");
    expect(bodyShot(plan.list.shots).set).toBe("tire_works");
    expect(plan.note).toContain("tire works");
  });

  it("does not ask a style that cannot draw new places", async () => {
    const { project, list } = planProject({ styleSlug: "lantern-pro" });
    const { client, calls } = fakeClient([{ input: { shots: list.shots } }]);
    expect((await planShotList(project, { client })).list.world).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  it("still makes the video when the drawings stay unusable, and says so", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { project, list } = setup();
    const { client } = fakeClient([{ input: {} }, { input: {} }, { input: {} }, { input: { shots: list.shots } }]);
    expect((await planShotList(project, { client })).note).toContain("Could not draw places");
  });

  it("lets the self-review draw a place again", () => {
    const { project, list } = setup();
    const redraw = { places: [{ ...WORLD.places[0]!, floor: "wood" as const }] };
    const out = applyCritique({ ...project, world: WORLD }, { ...list, world: WORLD }, { summary: "The factory was unclear.", weakest: [], redraw });
    expect(out.problems).toEqual([]);
    expect(out.list!.world!.places[0]!.floor).toBe("wood");
  });

  it("lets a note add a place the video does not have", () => {
    const { list } = setup();
    const note = { id: "n1", renderId: "r", shotId: bodyShot(list.shots).id, hook: "A" as const, kind: "shot" as const, text: "This should be in the factory", frame: 1, x: 0.5, y: 0.5, w: null, h: null, object: null };
    const project = { styleSlug: "mid-century", pack: { catalog: PACK.catalog, guideMd: "" }, list, version: 1, script: [], hooks: [] };
    const out = applyRevision(project, list, [note], { summary: "Moved it.", changes: [{ shot_id: note.shotId, note_ids: ["n1"], what: "It is night now.", patch: [{ op: "replace", path: "/set", value: "tire_works" }] }], skipped: [], redraw: { places: WORLD.places } });
    expect(out.problems).toEqual([]);
    expect(bodyShot(out.list!.shots).set).toBe("tire_works");
  });
});
