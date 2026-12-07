// Sample 1: a konbini story. Native sets: Tokyo streets, the corner shop, the packed night aisle.
import { makeShotList, person as p } from "./build";

export const konbiniStory = makeShotList({
  hookLines: {
    A: "This shop never closes, and nobody planned it.",
    B: "Why can you buy dinner in Tokyo at three a.m.?",
    C: "One tiny shop changed how Japan lives.",
    D: "Experts said this would never work.",
    E: "Japan's twenty four hour secret.",
  },
  hooks: {
    A: [
      { set: "konbini_street_night", light: "night", move: "push", framing: "wide", dur: 1.5, crowd: "street_quiet", text: [{ kind: "title", words: "NEVER CLOSED" }] },
      { set: "corner_store_inside", light: "day", move: "orbit", framing: "medium", dur: 1.5, cast: [p("clerk_white", "present", "smug", 0, -0.9)] },
    ],
    B: [
      { set: "street_tokyo_night", light: "night", move: "pull_out", framing: "wide", dur: 1.5, crowd: "street_commuters" },
      { set: "packed_aisle_night", light: "night", move: "push", framing: "medium", dur: 1.5, cast: [p("shopper_green", "chin", "thinking", 0, 0.2)] },
    ],
    C: [
      { set: "konbini_street_night", light: "night", move: "crane_down", framing: "medium", dur: 1.5, crowd: "street_shoppers", cast: [p("salaryman", "point", "surprised", -3.6, -6.5)] },
      { set: "konbini_street_1975", light: "day", move: "push", framing: "close", dur: 1.5, cast: [p("clerk_white", "chest", "proud", -3.8, -7.6)] },
    ],
    D: [
      { set: "corner_store_inside", light: "day", move: "pull_out", framing: "wide", dur: 1.5, cast: [p("boss", "cross", "skeptical", -1.0, 0.4), p("dark_suit_man", "hips", "deadpan", 1.0, 0.5)] },
      { set: "konbini_street_1975", light: "day", move: "push", framing: "medium", dur: 1.5, cast: [p("clerk_white", "wave", "excited", -3.6, -7.4)] },
    ],
    E: [
      { set: "street_hk_night", light: "night", move: "crane_up", framing: "wide", dur: 1.5, crowd: "street_tourists" },
      { set: "packed_aisle_night", light: "night", move: "tilt_reveal", framing: "close", dur: 1.5, cast: [p("traveller", "raise", "excited", 0, 0.4)] },
    ],
  },
  bodyLine: "In nineteen seventy four, a tiny shop opened in Tokyo. Experts said it would fail. Then people found it was open when nothing else was. Today there are fifty thousand of them.",
  body: [
    { set: "street_ginza_day", light: "day", move: "track", framing: "wide", dur: 2.5, crowd: "street_shoppers", cast: [p("salaryman", "rest", "neutral", 1.5, -7.5)], text: [{ kind: "title", words: "TOKYO, 1974" }] },
    { set: "konbini_street_1975", light: "day", move: "push", framing: "medium", dur: 2.0, cast: [p("clerk_white", "present", "happy", -3.7, -7.7), p("shopper_green", "rest", "surprised", -2.6, -6.6)] },
    { set: "corner_store_inside", light: "day", move: "punch_in", framing: "insert", dur: 1.5, props: [{ id: "cash_box", at: [0.4, 0.05] }], cast: [p("clerk_white", "rest", "neutral", 0, -0.9)] },
    { set: "street_tokyo_night", light: "night", move: "orbit", framing: "medium", dur: 2.0, cast: [p("hero_girl", "point", "amused", 1.5, -7.0)] },
    { set: "konbini_street_night", light: "night", move: "crane_down", framing: "wide", dur: 2.5, crowd: "street_commuters", transition: "whip" },
    { set: "packed_aisle_night", light: "night", move: "swoop", framing: "medium", dur: 2.0, intensity: 0.5, cast: [p("hero_girl", "present", "joy", 0, 0.2, "steaming_cup")] },
    { set: "street_ginza_night", light: "night", move: "pull_out", framing: "wide", dur: 2.5, crowd: "street_shoppers", text: [{ kind: "title", words: "50,000 SHOPS" }] },
  ],
});
