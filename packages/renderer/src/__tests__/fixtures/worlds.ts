// Two worlds as the planner's designer writes them, for businesses no built-in place fits.
import type { World } from "@lore/shared";

export const DENTIST: World = {
  objects: [
    { id: "tooth_model", kind: "held", description: "A big model tooth held up to explain something; use with pose present or chest.", shapes: [
      { k: "poly", soft: true, c: "white", p: [[-46, -62], [-20, -78], [0, -68], [20, -78], [46, -62], [48, -24], [34, 8], [26, 34], [12, 30], [0, -4], [-12, 30], [-26, 34], [-34, 8], [-48, -24]] },
      { k: "line", c: "metal", w: 5, plain: true, p: [[-26, -52], [-32, -30]] },
    ] },
    { id: "toothbrush", kind: "held", description: "A toothbrush held up; brushing, daily care.", shapes: [
      { k: "line", c: "accent2", w: 11, p: [[0, 34], [0, -84]] }, { k: "box", x: -14, y: -112, w: 20, h: 40, r: 4, c: "accent2" }, { k: "box", x: 4, y: -110, w: 18, h: 5, c: "white", n: 5, dx: 0, dy: 8, plain: true },
    ] },
    { id: "dental_chair", kind: "placed", description: "A reclined dentist's chair with a light and tray.", shapes: [
      { k: "box", x: -90, y: -26, w: 200, h: 26, r: 10, c: "metalD" }, { k: "box", x: -20, y: -150, w: 60, h: 130, c: "metal" },
      { k: "poly", soft: true, c: "accent2", p: [[-210, -330], [-170, -350], [-70, -210], [90, -196], [220, -130], [210, -96], [80, -140], [-90, -146]] },
      { k: "poly", soft: true, c: "accent2D", p: [[-236, -392], [-192, -410], [-166, -350], [-206, -326]] },
      { k: "line", c: "metal", w: 14, p: [[120, -20], [190, -330], [60, -560], [-60, -540]] }, { k: "poly", c: "white", p: [[-130, -560], [-20, -580], [-6, -520], [-116, -500]] }, { k: "oval", x: -62, y: -508, rx: 44, ry: 12, c: "glow", lit: true, plain: true },
      { k: "box", x: 130, y: -300, w: 150, h: 16, r: 6, c: "metal" }, { k: "line", c: "metalD", w: 6, p: [[150, -302], [160, -336]], n: 5, dx: 24, dy: 0 },
    ] },
    { id: "smile_poster", kind: "placed", description: "A framed poster of a big smile.", shapes: [
      { k: "box", x: -110, y: -260, w: 220, h: 260, c: "wood" }, { k: "box", x: -96, y: -246, w: 192, h: 232, c: "paper", plain: true },
      { k: "poly", soft: true, c: "accent", p: [[-76, -170], [-30, -158], [30, -158], [76, -170], [50, -96], [0, -76], [-50, -96]] }, { k: "poly", soft: true, c: "white", plain: true, p: [[-60, -158], [0, -146], [60, -158], [44, -124], [0, -112], [-44, -124]] }, { k: "line", c: "metalD", w: 6, plain: true, p: [[-60, -48], [60, -48]], n: 2, dx: 0, dy: 18 },
    ] },
  ],
  people: [
    { id: "hygienist", description: "A dental hygienist in teal scrubs.", like: "doctor", outfit: "tshirt", color: "accent2" },
    { id: "dentist", description: "The dentist in a white coat.", like: "doctor", outfit: "lab_coat", color: "accent2" },
  ],
  places: [
    { id: "dental_room", description: "A bright dentist's treatment room with the big chair, its lamp and tools. Check-ups, treatment, fear of the dentist. Sign: the light panel on the wall.", outdoor: false, people: "stand", wall: "wall2", floor: "floor2",
      board: { x: 100, y: 420, w: 400, h: 220 }, windows: [{ x: 640, y: 430, w: 330, h: 330 }], lamps: [{ x: 420, y: 760 }],
      back: [{ k: "box", x: -360, y: 960, w: 1800, h: 296, c: "white" }, { k: "box", x: -340, y: 1000, w: 210, h: 230, r: 6, c: "metal", n: 8, dx: 224, dy: 0 }, { k: "box", x: -270, y: 1026, w: 70, h: 12, c: "metalD", plain: true, n: 8, dx: 224, dy: 0 }, { k: "box", x: -360, y: 936, w: 1800, h: 28, c: "accent2" },
        { k: "box", x: 830, y: 876, w: 36, h: 60, r: 6, c: "accent2D", n: 3, dx: 48, dy: 0 }, { k: "use", id: "smile_poster", x: 180, y: 930, s: 0.8 }, { k: "poly", c: "metal", p: [[560, 936], [700, 936], [680, 900], [580, 900]] }, { k: "line", c: "metalD", w: 12, p: [[630, 900], [630, 840], [670, 830], [676, 856]] }],
      mid: [{ k: "use", id: "dental_chair", x: 520, y: 1390, s: 1.05 }], front: [] },
    { id: "dental_reception", description: "The front desk of a dentist's practice: a receptionist behind the counter, a phone, a screen, files. Booking, calls, missed appointments. Sign: the board behind the desk.", outdoor: false, people: "behind", wall: "wall", floor: "floor2", desk: { top: "white", front: "accent2" },
      board: { x: 230, y: 420, w: 620, h: 230 }, lamps: [{ x: 160, y: 380 }, { x: 920, y: 380 }],
      back: [{ k: "box", x: 90, y: 740, w: 900, h: 500, c: "wood" }, { k: "box", x: 106, y: 756, w: 868, h: 140, c: "woodD", n: 3, dx: 0, dy: 160 }, { k: "box", x: 120, y: 776, w: 20, h: 120, c: "accent", n: 12, dx: 26, dy: 0 }, { k: "box", x: 560, y: 780, w: 24, h: 116, c: "accent3", n: 9, dx: 30, dy: 0 }, { k: "box", x: 130, y: 940, w: 26, h: 116, c: "accent2", n: 10, dx: 32, dy: 0 }, { k: "box", x: 600, y: 936, w: 22, h: 120, c: "gold", n: 12, dx: 28, dy: 0 },
        { k: "poly", c: "accent", p: [[100, 330], [220, 330], [250, 390], [70, 390]], n: 2, dx: 760, dy: 0 }, { k: "oval", x: 160, y: 392, rx: 50, ry: 12, c: "glow", lit: true, plain: true, n: 2, dx: 760, dy: 0 }],
      mid: [], front: [{ k: "poly", c: "dark", p: [[690, 1060], [900, 1050], [908, 1200], [698, 1206]] }, { k: "box", x: 770, y: 1200, w: 50, h: 40, c: "metalD" }, { k: "box", x: 730, y: 1236, w: 130, h: 14, r: 6, c: "metalD" }, { k: "box", x: 150, y: 1210, w: 130, h: 46, r: 10, c: "dark" }, { k: "line", c: "dark", w: 26, p: [[150, 1196], [170, 1184], [262, 1184], [282, 1196]] }, { k: "use", id: "tooth_model", x: 960, y: 1230, s: 1 }, { k: "box", x: 330, y: 1262, w: 110, h: 8, c: "white", n: 4, dx: 3, dy: -8 },
        { k: "poly", soft: true, c: "white", plain: true, p: [[494, 1450], [518, 1436], [540, 1446], [562, 1436], [586, 1450], [588, 1490], [574, 1520], [566, 1548], [552, 1544], [540, 1512], [528, 1544], [514, 1548], [506, 1520], [492, 1490]] }] },
  ],
};

