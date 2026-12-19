// Sample 4, in style-short: a local shop's story ("How one text got a tire shop 500 reviews"). It walks every set,
// every light, a sign on each board, held props, a crowd and a match cut, to check the look by eye.
import { makeShotList, person as p } from "./build";

export const shopStory = {
  ...makeShotList({
    hookLines: {
      A: "This tire shop had four reviews. Then it sent one text.",
      B: "Nobody leaves a review. Unless you ask like this.",
      C: "Five hundred reviews from one sentence.",
      D: "Your happiest customers are leaving without a word.",
      E: "Here is the text that fixed our reviews.",
    },
    hooks: {
      A: [
        { set: "auto_shop", light: "night", move: "push", framing: "wide", dur: 1.5, cast: [p("shop_owner", "cross", "worried", 0.4, -1.9)], text: [{ kind: "sign", words: "4 REVIEWS" }] },
        { set: "auto_shop", light: "night", move: "orbit", framing: "close", dur: 1.5, cast: [p("customer_woman", "rest", "happy", -0.3, -0.1, "phone")], transition: "match" },
      ],
      B: [
        { set: "main_street", light: "dusk", move: "crane_down", framing: "wide", dur: 1.5, cast: [p("customer_woman", "rest", "neutral", -1.0, 2.0)], crowd: "bystanders" },
        { set: "auto_shop", light: "night", move: "punch_in", framing: "medium", dur: 1.5, cast: [p("shop_owner", "point", "excited", 0.5, -1.9)] },
      ],
      C: [
        { set: "lobby", light: "night", move: "tilt_reveal", framing: "wide", dur: 1.5, cast: [p("shop_owner", "raise", "proud", 2.4, 0.5)], text: [{ kind: "sign", words: "500 REVIEWS" }] },
        { set: "auto_shop", light: "night", move: "push", framing: "insert", dur: 1.5, text: [{ kind: "sign", words: "★ 4.9" }] },
      ],
      D: [
        { set: "auto_shop", light: "night", move: "track", framing: "wide", dur: 1.5, cast: [p("customer_woman", "wave", "happy", 1.4, 1.6)], crowd: "queue" },
        { set: "auto_shop", light: "night", move: "push", framing: "close", dur: 1.5, cast: [p("shop_owner", "chin", "worried", 0.4, -1.9)], transition: "match" },
      ],
      E: [
        { set: "bedroom_desk", light: "night", move: "orbit", framing: "wide", dur: 1.5, cast: [p("young_founder", "present", "excited", 0.4, -0.9, "phone")] },
        { set: "bedroom_desk", light: "night", move: "push", framing: "medium", dur: 1.5, cast: [p("young_founder", "chest", "smug", 0.4, -0.9, "phone")], transition: "match" },
      ],
    },
    bodyLine: "Every night we sent one text. Thanks for coming in, tap here to leave a review. Customers tapped. The board went up. Then the whole street wanted it.",
    body: [
      { set: "attic_office", light: "night", move: "crane_down", framing: "wide", dur: 2.0, cast: [p("young_founder", "point", "excited", 1.1, -1.9), p("buddy_cap", "chin", "thinking", -0.8, -0.4)], text: [{ kind: "sign", words: "ONE TEXT A NIGHT" }] },
      { set: "attic_office", light: "night", move: "push", framing: "insert", dur: 1.5, text: [{ kind: "sign", words: "ONE TEXT A NIGHT" }], transition: "match" },
      { set: "auto_shop", light: "night", move: "orbit", framing: "medium", dur: 2.0, cast: [p("customer_woman", "present", "joy", -0.4, 0.2, "card"), p("shop_owner", "open", "happy", 0.6, -1.9)] },
      { set: "boardroom", light: "night", move: "track", framing: "wide", dur: 2.0, cast: [p("investor", "cross", "skeptical", -1.0, 1.2), p("office_woman", "point", "proud", 1.2, 1.2)], text: [{ kind: "sign", words: "+212 REVIEWS" }] },
      { set: "wood_office", light: "golden", move: "pull_out", framing: "medium", dur: 2.0, cast: [p("boss", "hips", "smug", 0.2, -0.4)], props: [{ id: "cash_stack", at: [0.6, -1.6] }], text: [{ kind: "sign", words: "ONE SENTENCE" }] },
      { set: "stage", light: "night", move: "swoop", framing: "close", dur: 2.0, cast: [p("young_founder", "raise", "joy", -0.7, -3.6), p("buddy_cap", "wave", "laugh", 0.8, -3.6)], text: [{ kind: "sign", words: "THANK YOU" }] },
      { set: "main_street", light: "day", move: "crane_up", framing: "wide", dur: 2.5, cast: [p("salesman", "wave", "happy", -0.6, 1.5), p("doctor", "point", "excited", 0.8, 1.2)], crowd: "busy_crowd", props: [{ id: "potted_plant", at: [-3.5, 0.5] }], text: [{ kind: "title", words: "THE WHOLE STREET" }] },
      { set: "lobby", light: "day", move: "orbit", framing: "medium", dur: 2.0, cast: [p("shop_owner", "present", "proud", -0.8, 0.4, "coffee_cup"), p("kid", "raise", "joy", 0.6, 0.6)], text: [{ kind: "label", words: "Valley Tire" }] },
    ],
  }),
  style: "style-short",
};
