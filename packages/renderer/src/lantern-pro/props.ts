// Prop catalog (data half). `world` props are 3D objects placed on the floor or on a set surface with
// `props: [{ id, at: [x, z] }]`; `held` props are 2D drawings in a puppet's hand via `cast[].holds`. See prop-builders.ts.
import type { PropSpec } from "./types";

export const PROP_SPECS: PropSpec[] = [
  // ---- world props ----
  { id: "laptop", kind: "world", size: [0.34, 0.26, 0.23], description: "An open aluminium laptop, screen glowing; goes on a desk or table." },
  { id: "xmas_tree", kind: "world", size: [1.0, 2.4, 1.0], description: "A 2.4 m Christmas tree on a red base with twinkling bulbs; stands on the floor." },
  { id: "book_pile", kind: "world", size: [0.4, 0.35, 0.3], description: "A small pile of closed hardback books in two columns; on a desk or the floor." },
  { id: "standing_book", kind: "world", size: [0.25, 0.35, 0.05], description: "One hardback book standing upright facing the camera, like a display copy." },
  { id: "cash_stack", kind: "world", size: [0.3, 0.14, 0.1], description: "A small stack of banknote bundles; on a counter or desk." },
  { id: "cash_tower", kind: "world", size: [1.4, 6.0, 1.0], description: "A tall tower of banknote bundles, 6 m high, on the floor; shows 'how much' with a tilt_reveal or crane_up." },
  { id: "shipping_carton", kind: "world", size: [0.5, 0.35, 0.4], description: "A brown shipping carton with tape; on the floor, a counter or a dock." },
  { id: "video_camera", kind: "world", size: [0.5, 1.6, 0.5], description: "A video camera on a tripod with a red recording light; stands on the floor." },
  { id: "server_tower", kind: "world", size: [0.22, 0.48, 0.46], description: "A black server tower with rows of green blinking lights; on the floor or a desk." },
  { id: "cash_box", kind: "world", size: [0.3, 0.1, 0.22], description: "A grey metal cash box with an open lid; on a counter." },
  { id: "iv_stand", kind: "world", size: [0.4, 1.95, 0.4], description: "A hospital IV drip stand with a bag of clear fluid; beside a bed." },
  { id: "bento_box", kind: "world", size: [0.22, 0.07, 0.16], description: "A boxed lunch (bento) with rice and side dishes; on a table." },
  { id: "thermos", kind: "world", size: [0.1, 0.28, 0.1], description: "A steel thermos flask; on a table or counter." },
  { id: "crt_tv", kind: "world", size: [0.6, 0.5, 0.5], description: "An old box-shaped CRT television with a glowing screen; on a stand or the floor." },
  { id: "tv_camera", kind: "world", size: [0.6, 0.5, 1.0], description: "A broadcast TV camera on a pedestal, pointing at the set; newsroom or press events." },
  // ---- held (2D, in the hand) ----
  { id: "milk_bottle", kind: "held", size: [0.12, 0.25, 0.12], description: "A glass milk bottle held at chest height." },
  { id: "cash_wad", kind: "held", size: [0.2, 0.1, 0.1], description: "A wad of banknotes held out in an open hand." },
  { id: "manual", kind: "held", size: [0.22, 0.3, 0.03], description: "A thick instruction manual or binder held open-handed." },
  { id: "briefcase", kind: "held", size: [0.4, 0.3, 0.1], description: "A brown briefcase carried at the side." },
  { id: "steaming_cup", kind: "held", size: [0.12, 0.15, 0.12], description: "A paper cup of coffee or noodles with steam rising." },
  { id: "book", kind: "held", size: [0.22, 0.3, 0.04], description: "A hardback book held in one hand." },
  { id: "iv_bag", kind: "held", size: [0.12, 0.2, 0.05], description: "A bag of IV fluid held up in the hand." },
  { id: "flag_us", kind: "held", size: [0.5, 0.35, 0.02], description: "A small US flag held up on a stick." },
  { id: "flag_jp", kind: "held", size: [0.5, 0.35, 0.02], description: "A small Japanese flag held up on a stick." },
];

export const PROP_SPEC_BY_ID: Record<string, PropSpec> = Object.fromEntries(PROP_SPECS.map((p) => [p.id, p]));
