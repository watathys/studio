// Builders for the prop catalog (props.ts): the 3D object for `world` props, the hand drawing for `held` props.
// Loaded only where something is drawn.
import * as THREE from "three";
import { Laptop, XmasTree, Server, CashBox, VideoCam, carton } from "../engine/props5";
import { BillStack, BillTower } from "../engine/props3";
import { makeBookPile, makeStandingBook, drawBook2D } from "../engine/gprops";
import { makeBento, makeThermos, makeCRT, makeTVCam, drawCup2D } from "../engine/cupprops";
import { makeIVStand, drawIVBag2D } from "../engine/pocprops";
import { drawMilk2D, drawCash2D, drawManual2D } from "../kits/lawson/lawsonkit";
import { drawCase2D, drawFlag2D } from "../kits/seven/konbini";
import type { PropBuilder } from "./types";

const obj = (x: { root: THREE.Object3D }) => x.root;

export const PROP_BUILDERS: Record<string, PropBuilder> = {
  laptop: { make: () => obj(new Laptop()) },
  xmas_tree: { make: () => obj(new XmasTree(2.4)) },
  book_pile: { make: () => makeBookPile(8, 2, 1) },
  standing_book: { make: () => makeStandingBook(1.3) },
  cash_stack: { make: () => obj(new BillStack(9)) },
  cash_tower: { make: () => obj(new BillTower(6, 1.4, 1.0)) },
  shipping_carton: { make: () => carton(1) },
  video_camera: { make: () => obj(new VideoCam()) },
  server_tower: { make: () => obj(new Server()) },
  cash_box: { make: () => obj(new CashBox()) },
  iv_stand: { make: () => makeIVStand(true) },
  bento_box: { make: () => makeBento(false) },
  thermos: { make: () => makeThermos() },
  crt_tv: { make: () => { const c = makeCRT(); c.screen.set("on", (g, W, H) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#bfe0ff"); gr.addColorStop(1, "#6a9ad0"); g.fillStyle = gr; g.fillRect(0, 0, W, H); }); return c.g; } },
  tv_camera: { make: () => makeTVCam().g },
  // ---- held: arm angles (sh/el in degrees) tuned so the object sits in the open hand at chest height ----
  milk_bottle: { hold: { sh: 46, el: 110, hand: "fist", draw: (g, x, y) => drawMilk2D(g, x, y - 40, 1.05) } },
  cash_wad: { hold: { sh: -25, el: 92, hand: "open", draw: (g, x, y) => drawCash2D(g, x, y - 70, 1.25) } },
  manual: { hold: { sh: -25, el: 92, hand: "open", draw: (g, x, y) => drawManual2D(g, x, y - 20, 1.0) } },
  briefcase: { hold: { sh: 6, el: 4, hand: "fist", draw: (g, x, y) => drawCase2D(g, x, y) } },
  steaming_cup: { hold: { sh: 50, el: 110, hand: "fist", draw: (g, x, y) => drawCup2D(g, x, y - 35, 0.6, true, 1) } },
  book: { hold: { sh: 40, el: 95, hand: "fist", draw: (g, x, y) => drawBook2D(g, x, y - 20, 0.9, 0) } },
  iv_bag: { hold: { sh: -25, el: 92, hand: "open", draw: (g, x, y) => drawIVBag2D(g, x, y - 60, 1) } },
  flag_us: { hold: { sh: -15, el: 178, hand: "fist", draw: (g, x, y) => drawFlag2D(g, x, y, "us", 0.4, 0.8) } },
  flag_jp: { hold: { sh: -15, el: 178, hand: "fist", draw: (g, x, y) => drawFlag2D(g, x, y, "jp", 0.4, 0.8) } },
};
