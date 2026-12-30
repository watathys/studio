// Two characters no style has, as the planner's designer draws them on the style's own people.
import type { World } from "@lore/shared";

export const CAVE: World = {
  objects: [
    { id: "club", kind: "held", description: "A heavy wooden club; hunting, danger, the stone age.", shapes: [
      { k: "poly", soft: true, c: "wood", p: [[-9, 40], [9, 40], [16, -40], [32, -110], [14, -146], [-16, -146], [-32, -110], [-16, -40]] },
      { k: "oval", x: -10, y: -112, rx: 7, ry: 7, c: "woodD", plain: true, n: 3, dx: 11, dy: 22 },
    ] },
    { id: "campfire", kind: "placed", description: "A campfire in a ring of stones.", shapes: [
      { k: "line", c: "woodD", w: 22, p: [[-80, -14], [70, -44]] }, { k: "line", c: "wood", w: 22, p: [[80, -14], [-70, -44]] },
      { k: "poly", soft: true, c: "accent3", lit: true, plain: true, p: [[-60, -40], [-50, -120], [-16, -90], [0, -200], [30, -110], [54, -140], [62, -40]] }, { k: "poly", soft: true, c: "glow", lit: true, plain: true, p: [[-28, -40], [-14, -90], [4, -120], [26, -80], [30, -40]] },
      { k: "oval", x: -100, y: -16, rx: 26, ry: 16, c: "metalD", n: 5, dx: 50, dy: 0 },
    ] },
  ],
  people: [
    { id: "caveman", description: "A caveman in a ragged fur with wild hair and a big beard; the stone age, instinct, how we used to live.", like: "doctor", outfit: "dress", color: "wood", wear: [
      { on: "head", shapes: [
        { k: "poly", c: "woodD", p: [[-104, 60], [-128, 20], [-112, -10], [-138, -50], [-108, -70], [-118, -120], [-76, -112], [-62, -158], [-26, -128], [4, -170], [28, -130], [70, -156], [78, -110], [122, -112], [110, -66], [138, -44], [114, -8], [128, 24], [104, 60], [88, 0], [80, -48], [40, -62], [10, -52], [-30, -64], [-78, -48], [-88, 0]] },
        { k: "poly", c: "woodD", p: [[-94, 20], [-60, 48], [0, 42], [60, 48], [94, 20], [104, 80], [76, 128], [58, 122], [34, 172], [12, 138], [-10, 178], [-34, 134], [-62, 150], [-74, 112], [-104, 86]] },
        { k: "line", c: "white", w: 16, p: [[-64, -112], [40, -146]] },
      ] },
      { on: "body", shapes: [
        { k: "poly", c: "floor", p: [[-110, 10], [-60, -14], [-10, 14], [50, 70], [104, 150], [96, 190], [70, 164], [58, 186], [34, 140], [10, 150], [-10, 104], [-40, 110], [-56, 66], [-92, 70]] },
        { k: "oval", x: -58, y: 30, rx: 8, ry: 6, c: "woodD", plain: true, n: 4, dx: 36, dy: 30 },
      ] },
    ] },
    { id: "knight", description: "A knight in a steel helmet with a red plume, a breastplate and a cape.", like: "builder", outfit: "tshirt", color: "metalD", wear: [
      { on: "back", shapes: [{ k: "poly", soft: true, c: "accentD", p: [[-90, -10], [90, -10], [150, 330], [60, 360], [0, 340], [-60, 360], [-150, 330]] }] },
      { on: "head", shapes: [
        { k: "poly", soft: true, c: "accent", p: [[-6, -120], [10, -190], [70, -210], [120, -170], [96, -140], [40, -150], [16, -118]] },
        { k: "poly", c: "metal", p: [[-112, 96], [-116, -30], [-92, -100], [-40, -136], [40, -136], [92, -100], [116, -30], [112, 96], [72, 90], [78, -44], [-78, -44], [-72, 90]] },
        { k: "line", c: "metalD", w: 12, plain: true, p: [[-84, -58], [84, -58]] },
      ] },
      { on: "body", shapes: [
        { k: "poly", soft: true, c: "metal", p: [[-92, 14], [-40, -6], [0, 12], [40, -6], [92, 14], [84, 130], [0, 176], [-84, 130]] },
        { k: "line", c: "metalD", w: 8, plain: true, p: [[0, 24], [0, 160]] }, { k: "line", c: "accent3", w: 14, p: [[-90, 186], [90, 186]] },
      ] },
    ] },
  ],
  places: [
    { id: "cave", description: "Inside a cave with paintings on the wall and a campfire. Sign: a flat stone on the wall.", outdoor: false, people: "stand", wall: "woodD", floor: "floor2", board: { x: 330, y: 420, w: 420, h: 220 }, lamps: [{ x: 220, y: 1240 }],
      back: [
        { k: "poly", soft: true, c: "dark", plain: true, p: [[-300, 300], [120, 260], [200, 420], [110, 700], [60, 1000], [-300, 1200]] }, { k: "poly", soft: true, c: "dark", plain: true, p: [[1400, 260], [940, 280], [880, 480], [990, 760], [1030, 1060], [1400, 1200]] },
        { k: "poly", c: "metalD", p: [[260, 200], [320, 200], [292, 380]], n: 5, dx: 130, dy: 0 }, { k: "poly", soft: true, c: "accent", plain: true, p: [[180, 780], [260, 750], [330, 780], [320, 800], [310, 850], [296, 850], [290, 810], [220, 812], [214, 856], [200, 856]] },
        { k: "line", c: "accent", w: 7, plain: true, p: [[330, 780], [356, 740], [372, 748]] }, { k: "line", c: "accent3", w: 8, plain: true, p: [[780, 760], [780, 840]], n: 4, dx: 40, dy: 6 }, { k: "oval", x: 780, y: 740, rx: 13, ry: 13, c: "accent3", plain: true, n: 4, dx: 40, dy: 6 },
      ],
      mid: [{ k: "use", id: "campfire", x: 190, y: 1392 }, { k: "poly", soft: true, c: "metalD", p: [[840, 1380], [860, 1250], [960, 1210], [1060, 1260], [1090, 1380]] }], front: [] },
  ],
};
