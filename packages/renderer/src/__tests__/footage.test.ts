import type { Footage, ShotList } from "@lore/shared";
import { describe, expect, it } from "vitest";
import { clipPlan } from "../clips";
import { sceneBehind } from "../footage/FootageLayer";
import { cardFor, clipTime, lookAt, pointerAt } from "../footage/motion";
import { konbiniStory } from "../samples";

const FOOTAGE: Footage = {
  clip: "11111111-1111-4111-8111-111111111111", path: "b/1.mp4", width: 1438, height: 900, seconds: 6, from: 0, rate: 1, enters: true, leaves: true,
  events: [{ at: "click", ms: 2000, box: [1300, 20, 100, 40] }],
};
const inside = (l: ReturnType<typeof lookAt>, aspect: number) => l.cx - (l.shown * aspect) / 2 >= -0.01 && l.cx + (l.shown * aspect) / 2 <= 1438.01 && l.cy - l.shown / 2 >= -0.01 && l.cy + l.shown / 2 <= 900.01;

describe("the camera on a clip", () => {
  it("goes close when something is pressed, and back to show what changed", () => {
    const [before, press, after] = [0, 2.5, 5.5].map((t) => lookAt(FOOTAGE, t, 1).shown) as [number, number, number];
    expect(press).toBeLessThan(before * 0.7);
    expect(after).toBeCloseTo(before);
  });
  it("never shows past the edge of the page, and never jumps", () => {
    const looks = Array.from({ length: 180 }, (_, i) => lookAt(FOOTAGE, i / 30, 1.1));
    expect(looks.every((l) => inside(l, 1.1))).toBe(true);
    expect(Math.max(...looks.slice(1).map((l, i) => Math.abs(l.shown - looks[i]!.shown)))).toBeLessThan(70);
  });
});

describe("the pointer", () => {
  it("is on the button when it is pressed", () => {
    expect(pointerAt(FOOTAGE, 2.75)).toMatchObject({ x: 1350, y: 40 });
    expect(pointerAt(FOOTAGE, 2.75)!.press).not.toBeNull();
    expect(pointerAt(FOOTAGE, 1)!.press).toBeNull();
  });
  it("is not there when nothing is pressed", () => {
    expect(pointerAt({ ...FOOTAGE, events: [{ at: "scroll", ms: 100, box: [0, 0, 10, 10] }] }, 1)).toBeNull();
  });
});

it("holds the last picture when the clip is over", () => {
  expect(clipTime(FOOTAGE, 0, 30)).toBe(0);
  expect(clipTime(FOOTAGE, 9000, 30)).toBeCloseTo(6 - 1 / 30);
});

it("keeps the card above the captions, also when a note moved them up", () => {
  for (const y of [undefined, 0.45]) {
    const card = cardFor({ width: 1080, height: 1920 }, y);
    expect(card.top + card.height).toBeLessThan((y ?? 0.7) * 1920 - 150);
    expect(card.height).toBeGreaterThan(400);
  }
});

describe("a list with footage", () => {
  const first = konbiniStory.shots.find((s) => s.part === "body")!;
  const list: ShotList = { ...konbiniStory, shots: konbiniStory.shots.map((s) => (s.id === first.id ? { ...s, text: [{ kind: "place", words: "TOKYO" }] as never, footage: FOOTAGE } : s)) };
  const keys = (l: ShotList) => new Map(clipPlan(l, "A", { packVersion: "p", resolution: "540x960" }).map((c) => [c.shotId, c.key]));

  it("draws that shot again, and only where it matters", () => {
    const [a, b] = [keys(konbiniStory), keys(list)];
    expect(b.get(first.id)).not.toBe(a.get(first.id));
    const other = konbiniStory.shots.filter((s) => s.part === "body").at(-1)!.id;
    expect(b.get(other)).toBe(a.get(other));
  });
  it("leaves out the words that would lie behind the card", () => {
    expect(sceneBehind(list).shots.find((s) => s.id === first.id)!.text).toBeUndefined();
    expect(sceneBehind(konbiniStory)).toBe(konbiniStory);
  });
});
