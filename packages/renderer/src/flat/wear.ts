// What makes somebody a character no style has: hair, a beard, furs or armour drawn for one video, put on the style's own
// people. The drawing is measured on a plain body (packages/shared/schemas/world.ts); every kind of figure says where
// its own head and shoulders are, so the same caveman fits a stick man, a 1930s star and a paper puppet.
import type { WorldPerson } from "@lore/shared";
import type { Shape } from "./shapes";
import { drawWorld } from "./world";

export type Wear = Readonly<Record<"head" | "body" | "back", readonly Shape[]>>;
/** Where a head's middle or a neck's base is, and how large a hundredth of its half width and height is there. */
export interface WearAt { x: number; y: number; kx: number; ky: number }

const ON = ["head", "body", "back"] as const;
/** The shapes somebody has on, laid out. Undefined when they only wear clothes. */
export const wearOf = (w: Pick<WorldPerson, "wear">): { worn?: Wear } =>
  (w.wear?.length ? { worn: Object.fromEntries(ON.map((on) => [on, w.wear!.filter((x) => x.on === on).flatMap((x) => drawWorld(x.shapes))])) as unknown as Wear } : {});

export const wearAt = (shapes: readonly Shape[] | undefined, { x, y, kx, ky }: WearAt): Shape[] =>
  (shapes ?? []).map((s) => ({ ...s, p: s.p.map(([u, v]) => [x + u * kx, y + v * ky] as const) }));
