// Sample 3: a street hook ("Why does Hong Kong glow red?"): the streets are the show.
import { makeShotList, person as p } from "./build";

export const streetHook = makeShotList({
  hookLines: {
    A: "Why does every street in Hong Kong glow red?",
    B: "This street lights up for a reason nobody tells you.",
    C: "Red is not decoration here, it is a promise.",
    D: "Walk down this street at night and look up.",
    E: "The neon signs of Hong Kong are a secret code.",
  },
  hooks: {
    A: [
      { set: "street_hk_night", light: "night", move: "push", framing: "wide", dur: 1.5, crowd: "street_tourists", text: [{ kind: "title", words: "WHY SO RED?" }] },
      { set: "alley_1978", light: "night", move: "orbit", framing: "medium", dur: 1.5, cast: [p("traveller", "point", "surprised", 0, 2.4)] },
    ],
    B: [
      { set: "street_tokyo_night", light: "night", move: "crane_down", framing: "wide", dur: 1.5, crowd: "street_commuters" },
      { set: "street_hk_night", light: "night", move: "track", framing: "medium", dur: 1.5, cast: [p("hero_girl", "chin", "thinking", 1.5, -6.5)] },
    ],
    C: [
      { set: "street_seoul_day", light: "day", move: "pull_out", framing: "wide", dur: 1.5, crowd: "street_shoppers" },
      { set: "street_hk_night", light: "dusk", move: "push", framing: "medium", dur: 1.5, cast: [p("kimono_lady", "chest", "proud", -1.5, -6.0)] },
    ],
    D: [
      { set: "street_hk_night", light: "night", move: "crane_up", framing: "wide", dur: 1.5, crowd: "street_quiet" },
      { set: "roadside_1984", light: "golden", move: "tilt_reveal", framing: "close", dur: 1.5, cast: [p("traveller", "raise", "excited", 0, 3.0)] },
    ],
    E: [
      { set: "alley_1978", light: "night", move: "swoop", framing: "wide", dur: 1.5, cast: [p("narrator_guy", "present", "sly", 0.8, 2.6)] },
      { set: "street_hk_night", light: "night", move: "orbit", framing: "medium", dur: 1.5, cast: [p("friend_sam", "point", "amused", -1.2, -6.0)] },
    ],
  },
  bodyLine: "Red means luck in Hong Kong, so shops light it up all night. Every lantern is a wish, every sign is a name, and the street glows because nobody wants to be forgotten.",
  body: [
    { set: "street_tokyo_night", light: "night", move: "crane_down", framing: "wide", dur: 2.5, crowd: "street_commuters", cast: [p("hero_girl", "open", "happy", 1.2, -6.0)] },
    { set: "alley_1978", light: "night", move: "track", framing: "medium", dur: 2.0, cast: [p("dad", "point", "neutral", -1.0, 2.5), p("kid_boy", "wave", "joy", 0.2, 2.6)] },
    { set: "street_seoul_day", light: "day", move: "pull_out", framing: "wide", dur: 2.0, crowd: "street_shoppers", transition: "whip" },
    { set: "street_hk_night", light: "night", move: "crane_down", framing: "medium", dur: 2.0, cast: [p("grandma", "chest", "proud", 0.4, -6.2)], text: [{ kind: "sign", words: "Lucky Street" }] },
    { set: "roadside_1984", light: "golden", move: "orbit", framing: "wide", dur: 2.5, cast: [p("narrator_guy", "present", "smug", -1.0, 3.0)], props: [{ id: "shipping_carton", at: [1.5, 3.2] }] },
    { set: "street_tokyo_night", light: "night", move: "punch_in", framing: "medium", dur: 1.5, cast: [p("friend_sam", "fists", "excited", 1.0, -6.5)] },
    { set: "street_hk_night", light: "night", move: "crane_up", framing: "wide", dur: 2.5, crowd: "street_quiet", text: [{ kind: "title", words: "A WISH IN RED" }] },
  ],
});
