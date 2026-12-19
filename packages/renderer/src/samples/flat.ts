// One story told in each flat style ("How a small shop got its customers back"), so the looks can be compared shot by
// shot. Between them the hooks and the body walk every place, every light, a sign, held props, crowds and a match cut.
import { paceOf, type ShotList } from "@lore/shared";
import { makeShotList, person as p } from "./build";

/** Which of a style's people play the parts, and the places it tells them in. */
export interface FlatCastList { owner: string; helper: string; customer: string; expert: string; boss: string; kid: string }
export interface FlatPlaces { shop: string; office: string; street: string; home: string; cafe: string; open: string; show: string; board: string; trade: string }

export const flatStory = (style: string, c: FlatCastList, s: FlatPlaces): ShotList => ({
  ...makeShotList({
    ...(paceOf(style) === "calm" ? { stretch: 1.4 } : {}),
    hookLines: {
      A: "Your best customers left. You never asked them why.",
      B: "One text brought half of them back.",
      C: "Stop buying ads until you try this.",
      D: "Every shop on this street makes the same mistake.",
      E: "It takes four minutes a day.",
    },
    hooks: {
      A: [
        { set: s.shop, light: "day", move: "push", framing: "wide", dur: 1.5, cast: [p(c.owner, "shrug", "worried", 0.2, 0)], text: [{ kind: "sign", words: "WHERE IS EVERYONE?" }] },
        { set: s.home, light: "night", move: "orbit", framing: "close", dur: 1.5, cast: [p(c.customer, "chest", "deadpan", 0, 0, "phone")] },
      ],
      B: [
        { set: s.office, light: "day", move: "punch_in", framing: "close", dur: 1.5, cast: [p(c.helper, "present", "excited", -0.2, 0, "phone")] },
        { set: s.shop, light: "golden", move: "track", framing: "medium", dur: 1.5, cast: [p(c.owner, "raise", "joy", -0.6, 0)], crowd: "queue" },
      ],
      C: [
        { set: s.show, light: "day", move: "crane_down", framing: "wide", dur: 1.5, cast: [p(c.expert, "point", "neutral", 0.2, 0)], text: [{ kind: "sign", words: "STOP THE ADS" }] },
        { set: s.show, light: "day", move: "orbit", framing: "insert", dur: 1.5, text: [{ kind: "sign", words: "STOP THE ADS" }], transition: "match" },
      ],
      D: [
        { set: s.street, light: "dusk", move: "track", framing: "wide", dur: 1.5, cast: [p(c.boss, "hips", "skeptical", -0.4, 0)], crowd: "bystanders" },
        { set: s.street, light: "dusk", move: "punch_in", framing: "medium", dur: 1.5, cast: [p(c.boss, "chin", "thinking", -0.4, 0)], transition: "match" },
      ],
      E: [
        { set: s.cafe, light: "golden", move: "push", framing: "medium", dur: 1.5, cast: [p(c.helper, "chest", "happy", 0, 0, "coffee_cup")] },
        { set: s.show, light: "day", move: "tilt_reveal", framing: "insert", dur: 1.5, text: [{ kind: "sign", words: "4 MINUTES" }] },
      ],
    },
    bodyLine: paceOf(style) === "calm" ? "Make a list of everyone who stopped coming. Send each one a short, honest text. Ask one question, and wait for the answer. Then fix the one thing they tell you. It takes a little while. People come back to places that listen."
      : "Make a list of everyone who stopped coming. Send each one a short, honest text. Ask one question. Then fix the thing they tell you. People come back to places that listen.",
    body: [
      { set: s.board, light: "day", move: "push", framing: "wide", dur: 2, cast: [p(c.helper, "point", "happy", -0.9, 0, "marker")], text: [{ kind: "sign", words: "1. MAKE A LIST" }] },
      { set: s.office, light: "day", move: "orbit", framing: "medium", dur: 2, cast: [p(c.owner, "open", "thinking", -0.8, 0), p(c.helper, "chest", "proud", 0.7, 0, "phone")] },
      { set: s.home, light: "golden", move: "track", framing: "wide", dur: 2, cast: [p(c.customer, "present", "surprised", -0.2, 0, "phone"), p(c.kid, "raise", "laugh", 1.1, 0)] },
      { set: s.trade, light: "day", move: "swoop", framing: "close", dur: 2, cast: [p(c.expert, "cross", "smug", 0, 0)], props: [{ id: "crate", at: [1.1, 0.5] }], text: [{ kind: "label", words: "Fixed it" }] },
      { set: s.cafe, light: "dusk", move: "pull_out", framing: "medium", dur: 2, cast: [p(c.customer, "wave", "joy", -0.7, 0), p(c.owner, "present", "happy", 0.8, 0, "bowl")], props: [{ id: "potted_plant", at: [-1.9, 0.2] }] },
      { set: s.street, light: "night", move: "crane_up", framing: "wide", dur: 2, cast: [p(c.owner, "hips", "proud", 0, 0)], crowd: "busy_crowd", text: [{ kind: "sign", words: "WE LISTEN" }] },
      { set: s.open, light: "golden", move: "push", framing: "medium", dur: 2, cast: [p(c.boss, "fists", "excited", -0.6, 0), p(c.customer, "rest", "amused", 0.7, 0)], props: [{ id: "cash_stack", at: [1.8, 1] }], text: [{ kind: "title", words: "Ask. Then fix it." }] },
    ],
  }),
  style,
});
