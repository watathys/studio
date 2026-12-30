// What a phone hides of a 9:16 video. Instagram scales a Reel past the sides of the screen and lays its own header,
// buttons, name and caption over it, so words and faces have to stay inside the safe box. Measured on an iPhone by
// reels-edit (MIT, https://github.com/ryansimmpson/reels-edit, reels-shared/docs/safe-area.md). TikTok and YouTube
// Shorts cover much the same places, not exactly the same ones.

const [W, H] = [1080, 1920];

/** In pixels of a 1080 x 1920 frame. */
export const PHONE_SAFE = {
  /** the only part the screen shows, side to side */
  crop: { x0: 52, x1: 1028 },
  /** words, logos and faces belong in here ... */
  box: { x0: 100, y0: 270, x1: 980, y1: 1590 },
  /** ... and left of the buttons from `y` down */
  buttons: { x: 890, y: 1150 },
} as const;

export interface PhoneCover { id: "header" | "caption" | "left" | "right" | "buttons"; x0: number; y0: number; x1: number; y1: number }

const { crop, box, buttons } = PHONE_SAFE;
const cover = (id: PhoneCover["id"], x0: number, y0: number, x1: number, y1: number): PhoneCover => ({ id, x0: x0 / W, y0: y0 / H, x1: x1 / W, y1: y1 / H });

/** The hidden areas, as shares of the picture (0..1). They do not overlap. */
export const PHONE_COVERS: readonly PhoneCover[] = [
  cover("left", 0, 0, crop.x0, H),
  cover("right", crop.x1, 0, W, H),
  cover("header", crop.x0, 0, crop.x1, box.y0),
  cover("caption", crop.x0, box.y1, crop.x1, H),
  cover("buttons", buttons.x, buttons.y, crop.x1, box.y1),
];
