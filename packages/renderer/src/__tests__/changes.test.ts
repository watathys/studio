import { describe, expect, it } from "vitest";
import type { Resolution, ShotList } from "@lore/shared";
import { validShotList, withHookCount, withShot } from "@lore/shared/fixtures";
import { clipPlan } from "../clips";
import { diffClips } from "../changes";

const opts: { packVersion: string; resolution: Resolution } = { packVersion: "lantern-pro-2:style-1", resolution: "540x960" };
const keyOf = (list: ShotList, id: string) => clipPlan(list, "A", opts).find((c) => c.shotId === id)!.key;

describe("diffClips", () => {
  it("an identical list redraws nothing", () => {
    const list = validShotList();
    const d = diffClips(list, list, opts);
    expect(d.redrawn).toEqual([]);
    expect(d.reused.length).toBe(d.shots);
    // Hooks A-E and the body, each shot once: the body is drawn once for all five.
    expect(d.shots).toBe(new Set(list.shots.map((s) => s.id)).size);
  });

  it("counts only the hooks a video has", () => {
    const three = withHookCount(validShotList(), 3);
    const d = diffClips(three, three, opts);
    expect(d.redrawn).toEqual([]);
    expect(d.shots).toBe(new Set(three.shots.map((s) => s.id)).size);
    expect(d.shots).toBe(3 * 3 + 10);
  });

  it("redraws only the shot that was remade", () => {
    const list = validShotList();
    const d = diffClips(list, withShot(list, "b4", { set: "cafe" }), opts);
    expect(d.redrawn).toEqual(["b4"]);
    expect(d.reused.length).toBe(d.shots - 1);
  });

  it("a hook shot is redrawn only for its own hook", () => {
    const list = validShotList();
    const d = diffClips(list, withShot(list, "C2", { light: "lamp-warm" }), opts);
    expect(d.redrawn).toEqual(["C2"]);
  });

  it("a caption size or position change redraws every shot, and a list without one keeps its old keys", () => {
    const list = validShotList();
    const bigger: ShotList = { ...list, captionStyle: { size: 0.056 } };
    const d = diffClips(list, bigger, opts);
    expect(d.reused).toEqual([]);
    expect(d.redrawn.length).toBe(d.shots);
    // Not set = not in the key, so nothing cached before is lost by the new field.
    expect(keyOf({ ...list, captionStyle: undefined }, "b1")).toBe(keyOf(list, "b1"));
    expect(keyOf({ ...list, captionStyle: { y: 0.6 } }, "b1")).not.toBe(keyOf(list, "b1"));
  });

  it("a mix change (music, sound effects) redraws nothing: the sound is not in the clips", () => {
    const list = validShotList();
    const quieter: ShotList = { ...list, music: { ...list.music, gainDb: -20 }, sfx: list.sfx.map((s) => ({ ...s, gainDb: s.gainDb - 3 })) };
    expect(diffClips(list, quieter, opts).redrawn).toEqual([]);
  });
});