export const WAREHOUSE: World = {
  objects: [
    { id: "scanner", kind: "held", description: "A barcode scanner with a red light; checking stock, orders.", shapes: [{ k: "poly", c: "gold", p: [[-14, -10], [12, -10], [18, 34], [-6, 36]] }, { k: "poly", c: "dark", p: [[-26, -46], [40, -54], [44, -20], [-20, -8]] }, { k: "box", x: 38, y: -50, w: 10, h: 26, c: "accent", lit: true }] },
    { id: "pallet_boxes", kind: "placed", description: "A pallet stacked with taped cartons, ready to ship.", shapes: [
      { k: "box", x: -150, y: -14, w: 300, h: 14, c: "woodD" }, { k: "box", x: -150, y: -30, w: 50, h: 18, c: "woodD", n: 3, dx: 125, dy: 0 }, { k: "box", x: -150, y: -44, w: 300, h: 14, c: "wood" },
      { k: "box", x: -144, y: -164, w: 140, h: 118, c: "wood", n: 2, dx: 146, dy: 0 }, { k: "box", x: -84, y: -164, w: 20, h: 118, c: "paper", plain: true, n: 2, dx: 146, dy: 0 }, { k: "box", x: -120, y: -272, w: 150, h: 108, c: "wood" }, { k: "box", x: -56, y: -272, w: 20, h: 108, c: "paper", plain: true }, { k: "box", x: 40, y: -250, w: 96, h: 86, c: "pot" },
    ] },
    { id: "forklift", kind: "placed", description: "A yellow forklift with its forks down.", shapes: [
      { k: "box", x: 150, y: -520, w: 22, h: 510, c: "dark" }, { k: "box", x: 184, y: -440, w: 18, h: 430, c: "metalD" }, { k: "box", x: 190, y: -16, w: 170, h: 14, c: "metal" },
      { k: "poly", c: "gold", p: [[-210, -210], [-190, -260], [-60, -260], [-20, -190], [140, -190], [140, -60], [-210, -60]] }, { k: "box", x: -190, y: -120, w: 110, h: 40, c: "dark", plain: true },
      { k: "line", c: "dark", w: 18, p: [[-170, -250], [-150, -500], [90, -500], [130, -190]] }, { k: "poly", soft: true, c: "accent", p: [[-120, -270], [-126, -380], [-96, -384], [-86, -290], [-10, -284], [-8, -262]] }, { k: "line", c: "dark", w: 10, p: [[90, -190], [50, -290]] },
      { k: "oval", x: -130, y: -56, rx: 56, ry: 56, c: "dark" }, { k: "oval", x: 80, y: -56, rx: 56, ry: 56, c: "dark" }, { k: "oval", x: -130, y: -56, rx: 22, ry: 22, c: "metal", n: 2, dx: 210, dy: 0 },
    ] },
  ],
  people: [
    { id: "picker", description: "A warehouse worker in a gold safety vest and cap.", like: "builder", outfit: "vest", color: "gold", hat: "cap", hatColor: "accent" },
  ],
  places: [
    { id: "warehouse_aisle", description: "Inside a warehouse: tall steel racks full of cartons and a forklift. Stock, orders, storage, shipping. Sign: the hanging bay sign.", outdoor: false, people: "stand", wall: "wall2", floor: "road", board: { x: 270, y: 360, w: 540, h: 180 }, lamps: [{ x: 540, y: 330 }],
      back: [{ k: "line", c: "dark", w: 6, p: [[330, 0], [330, 360]], n: 2, dx: 420, dy: 0 },
        { k: "box", x: -330, y: 610, w: 120, h: 104, c: "wood", n: 13, dx: 134, dy: 0 }, { k: "box", x: -278, y: 610, w: 16, h: 104, c: "paper", plain: true, n: 13, dx: 134, dy: 0 }, { k: "box", x: -350, y: 714, w: 1780, h: 22, c: "accent" },
        { k: "box", x: -320, y: 790, w: 160, h: 130, c: "pot", n: 10, dx: 176, dy: 0 }, { k: "box", x: -296, y: 850, w: 50, h: 34, c: "white", plain: true, n: 10, dx: 176, dy: 0 }, { k: "box", x: -350, y: 920, w: 1780, h: 22, c: "accent" },
        { k: "box", x: -330, y: 1010, w: 130, h: 230, c: "wood", n: 6, dx: 300, dy: 0 }, { k: "box", x: -190, y: 1080, w: 130, h: 160, c: "woodD", n: 6, dx: 300, dy: 0 }, { k: "box", x: -350, y: 1240, w: 1780, h: 22, c: "accent" }, { k: "box", x: -200, y: 560, w: 26, h: 730, c: "accent2D", n: 4, dx: 480, dy: 0 }],
      mid: [{ k: "use", id: "forklift", x: 330, y: 1376, s: 1.1 }, { k: "use", id: "pallet_boxes", x: 900, y: 1372, s: 1 }, { k: "line", c: "gold", w: 16, plain: true, p: [[-300, 1396], [1380, 1396]] }], front: [] },
    { id: "loading_dock", description: "Outside at the loading dock: a delivery truck with its back open, boxes inside. Deliveries, late orders, same-day shipping. Sign: the side of the truck.", outdoor: true, people: "stand", wall: "wall", floor: "road", board: { x: 110, y: 380, w: 520, h: 210 }, lamps: [{ x: 960, y: 520 }],
      back: [{ k: "poly", soft: true, c: "cloud", plain: true, p: [[120, 470], [170, 430], [240, 440], [290, 400], [370, 420], [400, 470]] }, { k: "box", x: 700, y: 480, w: 740, h: 810, c: "build" }, { k: "box", x: 700, y: 450, w: 740, h: 36, c: "build2" }, { k: "box", x: 800, y: 760, w: 260, h: 530, c: "dark" }, { k: "box", x: 800, y: 760, w: 260, h: 26, c: "metal", n: 6, dx: 0, dy: 30 }, { k: "oval", x: 930, y: 640, rx: 60, ry: 60, c: "gold" },
        { k: "box", x: 20, y: 660, w: 700, h: 580, r: 10, c: "white" }, { k: "box", x: 20, y: 1010, w: 700, h: 40, c: "accent", plain: true }, { k: "poly", c: "accent", p: [[20, 1240], [20, 820], [-120, 820], [-200, 1010], [-230, 1040], [-230, 1240]] }, { k: "poly", c: "glass", p: [[-10, 850], [-104, 850], [-166, 1000], [-10, 1000]] }, { k: "oval", x: -100, y: 1250, rx: 74, ry: 74, c: "dark" }, { k: "oval", x: 190, y: 1250, rx: 74, ry: 74, c: "dark" }, { k: "oval", x: 560, y: 1250, rx: 74, ry: 74, c: "dark" }, { k: "oval", x: 190, y: 1250, rx: 30, ry: 30, c: "metal", n: 2, dx: 370, dy: 0 }],
      mid: [{ k: "use", id: "pallet_boxes", x: 850, y: 1376, s: 1.05 }], front: [] },
    { id: "driver_bed", description: "A driver's bedroom before dawn: asleep, too early. Overtime, being tired, rest. Sign: none.", outdoor: false, people: "lie", wall: "wall2", floor: "floor", windows: [{ x: 600, y: 430, w: 340, h: 360 }], lamps: [], back: [{ k: "box", x: 90, y: 520, w: 330, h: 18, c: "wood" }, { k: "box", x: 120, y: 440, w: 24, h: 80, c: "accent", n: 5, dx: 28, dy: 0 }, { k: "poly", c: "accent3", p: [[420, 860], [500, 860], [520, 1130], [400, 1130]] }],
      mid: [{ k: "box", x: 40, y: 1130, w: 136, h: 220, c: "wood" }, { k: "box", x: 60, y: 1080, w: 96, h: 50, r: 8, c: "dark" }, { k: "box", x: 72, y: 1090, w: 14, h: 30, c: "accent", lit: true, plain: true, n: 4, dx: 19, dy: 0 }, { k: "box", x: 56, y: 1160, w: 104, h: 60, c: "woodD" }, { k: "oval", x: 108, y: 1190, rx: 7, ry: 7, c: "gold" }], front: [] },
  ],
};
