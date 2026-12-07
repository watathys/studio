import type { StyleDefinition } from "../types";

const Nothing = () => null;

export const GUIDE = "# Test style\n\nOne or two characters per shot. Warm light. Faces stay neutral unless the line gives a reason. Never the same place twice in a row.";

/** A minimal valid definition with `n` of each thing. */
export function definition(n = { sets: 2, characters: 2, props: 3, crowds: 1 }, over: Partial<StyleDefinition> = {}): StyleDefinition {
  const list = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => ({ id: `${prefix}_${i + 1}`, description: `The ${prefix} number ${i + 1}.`, Component: Nothing }));
  return {
    slug: "test-style",
    kind: "2d",
    guideMd: GUIDE,
    sets: list("set", n.sets),
    characters: list("char", n.characters),
    props: list("prop", n.props).map((p, i) => ({ ...p, kind: (["world", "held", "both"] as const)[i % 3] })),
    crowds: list("crowd", n.crowds),
    ...over,
  };
}
