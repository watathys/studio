import { describe, expect, it } from "vitest";
import { ShotListSchema, StyleCatalogSchema, hookPart, HOOK_LETTERS, type StyleCatalog } from "@lore/shared";
import { defineStylePack } from "../define";
import { sampleShotLists, structuralProblems } from "../samples";
import { buildTimeline } from "@lore/shared";
import { definition } from "./fixtures";

const used = (lists: ReturnType<typeof sampleShotLists>) => {
  const u = { sets: new Set<string>(), characters: new Set<string>(), props: new Set<string>(), crowds: new Set<string>() };
  for (const { shotList } of lists)
    for (const s of shotList.shots) {
      u.sets.add(s.set);
      if (s.crowd) u.crowds.add(s.crowd);
      for (const p of s.props ?? []) u.props.add(p.id);
      for (const c of s.cast) {
        u.characters.add(c.char);
        if (c.holds) u.props.add(c.holds);
      }
    }
  return u;
};

const samplesFor = (def = definition()) => {
  const pack = defineStylePack(def);
  return { pack, lists: sampleShotLists({ catalog: pack.catalog, heldProps: pack.heldProps, worldProps: pack.worldProps }) };
};

describe("sampleShotLists", () => {
  it("makes three ShotLists that pass the schema and the structural rules against the catalog", () => {
    const { pack, lists } = samplesFor();
    expect(lists.map((l) => l.id)).toEqual(["story", "how-to", "crowd-and-props"]);
    for (const { id, shotList } of lists) {
      expect(ShotListSchema.safeParse(shotList).success, id).toBe(true);
      expect(structuralProblems(shotList, pack.catalog), id).toEqual([]);
    }
  });

  it("works with the smallest valid catalog and with a big one", () => {
    for (const n of [{ sets: 2, characters: 1, props: 0, crowds: 0 }, { sets: 3, characters: 2, props: 1, crowds: 1 }, { sets: 14, characters: 9, props: 12, crowds: 4 }]) {
      const { pack, lists } = samplesFor(definition(n));
      for (const { id, shotList } of lists) expect(structuralProblems(shotList, pack.catalog), `${id} ${JSON.stringify(n)}`).toEqual([]);
    }
  });

  it("uses every set, character, prop and crowd of a normal-sized catalog, so a broken component cannot hide", () => {
    for (const n of [{ sets: 2, characters: 2, props: 3, crowds: 1 }, { sets: 6, characters: 4, props: 6, crowds: 2 }, { sets: 10, characters: 8, props: 8, crowds: 3 }]) {
      const { pack, lists } = samplesFor(definition(n));
      const u = used(lists);
      expect([...u.sets].sort(), JSON.stringify(n)).toEqual(pack.catalog.sets.map((s) => s.id).sort());
      expect([...u.characters].sort(), JSON.stringify(n)).toEqual(pack.catalog.characters.map((s) => s.id).sort());
      expect([...u.crowds].sort(), JSON.stringify(n)).toEqual(pack.catalog.crowds.map((s) => s.id).sort());
      expect([...u.props].sort(), JSON.stringify(n)).toEqual(pack.catalog.props.map((s) => s.id).sort());
    }
  });

  it("only makes a character hold a held prop, and stands world props on the ground", () => {
    const { pack, lists } = samplesFor();
    for (const { shotList } of lists)
      for (const s of shotList.shots) {
        for (const c of s.cast) if (c.holds) expect(pack.heldProps).toContain(c.holds);
        for (const p of s.props ?? []) expect(pack.worldProps).toContain(p.id);
      }
  });

  it("lines up with the timeline: five hooks of 3 s and a body offset by each", () => {
    const { lists } = samplesFor();
    for (const { shotList } of lists)
      for (const h of HOOK_LETTERS) {
        const tl = buildTimeline(shotList, h);
        const hook = tl.shots.filter((s) => s.shot.part === hookPart(h));
        expect(hook.at(-1)!.b).toBe(90);
        expect(tl.shots.find((s) => s.shot.part === "body")!.a).toBe(90);
      }
  });

  it("starts speaking on frame 0 of every part, so captions use the voice's first word immediately", () => {
    const { lists } = samplesFor();
    for (const { shotList } of lists) {
      for (const part of ["body", ...HOOK_LETTERS.map(hookPart)] as const) {
        const first = shotList.captions.filter((c) => (c.part ?? "body") === part).sort((a, b) => a.s - b.s)[0]!;
        expect(first.s).toBe(0);
      }
    }
  });

  it("explains itself when the catalog is too small", () => {
    const empty: StyleCatalog = StyleCatalogSchema.parse({ sets: [], lights: [], characters: [], poses: [], faces: [], props: [], crowds: [], cameraMoves: [] });
    expect(() => sampleShotLists({ catalog: empty })).toThrow(/at least a set/);
  });
});
