// Sample 2: an office how-to ("How to ask for a raise"), in the pastel how-to sets.
import { makeShotList, person as p } from "./build";

export const officeHowTo = makeShotList({
  hookLines: {
    A: "Never ask for a raise like this.",
    B: "Do this one thing before you ask for more money.",
    C: "Your boss already expects you to ask.",
    D: "Three minutes of prep beats three years of waiting.",
    E: "Here is how to ask for a raise.",
  },
  hooks: {
    A: [
      { set: "office_bright", light: "day", move: "push", framing: "wide", dur: 1.5, cast: [p("narrator_guy", "shrug", "worried", -0.9, 0.5)], props: [{ id: "laptop", at: [0, -0.45] }] },
      { set: "cafe_pastel", light: "day", move: "orbit", framing: "medium", dur: 1.5, cast: [p("narrator_guy", "hips", "sheepish", 0, 0.3)] },
    ],
    B: [
      { set: "lab_classroom", light: "day", move: "pull_out", framing: "wide", dur: 1.5, cast: [p("professor", "point", "excited", -0.6, -0.4)], text: [{ kind: "sign", words: "ONE THING" }] },
      { set: "kitchen_pastel", light: "day", move: "push", framing: "medium", dur: 1.5, cast: [p("hero_girl", "chin", "thinking", 0, 0.4)] },
    ],
    C: [
      { set: "meeting_room_1979", light: "day", move: "crane_down", framing: "medium", dur: 1.5, cast: [p("boss", "cross", "smug", 0.4, -1.2)] },
      { set: "office_bright", light: "day", move: "push", framing: "close", dur: 1.5, cast: [p("narrator_guy", "chest", "surprised", 0, 0.6)] },
    ],
    D: [
      { set: "office_marketing_1999", light: "day", move: "track", framing: "wide", dur: 1.5, cast: [p("office_lady", "rest", "worried", -0.8, 0.4)] },
      { set: "kitchen_pastel", light: "day", move: "push", framing: "medium", dur: 1.5, cast: [p("hero_girl", "raise", "proud", 0, 0.5)] },
    ],
    E: [
      { set: "office_bright", light: "golden", move: "crane_up", framing: "wide", dur: 1.5, cast: [p("narrator_guy", "wave", "happy", 0.6, 0.5)] },
      { set: "cafe_pastel", light: "golden", move: "tilt_reveal", framing: "close", dur: 1.5, cast: [p("hero_girl", "present", "smug", 0, 0.4)] },
    ],
  },
  bodyLine: "Step one, know your number. Step two, write down three wins. Step three, ask in person, and then stay quiet. The first one to speak loses.",
  body: [
    { set: "lab_classroom", light: "day", move: "crane_down", framing: "wide", dur: 2.5, cast: [p("professor", "present", "happy", -0.5, -0.3)], text: [{ kind: "sign", words: "STEP 1: KNOW YOUR NUMBER" }] },
    { set: "office_bright", light: "day", move: "push", framing: "medium", dur: 2.0, cast: [p("narrator_guy", "point", "excited", -1.0, 0.5)], props: [{ id: "laptop", at: [0, -0.45] }] },
    { set: "kitchen_pastel", light: "day", move: "punch_in", framing: "insert", dur: 1.5, props: [{ id: "book", at: [0, -0.2] }], cast: [p("hero_girl", "rest", "neutral", 1.0, 0.4)] },
    { set: "cafe_pastel", light: "golden", move: "track", framing: "medium", dur: 2.0, cast: [p("narrator_guy", "open", "happy", -0.7, 0.2), p("friend_sam", "chin", "thinking", 0.7, 0.2)], text: [{ kind: "label", words: "Step 2" }] },
    { set: "meeting_room_1979", light: "day", move: "pull_out", framing: "wide", dur: 2.5, cast: [p("boss", "cross", "deadpan", 0.6, -1.0), p("narrator_guy", "present", "proud", -0.7, 0.7)], transition: "whip" },
    { set: "office_bright", light: "day", move: "crane_down", framing: "medium", dur: 2.0, cast: [p("narrator_guy", "fists", "excited", 0.2, 0.4)] },
    { set: "apartment_game_table", light: "golden", move: "orbit", framing: "wide", dur: 2.5, cast: [p("friend_sam", "wave", "laugh", -0.9, 0.6), p("hero_girl", "raise", "joy", 0.9, 0.6)], text: [{ kind: "title", words: "STAY QUIET" }] },
  ],
});
