// A quiet story made for paper pop-up: one valley through the seasons, so that everything the style can do is seen once:
// towers that collapse, a fence that falls, people, deer, a map that unfolds, snow that goes and flowers that come.
import type { ShotList } from "@lore/shared";
import { makeShotList, person as p } from "./build";

const fence = { id: "fence", at: [0, 0] as [number, number] };
export const valleyStory: ShotList = {
  ...makeShotList({
    stretch: 1,
    hookLines: {
      A: "One fence cut this valley in two. Then it fell.",
      B: "Nobody planned this forest.",
      C: "The deer still would not cross.",
      D: "Two villages. One path. No gate.",
      E: "Watch what grows when a wall goes.",
    },
    hooks: {
      A: [
        { set: "valley", light: "golden", move: "push", framing: "wide", dur: 2.6 },
        { set: "valley", light: "winter", move: "orbit", framing: "medium", transition: "match", dur: 2.6, cast: [p("mayor", "hips", "deadpan", 0.1, 0)] },
      ],
      B: [{ set: "forest", light: "spring", move: "push", framing: "wide", dur: 2.6, props: [{ id: "young_tree", at: [0, 0] }] }, { set: "forest", light: "day", move: "orbit", framing: "medium", transition: "match", dur: 2.6, props: [{ id: "deer", at: [0, 0] }] }],
      C: [{ set: "forest", light: "winter", move: "push", framing: "wide", dur: 2.6, props: [{ id: "herd", at: [0, 0] }, fence] }, { set: "forest", light: "spring", move: "pull_out", framing: "medium", transition: "match", dur: 2.6, props: [{ id: "herd", at: [0, 0] }] }],
      D: [{ set: "street", light: "day", move: "crane_down", framing: "wide", dur: 2.6, cast: [p("neighbour", "wave", "happy", -0.6, 0), p("shopkeeper", "open", "happy", 0.8, 0)], text: [{ kind: "sign", words: "WELCOME" }] }, { set: "map_table", light: "day", move: "track", framing: "medium", dur: 2.6, text: [{ kind: "sign", words: "ONE PATH" }] }],
      E: [{ set: "valley", light: "winter", move: "push", framing: "wide", dur: 2.6, props: [{ id: "watchtower", at: [0, 0] }] }, { set: "valley", light: "day", move: "crane_up", framing: "medium", transition: "match", dur: 2.6, props: [{ id: "cottage", at: [0, 0] }] }],
    },
    bodyLine: "For forty winters nobody walked here. A fence ran from one hill to the other. Then one spring it came down. People brought maps, and asked what the land should be. They chose to leave it alone. Grass came first, then flowers, then trees. And one morning the deer walked across.",
    body: [
      { set: "park", light: "winter", move: "push", framing: "wide", dur: 2.6, cast: [p("doctor", "chest", "worried", -0.8, 0)], props: [fence, { id: "watchtower", at: [1.8, 0] }] },
      { set: "park", light: "spring", move: "orbit", framing: "medium", transition: "match", dur: 2.8, cast: [p("neighbour", "raise", "joy", -0.8, 0), p("inventor", "wave", "happy", 0.7, 0)], props: [] },
      { set: "map_table", light: "day", move: "crane_down", framing: "insert", dur: 2.8, cast: [p("explorer", "point", "happy", -0.9, 0), p("teacher", "chin", "thinking", 0.8, 0)], text: [{ kind: "sign", words: "LEAVE IT WILD" }] },
      { set: "valley", light: "day", move: "track", framing: "wide", dur: 2.6, cast: [p("kid", "wave", "joy", -0.4, 0)], props: [{ id: "cottage", at: [0.6, 0] }] },
      { set: "forest", light: "golden", move: "push", framing: "medium", dur: 2.6, cast: [p("explorer", "open", "amused", 0, 0)], props: [{ id: "young_tree", at: [1.6, 0] }] },
      { set: "park", light: "day", move: "crane_up", framing: "wide", dur: 3, props: [{ id: "herd", at: [0, 0] }], text: [{ kind: "title", words: "Let it grow." }] },
    ],
  }),
  hookLength: { A: 156, B: 156, C: 156, D: 156, E: 156 },
  bodyStart: 156,
  style: "paper-pop-up",
};
