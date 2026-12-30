// The harder half of the world format: people sitting, a place in the grass, every kind of clothes and hat.
import type { World } from "@lore/shared";

export const PIZZERIA: World = {
  objects: [
    { id: "pizza_peel", kind: "held", description: "A pizza on a wooden peel.", shapes: [{ k: "line", c: "wood", w: 12, p: [[0, 40], [0, -40]] }, { k: "oval", x: 0, y: -96, rx: 66, ry: 58, c: "wood" }, { k: "oval", x: 0, y: -96, rx: 54, ry: 46, c: "accent3" }, { k: "oval", x: -20, y: -108, rx: 11, ry: 10, c: "accent", plain: true, n: 3, dx: 20, dy: 12 }] },
    { id: "pizza_oven", kind: "placed", description: "A domed brick pizza oven with a fire.", shapes: [{ k: "box", x: -210, y: -220, w: 420, h: 220, c: "build" }, { k: "poly", soft: true, c: "pot", p: [[-210, -220], [-190, -380], [-90, -470], [90, -470], [190, -380], [210, -220]] }, { k: "poly", soft: true, c: "dark", p: [[-90, -220], [-84, -310], [0, -350], [84, -310], [90, -220]] }, { k: "poly", soft: true, c: "glow", lit: true, plain: true, p: [[-50, -224], [-34, -276], [-10, -250], [8, -300], [30, -254], [48, -224]] }, { k: "box", x: -30, y: -620, w: 60, h: 160, c: "metalD" }] },
  ],
  people: [
    { id: "pizza_chef", description: "The chef.", like: "cook", outfit: "apron", color: "accent", hat: "chef" },
    { id: "inspector", description: "A health inspector.", like: "manager", outfit: "suit", color: "accent2D", hat: "hardhat", hatColor: "gold" },
  ],
  places: [
    { id: "pizza_kitchen", description: "The kitchen of a pizzeria.", outdoor: false, people: "stand", wall: "wall", floor: "floor2", board: { x: 560, y: 380, w: 400, h: 200 },
      back: [{ k: "box", x: -350, y: 980, w: 1780, h: 300, c: "metal" }, { k: "box", x: 620, y: 700, w: 420, h: 20, c: "wood" }, { k: "oval", x: 680, y: 670, rx: 30, ry: 30, c: "accent", n: 5, dx: 70, dy: 0 }, { k: "box", x: 700, y: 900, w: 60, h: 80, c: "white", n: 4, dx: 70, dy: 0 }], mid: [{ k: "use", id: "pizza_oven", x: 250, y: 1360, s: 1.1 }], front: [] },
    { id: "owners_desk", description: "The owner's desk with bills.", outdoor: false, people: "sit", wall: "wood", floor: "wood", desk: { top: "wood", front: "woodD" }, board: { x: 120, y: 400, w: 380, h: 220 }, windows: [{ x: 640, y: 420, w: 300, h: 320 }],
      back: [{ k: "box", x: 60, y: 820, w: 300, h: 460, c: "metalD" }, { k: "box", x: 76, y: 840, w: 268, h: 130, c: "metal", n: 3, dx: 0, dy: 146 }, { k: "box", x: 170, y: 880, w: 80, h: 14, c: "dark", plain: true, n: 3, dx: 0, dy: 146 }], mid: [], front: [{ k: "box", x: 200, y: 1236, w: 150, h: 10, c: "white", n: 9, dx: 3, dy: -10 }, { k: "box", x: 760, y: 1150, w: 100, h: 110, c: "accent2" }] },
    { id: "pizza_garden", description: "Tables in the grass.", outdoor: true, people: "stand", wall: "wall", floor: "grass", board: { x: 330, y: 380, w: 420, h: 180 },
      back: [{ k: "box", x: 160, y: 560, w: 760, h: 730, c: "build3" }, { k: "poly", c: "accent", p: [[110, 700], [970, 700], [920, 560], [160, 560]] }, { k: "box", x: 220, y: 800, w: 200, h: 260, c: "glass" }, { k: "box", x: 640, y: 780, w: 200, h: 510, c: "wood" }, { k: "box", x: 120, y: 700, w: 60, h: 60, c: "white", plain: true, n: 7, dx: 130, dy: 0 }], mid: [{ k: "box", x: 40, y: 1180, w: 220, h: 20, c: "wood" }, { k: "box", x: 140, y: 1200, w: 20, h: 170, c: "woodD" }, { k: "line", c: "metalD", w: 10, p: [[150, 1180], [150, 780]] }, { k: "poly", c: "accent2", p: [[-20, 860], [320, 860], [150, 740]] }, { k: "oval", x: 110, y: 1168, rx: 44, ry: 12, c: "accent3" }, { k: "box", x: 830, y: 1200, w: 130, h: 170, c: "pot" }, { k: "oval", x: 895, y: 1150, rx: 90, ry: 80, c: "leaf" }], front: [] },
  ],
};
