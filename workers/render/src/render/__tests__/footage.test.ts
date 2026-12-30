import type { ShotList } from "@lore/shared";
import { expect, it } from "vitest";
import { footagePaths } from "../footage";

it("opens every clip once: film in a shot, and pieces of it in an ad", () => {
  const cut = (path: string) => ({ path });
  const shots = [{ footage: { path: "a.mp4" } }, { footage: { path: "a.mp4" } }, { ad: { elements: [{ kind: "image", cut: cut("b.mp4") }, { kind: "box" }, { kind: "image", cut: cut("a.mp4") }] } }, { ad: { elements: [{ kind: "image", cut: cut("logo.mp4") }] } }, {}];
  expect(footagePaths({ shots } as unknown as ShotList)).toEqual(["a.mp4", "b.mp4", "logo.mp4"]);
});
